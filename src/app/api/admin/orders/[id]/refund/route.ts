import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getClientIp } from "@/lib/security/rate-limit";
import { recordRefundOrAdjustment, ServiceError } from "@/lib/services/order.service";
import { refundSchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "orders:refund");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const raw = await req.json();
    const parsed = refundSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid refund request." },
        { status: 400 }
      );
    }

    const updated = await recordRefundOrAdjustment({
      orderId: id,
      type: parsed.data.type,
      amountPaise: parsed.data.amountPaise,
      reason: parsed.data.reason,
      referenceId: parsed.data.referenceId,
      cancelOrder: parsed.data.cancelOrder,
      restockItems: parsed.data.restockItems,
      actor: auth.actor,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Unable to record refund." }, { status: 500 });
  }
}
