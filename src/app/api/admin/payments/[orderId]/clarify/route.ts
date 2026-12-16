import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { ServiceError } from "@/lib/services/order.service";
import { rejectOrClarifyPayment } from "@/lib/services/payment.service";
import { paymentClarifySchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const auth = await requireAdminSession(req, "payments:reject");
  if (!auth.ok) return auth.response;

  try {
    const { orderId } = await context.params;
    const parsed = paymentClarifySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Clarification reason required." },
        { status: 400 }
      );
    }

    const updated = await rejectOrClarifyPayment({
      orderId,
      actor: auth.actor,
      reason: parsed.data.reason,
      mode: "clarify",
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Clarification request failed." }, { status: 500 });
  }
}
