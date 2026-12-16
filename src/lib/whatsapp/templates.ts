import { formatINR } from "../domain/money";
import type { OrderDoc, WhatsAppTemplateKey } from "../domain/types";

export interface TemplateContext {
  order?: OrderDoc;
  trackingUrl?: string;
  upiId?: string;
  reason?: string;
  customMessage?: string;
  businessName?: string;
  minutesRemaining?: number;
}

export interface RenderedTemplate {
  key: WhatsAppTemplateKey;
  metaTemplateName: string;
  safeBody: string; // Never includes full address, payment proof URL, bank credentials, or secrets!
  components: string[];
}

export const WHATSAPP_TEMPLATE_CATALOG: Record<
  WhatsAppTemplateKey,
  { label: string; description: string; metaTemplateName: string }
> = {
  order_received_awaiting_payment: {
    label: "1. Order Received / Awaiting Payment",
    description: "Sent when a prepaid order is placed and waiting for manual UPI/bank payment.",
    metaTemplateName: "sogno_order_awaiting_payment",
  },
  upi_payment_instructions: {
    label: "2. UPI Payment Instructions",
    description: "Contains exact order amount, UPI VPA, deadline, and secure tracking link.",
    metaTemplateName: "sogno_upi_instructions",
  },
  payment_reminder: {
    label: "3. Payment Reminder Before Expiry",
    description: "Automated reminder sent before unpaid deadline expires.",
    metaTemplateName: "sogno_payment_reminder",
  },
  payment_proof_received: {
    label: "4. Payment Proof Received",
    description: "Confirms receipt of UTR/payment proof and informs customer manual check is underway.",
    metaTemplateName: "sogno_proof_received",
  },
  payment_verified_confirmed: {
    label: "5. Payment Verified / Order Confirmed",
    description: "Confirms manual verification (or eligible COD confirmation).",
    metaTemplateName: "sogno_order_confirmed",
  },
  payment_clarification_rejected: {
    label: "6. Payment Clarification / Rejected",
    description: "Asks customer for updated UTR/proof with clear staff reason.",
    metaTemplateName: "sogno_payment_clarification",
  },
  order_preparing: {
    label: "7. Order Being Prepared",
    description: "Sent when Sogno kitchen starts preparing the order.",
    metaTemplateName: "sogno_order_preparing",
  },
  ready_for_pickup: {
    label: "8. Ready for Pickup",
    description: "Notifies customer that pickup order is chilled and ready.",
    metaTemplateName: "sogno_ready_pickup",
  },
  out_for_delivery: {
    label: "9. Out for Delivery",
    description: "Notifies delivery order dispatch (no live GPS claims).",
    metaTemplateName: "sogno_out_for_delivery",
  },
  delivered_or_picked_up: {
    label: "10. Delivered / Picked Up",
    description: "Completion confirmation with chill storage reminder.",
    metaTemplateName: "sogno_order_completed",
  },
  order_expired_or_cancelled: {
    label: "11. Order Expired / Cancelled",
    description: "Clear notification when an unpaid order expires or an order is cancelled.",
    metaTemplateName: "sogno_order_closed",
  },
  feedback_request: {
    label: "12. Feedback Request",
    description: "Warm thank-you inviting a review of Sogno Tiramisu.",
    metaTemplateName: "sogno_feedback_request",
  },
  staff_support_reply: {
    label: "13. Staff Manual Support Reply",
    description: "Controlled support update shortcut sent from Admin panel.",
    metaTemplateName: "sogno_support_reply",
  },
};

