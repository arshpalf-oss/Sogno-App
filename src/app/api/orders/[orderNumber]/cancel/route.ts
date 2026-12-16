import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { getLastFourDigits } from "@/lib/domain/phone";
import { verifyOrderTrackingToken } from "@/lib/security/tokens";
import { cancelOrderByCustomer, ServiceError } from "@/lib/services/order.service";
import { orderCancelCustomerSchema } from "@/lib/validation/schemas";

export async function POST(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const { orderNumber } = await context.params;
    const raw = await req.json();
    const parsed = orderCancelCustomerSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please provide a reason." },
        { status: 400 }
      );
    }

    const repo = await getRepository();
    const order = await repo.findOrderByNumber(orderNumber);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const tokenValid = verifyOrderTrackingToken(parsed.data.token, order.trackingTokenHash);
    const last4Valid = Boolean(
      parsed.data.phoneLast4 &&
        parsed.data.phoneLast4 === getLastFourDigits(order.customerSnapshot.phone)
    );
    if (!tokenValid && !last4Valid) {
      return NextResponse.json({ error: "Authorization failed for this order." }, { status: 403 });
    }

    const updated = await cancelOrderByCustomer({
      orderNumber: order.orderNumber,
      reason: parsed.data.reason,
    });

    return NextResponse.json({
      ok: true,
      orderStatus: updated.orderStatus,
      cancellationReason: updated.cancellationReason,
    });
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.statusCode });
    }
    return NextResponse.json({ error: "Unable to cancel order." }, { status: 500 });
  }
}
