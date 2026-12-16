import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { getLastFourDigits, maskPhone } from "@/lib/domain/phone";
import { canSubmitProof } from "@/lib/domain/state-machine";
import { buildManualPaymentInstructions } from "@/lib/payments/provider";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyOrderTrackingToken } from "@/lib/security/tokens";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `order_view:${ip}`, limit: 60, windowMs: 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  }

  try {
    const { orderNumber } = await context.params;
    const url = new URL(req.url);
    const token = url.searchParams.get("t");
    const last4 = url.searchParams.get("last4");

    const repo = await getRepository();
    const [order, settings] = await Promise.all([
      repo.findOrderByNumber(orderNumber),
      repo.getStoreSettings(),
    ]);

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const tokenValid = verifyOrderTrackingToken(token, order.trackingTokenHash);
    const last4Valid = Boolean(last4 && last4 === getLastFourDigits(order.customerSnapshot.phone));

    if (!tokenValid && !last4Valid) {
      return NextResponse.json(
        { error: "Verification required. Use your WhatsApp tracking link or lookup with the last 4 phone digits." },
        { status: 403 }
      );
    }

    const events = await repo.listOrderEvents(order._id);
    const showPaymentActions =
      order.paymentMethod !== "cod" &&
      canSubmitProof(order.paymentStatus, order.orderStatus);

    const paymentInstructions =
      order.paymentMethod !== "cod" &&
      !["verified", "expired", "cancelled", "refunded"].includes(order.paymentStatus)
        ? await buildManualPaymentInstructions(order, settings)
        : null;

    // Customer-safe view (masked phone, no internal notes, no raw proof storage key)
    return NextResponse.json({
      order: {
        orderNumber: order.orderNumber,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        fulfillmentType: order.fulfillmentType,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        paymentExpiresAt: order.paymentExpiresAt,
        latestUtrNumber: order.latestUtrNumber,
        hasUploadedProof: Boolean(order.latestProofId),
        rejectionReason: order.rejectionReason,
        cancellationReason: order.cancellationReason,
        customerFirstName: order.customerSnapshot.name.split(" ")[0],
        maskedPhone: maskPhone(order.customerSnapshot.phone),
        addressSummary: order.addressSnapshot
          ? {
              line1: tokenValid ? order.addressSnapshot.line1 : undefined,
              locality: order.addressSnapshot.locality,
              pinCode: order.addressSnapshot.pinCode,
              city: order.addressSnapshot.city,
              landmark: order.addressSnapshot.landmark,
            }
          : null,
        pickupStore: order.pickupStoreSnapshot,
        slotSnapshot: order.slotSnapshot,
        deliveryCalcSnapshot: order.deliveryCalcSnapshot,
        items: order.itemsSnapshot,
        totals: order.totalsSnapshot,
        policy: order.policySnapshot,
        giftMessage: order.giftMessage,
        deliveryAssignment:
          order.deliveryAssignment.assigneeType === "unassigned"
            ? null
            : {
                assigneeType: order.deliveryAssignment.assigneeType,
                name: order.deliveryAssignment.name,
                externalRef: order.deliveryAssignment.externalRef,
              },
        canSubmitProof: showPaymentActions,
        canCustomerCancel:
          !["preparing", "ready_for_pickup", "out_for_delivery", "delivered", "picked_up", "cancelled", "expired", "failed_delivery"].includes(
            order.orderStatus
          ),
      },
      events: events
        .filter((e) => e.eventType !== "note_added")
        .map((e) => ({
          id: e._id,
          eventType: e.eventType,
          toOrderStatus: e.toOrderStatus,
          toPaymentStatus: e.toPaymentStatus,
          publicMessage: e.publicMessage,
          createdAt: e.createdAt,
        })),
      paymentInstructions,
      supportWhatsApp: settings.supportWhatsApp,
      supportPhone: settings.supportPhone,
      businessHours: settings.businessHours,
      serverNow: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Unable to load order." }, { status: 500 });
  }
}
