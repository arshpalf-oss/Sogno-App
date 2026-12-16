import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/services/order.service";
import { verifyManualPayment } from "@/lib/services/payment.service";
import { paymentVerifySchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const auth = await requireAdminSession(req, "payments:verify");
  if (!auth.ok) return auth.response;

  try {
    const { orderId } = await context.params;
    const parsed = paymentVerifySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Confirmation required." },
        { status: 400 }
      );
    }

    const updated = await verifyManualPayment({
      orderId,
      actor: auth.actor,
      utrNumber: parsed.data.utrNumber,
      note: parsed.data.note,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Verification failed." }, { status: 500 });
  }
}
