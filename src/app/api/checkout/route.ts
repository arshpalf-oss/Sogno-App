import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { createCustomerOrder, ServiceError } from "@/lib/services/order.service";
import { checkoutSchema } from "@/lib/validation/schemas";
import { logError } from "@/lib/monitoring/logger";

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `checkout:${ip}`, limit: 15, windowMs: 10 * 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  try {
    const raw = await req.json();
    const parsed = checkoutSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Please review checkout details.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const { order, trackingToken, duplicate } = await createCustomerOrder({
      items: parsed.data.items,
      fulfillmentType: parsed.data.fulfillmentType,
      orderMode: parsed.data.orderMode,
      slotId: parsed.data.slotId,
      slotDateKey: parsed.data.slotDateKey,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerEmail: parsed.data.customerEmail || undefined,
      whatsappTransactionalConsent: parsed.data.whatsappTransactionalConsent,
      marketingConsent: parsed.data.marketingConsent,
      address: parsed.data.address,
      giftMessage: parsed.data.giftMessage,
      customerNotes: parsed.data.customerNotes,
      couponCode: parsed.data.couponCode,
      paymentMethod: parsed.data.paymentMethod,
      idempotencyKey: parsed.data.idempotencyKey,
    });

    return NextResponse.json(
      {
        orderNumber: order.orderNumber,
        trackingToken,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        grandTotalPaise: order.totalsSnapshot.grandTotalPaise,
        paymentExpiresAt: order.paymentExpiresAt,
        duplicate: Boolean(duplicate),
        redirectUrl: `/orders/${encodeURIComponent(order.orderNumber)}?t=${trackingToken}`,
      },
      { status: duplicate ? 200 : 201 }
    );
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    logError("checkout_error", err);
    return NextResponse.json(
      { error: "Unable to place your order right now. Please try again." },
      { status: 500 }
    );
  }
}
