import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth/guard";
import { getClientIp } from "@/lib/security/rate-limit";
import {
  ServiceError,
  transitionOrderStatusByStaff,
} from "@/lib/services/order.service";
import { orderStatusUpdateSchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminSession(req, "orders:view");
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const raw = await req.json();
    const parsed = orderStatusUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid status update." },
        { status: 400 }
      );
    }

    const updated = await transitionOrderStatusByStaff({
      orderId: id,
      toStatus: parsed.data.toStatus,
      actor: auth.actor,
      reason: parsed.data.reason,
      collectCodNow: parsed.data.collectCodNow,
      restockOnCancel: parsed.data.restockOnCancel,
      ipAddress: getClientIp(req),
    });

    return NextResponse.json({ ok: true, order: updated });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Unable to update order status." }, { status: 500 });
  }
}
