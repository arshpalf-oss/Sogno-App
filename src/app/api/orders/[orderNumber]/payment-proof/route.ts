import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyOrderTrackingToken } from "@/lib/security/tokens";
import { validateUploadedFile } from "@/lib/security/upload";
import { ServiceError } from "@/lib/services/order.service";
import { submitPaymentProofForOrder } from "@/lib/services/payment.service";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `proof:${ip}`, limit: 12, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many upload attempts. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const { orderNumber } = await context.params;
    const repo = await getRepository();
    const [order, settings] = await Promise.all([
      repo.findOrderByNumber(orderNumber),
      repo.getStoreSettings(),
    ]);

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const formData = await req.formData();
    const token = String(formData.get("token") ?? "");
    if (!verifyOrderTrackingToken(token, order.trackingTokenHash)) {
      return NextResponse.json(
        { error: "Invalid or missing tracking link token. Please reopen your order link." },
        { status: 403 }
      );
    }

    const utrNumber = String(formData.get("utrNumber") ?? "");
    const customerNote = String(formData.get("customerNote") ?? "");
    const fileEntry = formData.get("proofFile");

    let validatedFile:
      | { buffer: Buffer; ext: string; mimeType: string; safeName: string }
      | undefined;

    if (fileEntry instanceof File && fileEntry.size > 0) {
      const arrayBuf = await fileEntry.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const check = validateUploadedFile({
        buffer,
        allowedMimeTypes: settings.paymentSettings.acceptedProofMimeTypes,
        maxSizeBytes: settings.paymentSettings.maxProofSizeBytes,
        originalName: fileEntry.name || "payment-proof",
      });
      if (!check.ok) {
        return NextResponse.json({ error: check.error }, { status: 400 });
      }
      validatedFile = {
        buffer,
        ext: check.ext,
        mimeType: check.mimeType,
        safeName: check.safeName,
      };
    }

    const result = await submitPaymentProofForOrder({
      orderNumber: order.orderNumber,
      utrNumber,
      customerNote,
      file: validatedFile,
      submittedBy: "customer",
    });

    return NextResponse.json({
      ok: true,
      orderNumber: result.order.orderNumber,
      orderStatus: result.order.orderStatus,
      paymentStatus: result.order.paymentStatus,
      latestUtrNumber: result.order.latestUtrNumber,
      proofId: result.proofId,
      message: "Payment proof received. Our team will verify and confirm shortly.",
    });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json(
      { error: "Unable to submit payment proof right now." },
      { status: 500 }
    );
  }
}