export function renderWhatsAppTemplate(
  key: WhatsAppTemplateKey,
  ctx: TemplateContext
): RenderedTemplate {
  const brand = ctx.businessName ?? "Sogno";
  const orderNo = ctx.order?.orderNumber ?? "SOG-ORDER";
  const name = ctx.order?.customerSnapshot.name?.split(" ")[0] ?? "Guest";
  const total = ctx.order ? formatINR(ctx.order.totalsSnapshot.grandTotalPaise) : "₹0";
  const deadlineMins = ctx.minutesRemaining ?? ctx.order?.policySnapshot?.paymentDeadlineMinutes ?? 30;
  const link = ctx.trackingUrl ? ` Track: ${ctx.trackingUrl}` : "";
  const safeReason = (ctx.reason ?? "Please contact support for details.").slice(0, 140);
  const metaTemplateName = WHATSAPP_TEMPLATE_CATALOG[key].metaTemplateName;

  switch (key) {
    case "order_received_awaiting_payment":
      return {
        key,
        metaTemplateName,
        safeBody: `Hi ${name}, thank you for ordering from ${brand}! Order ${orderNo} for ${total} is awaiting manual payment within ${deadlineMins} mins.${link}`,
        components: [name, orderNo, total, String(deadlineMins)],
      };
    case "upi_payment_instructions":
      return {
        key,
        metaTemplateName,
        safeBody: `${brand} UPI Payment — Order ${orderNo}, Amount ${total}, UPI ID: ${ctx.upiId ?? "check order page"}. Submit your UTR within ${deadlineMins} mins.${link}`,
        components: [orderNo, total, ctx.upiId ?? "see tracking link", String(deadlineMins)],
      };
    case "payment_reminder":
      return {
        key,
        metaTemplateName,
        safeBody: `Reminder from ${brand}: Order ${orderNo} (${total}) expires in about ${deadlineMins} mins if payment is not submitted/verified.${link}`,
        components: [orderNo, total, String(deadlineMins)],
      };
    case "payment_proof_received":
      return {
        key,
        metaTemplateName,
        safeBody: `Hi ${name}, we received your payment reference for order ${orderNo}. Our Moradabad team is verifying receipt manually and will confirm shortly.${link}`,
        components: [name, orderNo],
      };
    case "payment_verified_confirmed":
      return {
        key,
        metaTemplateName,
        safeBody: `Great news ${name}! Order ${orderNo} (${total}) with ${brand} is confirmed. Our kitchen will prepare your chilled eggless Tiramisu fresh.${link}`,
        components: [name, orderNo, total],
      };
    case "payment_clarification_rejected":
      return {
        key,
        metaTemplateName,
        safeBody: `Action needed for ${brand} order ${orderNo}: ${safeReason} Please resubmit your UTR/proof on your tracking page.${link}`,
        components: [orderNo, safeReason],
      };
    case "order_preparing":
      return {
        key,
        metaTemplateName,
        safeBody: `Hi ${name}, our kitchen is now preparing your eggless ${brand} order ${orderNo}. We'll message you when it's chilled and ready!${link}`,
        components: [name, orderNo],
      };
    case "ready_for_pickup":
      return {
        key,
        metaTemplateName,
        safeBody: `Hi ${name}, your ${brand} order ${orderNo} is chilled and ready for pickup at our MDA Moradabad pickup window. Show your order number on arrival.${link}`,
        components: [name, orderNo],
      };
    case "out_for_delivery":
      return {
        key,
        metaTemplateName,
        safeBody: `Hi ${name}, your ${brand} order ${orderNo} is out for delivery! Please keep it refrigerated at 2–5°C on arrival.${link}`,
        components: [name, orderNo],
      };
    case "delivered_or_picked_up":
      return {
        key,
        metaTemplateName,
        safeBody: `Enjoy your handcrafted eggless Tiramisu, ${name}! Order ${orderNo} is complete. Remember to refrigerate at 2–5°C and savour within 48 hours. — ${brand}`,
        components: [name, orderNo],
      };
    case "order_expired_or_cancelled":
      return {
        key,
        metaTemplateName,
        safeBody: `${brand} update: Order ${orderNo} has been closed (${safeReason}). If you paid after expiry, please reply on WhatsApp support with your UTR.`,
        components: [orderNo, safeReason],
      };
    case "feedback_request":
      return {
        key,
        metaTemplateName,
        safeBody: `Thank you for choosing ${brand}, ${name}! How did you love order ${orderNo}? Reply with your thoughts — every note helps us bake better.`,
        components: [name, orderNo],
      };
    case "staff_support_reply":
      return {
        key,
        metaTemplateName,
        safeBody: `${brand} Support (${orderNo}): ${(ctx.customMessage ?? safeReason).slice(0, 320)}`,
        components: [orderNo, (ctx.customMessage ?? safeReason).slice(0, 320)],
      };
  }
}
