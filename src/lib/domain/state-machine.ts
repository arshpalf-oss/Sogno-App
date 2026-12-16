import type {
  AdminRole,
  FulfillmentType,
  OrderStatus,
  PaymentStatus,
} from "./types";

export const TERMINAL_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "delivered",
  "picked_up",
  "cancelled",
  "expired",
  "failed_delivery",
]);

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  draft: "Draft",
  awaiting_payment: "Awaiting payment",
  payment_review: "Payment under review",
  confirmed: "Confirmed",
  preparing: "Preparing",
  ready_for_pickup: "Ready for pickup",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  picked_up: "Picked up",
  cancelled: "Cancelled",
  expired: "Expired",
  failed_delivery: "Failed delivery",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending_payment: "Pending payment",
  proof_submitted: "Proof submitted",
  under_review: "Under review",
  verified: "Verified",
  rejected: "Rejected",
  expired: "Expired",
  cash_due: "Cash due",
  cash_collected: "Cash collected",
  refunded: "Refunded",
  partially_refunded: "Partially refunded",
};

export interface TransitionRule {
  from: OrderStatus[];
  to: OrderStatus;
  allowedRoles: AdminRole[];
  fulfillment?: FulfillmentType;
  requiresReason?: boolean;
  allowedPaymentStatuses?: PaymentStatus[];
}

export const ORDER_TRANSITION_RULES: TransitionRule[] = [
  {
    from: ["confirmed"],
    to: "preparing",
    allowedRoles: ["owner", "admin", "kitchen_staff"],
    allowedPaymentStatuses: ["verified", "cash_due", "cash_collected"],
  },
  {
    from: ["preparing"],
    to: "ready_for_pickup",
    allowedRoles: ["owner", "admin", "kitchen_staff"],
    fulfillment: "pickup",
  },
  {
    from: ["preparing"],
    to: "out_for_delivery",
    allowedRoles: ["owner", "admin", "dispatcher"],
    fulfillment: "delivery",
  },
  {
    from: ["ready_for_pickup"],
    to: "picked_up",
    allowedRoles: ["owner", "admin", "kitchen_staff", "dispatcher"],
    fulfillment: "pickup",
    allowedPaymentStatuses: ["verified", "cash_collected"],
  },
  {
    from: ["out_for_delivery"],
    to: "delivered",
    allowedRoles: ["owner", "admin", "dispatcher"],
    fulfillment: "delivery",
    allowedPaymentStatuses: ["verified", "cash_collected"],
  },
  {
    from: ["out_for_delivery"],
    to: "failed_delivery",
    allowedRoles: ["owner", "admin", "dispatcher"],
    fulfillment: "delivery",
    requiresReason: true,
  },
  {
    from: ["awaiting_payment", "payment_review", "confirmed", "preparing"],
    to: "cancelled",
    allowedRoles: ["owner", "admin"],
    requiresReason: true,
  },
];

export function canTransitionOrderStatus(params: {
  from: OrderStatus;
  to: OrderStatus;
  paymentStatus: PaymentStatus;
  fulfillmentType: FulfillmentType;
  role: AdminRole;
  reason?: string;
}): { ok: boolean; error?: string } {
  const { from, to, paymentStatus, fulfillmentType, role, reason } = params;

  if (from === to) {
    return { ok: false, error: `Order is already in "${ORDER_STATUS_LABELS[to]}" status.` };
  }

  if (TERMINAL_ORDER_STATUSES.has(from)) {
    return {
      ok: false,
      error: `Cannot change fulfillment status from terminal state "${ORDER_STATUS_LABELS[from]}".`,
    };
  }

  const rule = ORDER_TRANSITION_RULES.find((r) => r.from.includes(from) && r.to === to);
  if (!rule) {
    return {
      ok: false,
      error: `Transition from "${ORDER_STATUS_LABELS[from]}" to "${ORDER_STATUS_LABELS[to]}" is not permitted.`,
    };
  }

  if (rule.fulfillment && rule.fulfillment !== fulfillmentType) {
    return {
      ok: false,
      error: `Status "${ORDER_STATUS_LABELS[to]}" is only valid for ${rule.fulfillment} orders.`,
    };
  }

  if (!rule.allowedRoles.includes(role)) {
    return {
      ok: false,
      error: `Role "${role}" is not authorized to move orders to "${ORDER_STATUS_LABELS[to]}".`,
    };
  }

  if (
    rule.allowedPaymentStatuses &&
    !rule.allowedPaymentStatuses.includes(paymentStatus)
  ) {
    if (
      (to === "delivered" || to === "picked_up") &&
      paymentStatus === "cash_due"
    ) {
      return {
        ok: false,
        error: "Collect COD cash (or enable cash collection on completion) before completing this order.",
      };
    }
    return {
      ok: false,
      error: `Payment must be verified (current: "${PAYMENT_STATUS_LABELS[paymentStatus]}") before moving to "${ORDER_STATUS_LABELS[to]}".`,
    };
  }

  if (rule.requiresReason && (!reason || reason.trim().length < 3)) {
    return {
      ok: false,
      error: `A clear reason is required when marking an order "${ORDER_STATUS_LABELS[to]}".`,
    };
  }

  return { ok: true };
}

export function getAllowedNextStatuses(params: {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  fulfillmentType: FulfillmentType;
  role: AdminRole;
}): OrderStatus[] {
  if (TERMINAL_ORDER_STATUSES.has(params.orderStatus)) return [];
  const candidates: OrderStatus[] = [];
  for (const rule of ORDER_TRANSITION_RULES) {
    if (!rule.from.includes(params.orderStatus)) continue;
    if (rule.fulfillment && rule.fulfillment !== params.fulfillmentType) continue;
    if (!rule.allowedRoles.includes(params.role)) continue;
    if (
      rule.allowedPaymentStatuses &&
      !rule.allowedPaymentStatuses.includes(params.paymentStatus) &&
      !((rule.to === "delivered" || rule.to === "picked_up") && params.paymentStatus === "cash_due")
    ) {
      continue;
    }
    candidates.push(rule.to);
  }
  return Array.from(new Set(candidates));
}

export function canVerifyPayment(paymentStatus: PaymentStatus, orderStatus: OrderStatus): boolean {
  if (TERMINAL_ORDER_STATUSES.has(orderStatus)) return false;
  return ["pending_payment", "proof_submitted", "under_review", "rejected"].includes(paymentStatus);
}

export function canRejectPayment(paymentStatus: PaymentStatus, orderStatus: OrderStatus): boolean {
  if (TERMINAL_ORDER_STATUSES.has(orderStatus)) return false;
  return ["pending_payment", "proof_submitted", "under_review"].includes(paymentStatus);
}

export function canSubmitProof(paymentStatus: PaymentStatus, orderStatus: OrderStatus): boolean {
  if (TERMINAL_ORDER_STATUSES.has(orderStatus)) return false;
  return ["pending_payment", "rejected", "proof_submitted"].includes(paymentStatus);
}
