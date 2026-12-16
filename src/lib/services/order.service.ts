import { getRepository } from "../db/repository";
import { evaluateCodEligibility } from "../domain/cod";
import { evaluateDeliveryServiceability } from "../domain/delivery";
import { formatINR } from "../domain/money";
import { generateOrderNumber } from "../domain/order-number";
import { normalizeIndianPhone } from "../domain/phone";
import { priceCartItems } from "../domain/pricing";
import {
  canTransitionOrderStatus,
  ORDER_STATUS_LABELS,
  TERMINAL_ORDER_STATUSES,
} from "../domain/state-machine";
import {
  getAvailableSlotsForWindow,
  getISTParts,
  getStoreOpenStatus,
} from "../domain/time";
import type {
  AuthActor,
  CartItemInput,
  GeoPoint,
  OrderDoc,
  OrderSlotSnapshot,
  OrderStatus,
  PaymentMethod,
} from "../domain/types";
import { sanitizePlainText } from "../security/sanitize";
import {
  createOrderTrackingToken,
  hashTrackingToken,
} from "../security/tokens";
import { generateId } from "../utils";
import { sendOrderWhatsAppNotification } from "../whatsapp/service";

export class ServiceError extends Error {
  constructor(
    message: string,
    public statusCode = 400,
    public code = "BAD_REQUEST"
  ) {
    super(message);
  }
}

export interface CreateOrderInput {
  items: CartItemInput[];
  fulfillmentType: "delivery" | "pickup";
  orderMode: "immediate" | "scheduled";
  slotId?: string;
  slotDateKey?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  whatsappTransactionalConsent: boolean;
  marketingConsent: boolean;
  address?: {
    line1: string;
    line2?: string;
    landmark?: string;
    locality: string;
    pinCode: string;
    city: string;
    instructions?: string;
    coordinates?: GeoPoint | null;
  } | null;
  giftMessage?: string;
  customerNotes?: string;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  idempotencyKey?: string;
}

export async function createCustomerOrder(
  input: CreateOrderInput,
  now: Date = new Date()
): Promise<{ order: OrderDoc; trackingToken: string; duplicate?: boolean }> {
  const repo = await getRepository();

  // Idempotent retry check
  if (input.idempotencyKey) {
    const existing = await repo.findOrderByIdempotencyKey(input.idempotencyKey);
    if (existing) {
      const token = createOrderTrackingToken(
        existing.orderNumber,
        existing.customerSnapshot.phone
      );
      return { order: existing, trackingToken: token, duplicate: true };
    }
  }

  const normalizedPhone = normalizeIndianPhone(input.customerPhone);
  if (!normalizedPhone) {
    throw new ServiceError("Please enter a valid 10-digit Indian mobile number.", 400, "INVALID_PHONE");
  }

  const [settings, deliveryConfig, zones, slots, categories, products, variants, customer] =
    await Promise.all([
      repo.getStoreSettings(),
      repo.getDeliveryConfig(),
      repo.listDeliveryZones(),
      repo.listDeliverySlots(),
      repo.listCategories(),
      repo.listProducts(),
      repo.listVariants(),
      repo.findCustomerByPhone(normalizedPhone),
    ]);

  // Fulfillment toggle checks
  if (input.fulfillmentType === "delivery" && !settings.deliveryEnabled) {
    throw new ServiceError("Home delivery is currently unavailable. Please choose self-pickup.", 400, "DELIVERY_DISABLED");
  }
  if (input.fulfillmentType === "pickup" && !settings.pickupEnabled) {
    throw new ServiceError("Self-pickup is currently unavailable.", 400, "PICKUP_DISABLED");
  }
  if (input.fulfillmentType === "delivery" && !input.address) {
    throw new ServiceError("Delivery address is required for home delivery.", 400, "ADDRESS_REQUIRED");
  }

  // Payment method enablement check
  const pay = settings.paymentSettings;
  if (input.paymentMethod === "upi" && !pay.upiEnabled) {
    throw new ServiceError("UPI payment is temporarily disabled.", 400, "PAYMENT_METHOD_DISABLED");
  }
  if (input.paymentMethod === "bank_transfer" && !pay.bankTransferEnabled) {
    throw new ServiceError("Bank transfer payment is not enabled.", 400, "PAYMENT_METHOD_DISABLED");
  }

  // Preliminary pricing pass (for subtotal & prep time)
  const coupon = input.couponCode ? await repo.findCouponByCode(input.couponCode) : null;
  const customerCouponRedemptions = coupon
    ? await repo.countCustomerCouponRedemptions(coupon._id, normalizedPhone)
    : 0;

  const prePrice = priceCartItems({
    cartItems: input.items,
    products,
    variants,
    categories,
    settings,
    coupon,
    couponCodeInput: input.couponCode,
    couponCustomerRedemptions: customerCouponRedemptions,
    deliveryFeePaise: 0,
    peakSurchargePaise: 0,
    now,
  });

  if (!prePrice.valid) {
    throw new ServiceError(prePrice.errors[0]?.message ?? "Invalid cart items.", 400, prePrice.errors[0]?.code ?? "INVALID_CART");
  }

  if (input.couponCode && prePrice.couponError) {
    throw new ServiceError(prePrice.couponError, 400, "COUPON_INVALID");
  }

  // Authoritative delivery calculation
  let deliveryCalc = {
    method: "pickup" as OrderDoc["deliveryCalcSnapshot"]["method"],
    distanceKm: 0,
    straightLineKm: 0,
    zoneCode: undefined as string | undefined,
    zoneName: undefined as string | undefined,
    bandLabel: undefined as string | undefined,
    freeDeliveryApplied: false,
    peakSurchargeApplied: false,
    baseDeliveryFeePaise: 0,
    peakSurchargePaise: 0,
    finalDeliveryFeePaise: 0,
    estimatedMinutes: prePrice.maxPrepTimeMinutes,
  };
  let zoneCodAllowed = true;

  if (input.fulfillmentType === "delivery" && input.address) {
    const subtotalAfterDisc =
      prePrice.totals.itemsSubtotalPaise - prePrice.totals.discountPaise;
    const svc = evaluateDeliveryServiceability({
      config: deliveryConfig,
      zones,
      coordinates: input.address.coordinates,
      pinCode: input.address.pinCode,
      locality: input.address.locality,
      orderSubtotalAfterDiscountPaise: subtotalAfterDisc,
      prepTimeMinutes: prePrice.maxPrepTimeMinutes,
      pickupEnabled: settings.pickupEnabled,
      deliveryEnabled: settings.deliveryEnabled,
    });

    if (!svc.serviceable) {
      throw new ServiceError(
        svc.reason ?? "This address is outside our delivery area.",
        400,
        "NOT_SERVICEABLE"
      );
    }

    if (prePrice.totals.itemsSubtotalPaise < svc.minOrderPaise) {
      throw new ServiceError(
        `Minimum order for delivery to ${svc.zone?.name ?? "your area"} is ${formatINR(
          svc.minOrderPaise
        )}.`,
        400,
        "BELOW_MIN_ORDER"
      );
    }

    zoneCodAllowed = svc.codAllowedByZone;
    deliveryCalc = {
      method: svc.method,
      distanceKm: svc.distanceKm,
      straightLineKm: svc.straightLineKm,
      zoneCode: svc.zone?.code,
      zoneName: svc.zone?.name,
      bandLabel: svc.band?.label,
      freeDeliveryApplied: svc.freeDeliveryApplied,
      peakSurchargeApplied: svc.peakSurchargePaise > 0,
      baseDeliveryFeePaise: svc.baseDeliveryFeePaise,
      peakSurchargePaise: svc.peakSurchargePaise,
      finalDeliveryFeePaise: svc.finalDeliveryFeePaise,
      estimatedMinutes: svc.estimatedMinutes,
    };
  }

  // Final authoritative pricing pass (re-evaluating coupon with zoneCode + delivery fee + tax)
  const finalPrice = priceCartItems({
    cartItems: input.items,
    products,
    variants,
    categories,
    settings,
    coupon,
    couponCodeInput: input.couponCode,
    couponCustomerRedemptions: customerCouponRedemptions,
    zoneCode: deliveryCalc.zoneCode,
    deliveryFeePaise: deliveryCalc.finalDeliveryFeePaise,
    peakSurchargePaise: deliveryCalc.peakSurchargePaise,
    now,
  });

  if (!finalPrice.valid) {
    throw new ServiceError(finalPrice.errors[0]?.message ?? "Cart validation failed.", 400, "INVALID_CART");
  }
  if (input.couponCode && finalPrice.couponError) {
    throw new ServiceError(finalPrice.couponError, 400, "COUPON_INVALID");
  }

  // Validate business hours / cutoff / slot selection
  const ist = getISTParts(now);
  const openStatus = getStoreOpenStatus({
    now,
    businessHours: settings.businessHours,
    holidayClosures: settings.holidayClosures,
    sameDayCutoffTime: settings.sameDayCutoffTime,
  });

  let slotSnapshot: OrderSlotSnapshot;
  let slotCodAllowed = true;
  let reserveSlotId: string | null = null;
  let reserveSlotDateKey = ist.dateKey;

  if (input.orderMode === "immediate") {
    if (!settings.immediateOrderingEnabled) {
      throw new ServiceError("Immediate ordering is currently disabled. Please choose a scheduled slot.", 400, "IMMEDIATE_DISABLED");
    }
    if (!openStatus.isOpenNow || openStatus.pastSameDayCutoff) {
      throw new ServiceError(
        openStatus.notice || "Immediate ordering is closed right now. Please select a scheduled slot.",
        400,
        "STORE_CLOSED"
      );
    }
    slotSnapshot = {
      mode: "immediate",
      dateKey: ist.dateKey,
      label:
        input.fulfillmentType === "pickup"
          ? `Immediate pickup (~${finalPrice.maxPrepTimeMinutes} mins)`
          : `Immediate delivery (~${deliveryCalc.estimatedMinutes} mins)`,
    };
  } else {
    if (!settings.scheduledOrderingEnabled) {
      throw new ServiceError("Scheduled ordering is currently disabled.", 400, "SCHEDULED_DISABLED");
    }
    if (!input.slotId || !input.slotDateKey) {
      throw new ServiceError("Please select a delivery/pickup date and time slot.", 400, "SLOT_REQUIRED");
    }
    const available = getAvailableSlotsForWindow({
      now,
      slots,
      fulfillmentType: input.fulfillmentType,
      businessHours: settings.businessHours,
      holidayClosures: settings.holidayClosures,
      sameDayCutoffTime: settings.sameDayCutoffTime,
      prepTimeMinutes: finalPrice.maxPrepTimeMinutes,
      daysAhead: 7,
    });
    const matched = available.find(
      (s) => s.slotId === input.slotId && s.dateKey === input.slotDateKey
    );
    if (!matched || !matched.isAvailable) {
      throw new ServiceError(
        matched?.unavailableReason ?? "Selected time slot is unavailable or full.",
        400,
        "SLOT_UNAVAILABLE"
      );
    }
    slotCodAllowed = matched.codAllowed;
    reserveSlotId = matched.slotId;
    reserveSlotDateKey = matched.dateKey;
    slotSnapshot = {
      mode: "scheduled",
      slotId: matched.slotId,
      dateKey: matched.dateKey,
      label: `${matched.dateLabel}, ${matched.label}`,
      startTime: matched.startTime,
      endTime: matched.endTime,
    };
  }

  // COD server-side eligibility enforcement
  if (input.paymentMethod === "cod") {
    if (customer?.isCodBlocked) {
      throw new ServiceError(
        "Cash on Delivery is unavailable for this account. Please pay via UPI.",
        400,
        "COD_BLOCKED"
      );
    }
    const codCheck = evaluateCodEligibility({
      settings,
      fulfillmentType: input.fulfillmentType,
      grandTotalPaise: finalPrice.totals.grandTotalPaise,
      normalizedPhone,
      zoneCode: deliveryCalc.zoneCode,
      zoneCodAllowed,
      slotCodAllowed,
      slotId: reserveSlotId ?? undefined,
      allItemsCodAllowed: finalPrice.allItemsCodAllowed,
    });
    if (!codCheck.eligible) {
      throw new ServiceError(codCheck.reason ?? "COD is not eligible.", 400, "COD_INELIGIBLE");
    }
  }

  // Determine initial statuses & inventory commitment mode
  const isCod = input.paymentMethod === "cod";
  const initialPaymentStatus = isCod ? "cash_due" : "pending_payment";
  const initialOrderStatus: OrderStatus = isCod
    ? pay.codAutoConfirm
      ? "confirmed"
      : "payment_review"
    : "awaiting_payment";
  const commitDirectly = isCod && pay.codAutoConfirm;

  // --- Atomic Reservations with Compensating Rollback ---
  const reservedItems: { key: string; qty: number; committed: boolean }[] = [];
  let reservedSlot = false;
  let couponIncrementedId: string | null = null;

  async function rollbackReservations() {
    for (const r of reservedItems) {
      if (r.committed) {
        await repo.atomicReleaseCommittedInventory(r.key, r.qty);
      } else {
        await repo.atomicReleaseReservedInventory(r.key, r.qty);
      }
    }
    if (reservedSlot && reserveSlotId) {
      await repo.atomicReleaseSlot(reserveSlotId, reserveSlotDateKey);
    }
    if (couponIncrementedId) {
      await repo.atomicDecrementCouponUsed(couponIncrementedId);
    }
  }

  try {
    // 1. Reserve delivery/pickup slot atomically
    if (reserveSlotId) {
      const okSlot = await repo.atomicReserveSlot(reserveSlotId, reserveSlotDateKey);
      if (!okSlot) {
        throw new ServiceError(
          "This time slot just filled up. Please choose another slot.",
          409,
          "SLOT_FULL"
        );
      }
      reservedSlot = true;
    }

    // 2. Reserve or commit stock atomically for every item
    const invDateKey = slotSnapshot.dateKey || ist.dateKey;
    for (const item of finalPrice.items) {
      const variant = variants.find((v) => v._id === item.variantId)!;
      const scope = variant.stockScope;
      if (scope === "unlimited") continue;

      const slotKey = scope === "slot" && reserveSlotId ? reserveSlotId : "all";
      const inv = await repo.getOrInitInventory({
        productId: item.productId,
        variantId: item.variantId,
        scope,
        dateKey: invDateKey,
        slotId: slotKey,
        defaultCapacity: variant.defaultDailyStock,
      });

      item.inventoryKey = inv.key;
      const ok = commitDirectly
        ? await repo.atomicCommitDirectInventory(inv.key, item.quantity)
        : await repo.atomicReserveInventory(inv.key, item.quantity);

      if (!ok) {
        throw new ServiceError(
          `Sorry, "${item.name} (${item.variantName})" does not have enough stock remaining.`,
          409,
          "OUT_OF_STOCK"
        );
      }
      reservedItems.push({ key: inv.key, qty: item.quantity, committed: commitDirectly });
    }

    // 3. Atomic coupon usage increment
    if (finalPrice.couponApplied) {
      const okCoupon = await repo.atomicIncrementCouponUsed(finalPrice.couponApplied.couponId);
      if (!okCoupon) {
        throw new ServiceError(
          `Coupon "${finalPrice.couponApplied.code}" has reached its usage limit.`,
          409,
          "COUPON_EXHAUSTED"
        );
      }
      couponIncrementedId = finalPrice.couponApplied.couponId;
    }

    // 4. Upsert customer profile keyed by normalized E.164 phone
    const nowIso = now.toISOString();
    const customerDoc = customer
      ? {
          ...customer,
          name: sanitizePlainText(input.customerName, 100),
          email: input.customerEmail || customer.email,
          whatsappTransactionalConsent: input.whatsappTransactionalConsent,
          marketingConsent: input.marketingConsent,
          consentUpdatedAt: nowIso,
          totalOrders: customer.totalOrders + 1,
          lastOrderAt: nowIso,
          updatedAt: nowIso,
        }
      : {
          _id: generateId("cust"),
          normalizedPhone,
          name: sanitizePlainText(input.customerName, 100),
          email: input.customerEmail || undefined,
          whatsappTransactionalConsent: input.whatsappTransactionalConsent,
          marketingConsent: input.marketingConsent,
          consentUpdatedAt: nowIso,
          totalOrders: 1,
          completedOrders: 0,
          totalSpentPaise: 0,
          lastOrderAt: nowIso,
          isCodBlocked: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
    await repo.upsertCustomer(customerDoc);

    // 5. Generate order number & secure tracking token
    const orderNumber = generateOrderNumber(now);
    const trackingToken = createOrderTrackingToken(orderNumber, normalizedPhone);
    const paymentExpiresAt = isCod
      ? null
      : new Date(now.getTime() + pay.paymentDeadlineMinutes * 60 * 1000).toISOString();

    const order: OrderDoc = {
      _id: generateId("ord"),
      orderNumber,
      customerId: customerDoc._id,
      customerSnapshot: {
        name: customerDoc.name,
        phone: normalizedPhone,
        email: customerDoc.email,
        whatsappTransactionalConsent: input.whatsappTransactionalConsent,
        marketingConsent: input.marketingConsent,
      },
      fulfillmentType: input.fulfillmentType,
      addressSnapshot:
        input.fulfillmentType === "delivery" && input.address
          ? {
              line1: sanitizePlainText(input.address.line1, 200),
              line2: sanitizePlainText(input.address.line2, 200) || undefined,
              landmark: sanitizePlainText(input.address.landmark, 160) || undefined,
              locality: sanitizePlainText(input.address.locality, 120),
              pinCode: input.address.pinCode,
              city: sanitizePlainText(input.address.city, 80) || "Moradabad",
              instructions: sanitizePlainText(input.address.instructions, 250) || undefined,
              coordinates: input.address.coordinates ?? undefined,
            }
          : null,
      pickupStoreSnapshot:
        input.fulfillmentType === "pickup"
          ? {
              name: settings.businessName,
              address: settings.storeAddress,
              instructions: settings.pickupInstructions,
              phone: settings.supportPhone,
            }
          : null,
      deliveryCalcSnapshot: deliveryCalc,
      slotSnapshot,
      itemsSnapshot: finalPrice.items,
      totalsSnapshot: finalPrice.totals,
      policySnapshot: {
        cancellationWindowMinutes: settings.cancellationWindowMinutes,
        cancellationPolicySummary: settings.cancellationPolicySummary,
        refundPolicySummary: settings.refundPolicySummary,
        paymentDeadlineMinutes: pay.paymentDeadlineMinutes,
        upiIdAtOrder: pay.upiId,
        upiPayeeNameAtOrder: pay.upiPayeeName,
      },
      giftMessage: sanitizePlainText(input.giftMessage, 250) || undefined,
      customerNotes: sanitizePlainText(input.customerNotes, 300) || undefined,
      internalNotes: [],
      paymentMethod: input.paymentMethod,
      paymentStatus: initialPaymentStatus,
      orderStatus: initialOrderStatus,
      inventoryState:
        reservedItems.length === 0 ? "none" : commitDirectly ? "committed" : "reserved",
      slotReserved: reservedSlot,
      paymentExpiresAt,
      paymentReminderSentAt: null,
      slotReminderSentAt: null,
      deliveryAssignment: { assigneeType: "unassigned" },
      trackingTokenHash: hashTrackingToken(trackingToken),
      idempotencyKey: input.idempotencyKey,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await repo.createOrder(order);

    // 6. Save Coupon Redemption ledger
    if (finalPrice.couponApplied) {
      await repo.createCouponRedemption({
        _id: generateId("cr"),
        couponId: finalPrice.couponApplied.couponId,
        couponCode: finalPrice.couponApplied.code,
        orderId: order._id,
        orderNumber: order.orderNumber,
        normalizedPhone,
        discountPaise: finalPrice.couponApplied.discountPaise,
        released: false,
        createdAt: nowIso,
      });
    }

    // 7. Create initial PaymentRecord & OrderEvent
    await repo.createPaymentRecord({
      _id: generateId("pay"),
      orderId: order._id,
      orderNumber: order.orderNumber,
      type: "payment",
      method: input.paymentMethod,
      amountPaise: order.totalsSnapshot.grandTotalPaise,
      status: initialPaymentStatus,
      gatewayProvider: "manual",
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await repo.createOrderEvent({
      _id: generateId("evt"),
      orderId: order._id,
      orderNumber: order.orderNumber,
      eventType: "order_created",
      toOrderStatus: initialOrderStatus,
      toPaymentStatus: initialPaymentStatus,
      actorType: "customer",
      actorName: customerDoc.name,
      publicMessage: isCod
        ? pay.codAutoConfirm
          ? "Cash on Delivery order confirmed. We will prepare your desserts shortly."
          : "Order placed with Cash on Delivery and awaiting quick store confirmation."
        : `Order placed. Complete manual ${
            input.paymentMethod === "upi" ? "UPI" : "bank transfer"
          } payment within ${pay.paymentDeadlineMinutes} minutes.`,
      createdAt: nowIso,
    });

    await repo.createNotification({
      _id: generateId("ntf"),
      type: "order_created",
      severity: isCod ? "info" : "warning",
      title: `New ${isCod ? "COD" : input.paymentMethod.toUpperCase()} order ${order.orderNumber}`,
      message: `${customerDoc.name} · ${formatINR(order.totalsSnapshot.grandTotalPaise)} (${
        order.fulfillmentType
      })`,
      entityType: "order",
      entityId: order._id,
      isRead: false,
      createdAt: nowIso,
    });

    // Fire WhatsApp update (safe non-blocking fallback if provider unavailable)
    await sendOrderWhatsAppNotification({
      order,
      templateKey: isCod
        ? pay.codAutoConfirm
          ? "payment_verified_confirmed"
          : "order_received_awaiting_payment"
        : "order_received_awaiting_payment",
      minutesRemaining: pay.paymentDeadlineMinutes,
    });

    return { order, trackingToken };
  } catch (err) {
    await rollbackReservations();
    throw err;
  }
}

/**
 * Releases reserved or committed inventory, slot capacity, and coupon redemption idempotently.
 */
export async function releaseOrderAllocations(
  order: OrderDoc,
  restockCommitted: boolean
): Promise<OrderDoc> {
  const repo = await getRepository();

  if (order.inventoryState === "reserved") {
    for (const item of order.itemsSnapshot) {
      if (item.inventoryKey) {
        await repo.atomicReleaseReservedInventory(item.inventoryKey, item.quantity);
      }
    }
    order.inventoryState = "released";
  } else if (order.inventoryState === "committed" && restockCommitted) {
    for (const item of order.itemsSnapshot) {
      if (item.inventoryKey) {
        await repo.atomicReleaseCommittedInventory(item.inventoryKey, item.quantity);
      }
    }
    order.inventoryState = "released";
  }

  if (order.slotReserved && order.slotSnapshot.slotId) {
    await repo.atomicReleaseSlot(order.slotSnapshot.slotId, order.slotSnapshot.dateKey);
    order.slotReserved = false;
  }

  const releasedRedemption = await repo.releaseCouponRedemptionByOrder(order._id);
  if (releasedRedemption) {
    await repo.atomicDecrementCouponUsed(releasedRedemption.couponId);
  }

  return order;
}

export async function transitionOrderStatusByStaff(params: {
  orderId: string;
  toStatus: OrderStatus;
  actor: AuthActor;
  reason?: string;
  collectCodNow?: boolean;
  restockOnCancel?: boolean;
  ipAddress?: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderById(params.orderId);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");

  const effectivePaymentStatus =
    params.collectCodNow &&
    order.paymentStatus === "cash_due" &&
    (params.toStatus === "delivered" || params.toStatus === "picked_up")
      ? "cash_collected"
      : order.paymentStatus;

  const check = canTransitionOrderStatus({
    from: order.orderStatus,
    to: params.toStatus,
    paymentStatus: effectivePaymentStatus,
    fulfillmentType: order.fulfillmentType,
    role: params.actor.role,
    reason: params.reason,
  });

  if (!check.ok) {
    throw new ServiceError(check.error ?? "Status transition not allowed.", 400, "INVALID_TRANSITION");
  }

  const nowIso = new Date().toISOString();
  const prevOrderStatus = order.orderStatus;
  const prevPaymentStatus = order.paymentStatus;

  order.orderStatus = params.toStatus;
  if (effectivePaymentStatus !== prevPaymentStatus) {
    order.paymentStatus = effectivePaymentStatus;
    await repo.createPaymentRecord({
      _id: generateId("pay"),
      orderId: order._id,
      orderNumber: order.orderNumber,
      type: "payment",
      method: order.paymentMethod,
      amountPaise: order.totalsSnapshot.grandTotalPaise,
      status: "cash_collected",
      gatewayProvider: "manual",
      actorId: params.actor.id,
      actorName: params.actor.name,
      reason: "Cash collected on order completion",
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  if (params.toStatus === "cancelled") {
    order.cancellationReason = sanitizePlainText(params.reason, 400);
    await releaseOrderAllocations(order, params.restockOnCancel ?? true);
  }
  if (params.toStatus === "failed_delivery") {
    order.failureReason = sanitizePlainText(params.reason, 400);
  }
  order.updatedAt = nowIso;

  await repo.updateOrder(order);

  // Update customer stats on completion
  if (params.toStatus === "delivered" || params.toStatus === "picked_up") {
    const cust = await repo.findCustomerByPhone(order.customerSnapshot.phone);
    if (cust) {
      cust.completedOrders += 1;
      if (effectivePaymentStatus === "cash_collected" && prevPaymentStatus === "cash_due") {
        cust.totalSpentPaise += order.totalsSnapshot.grandTotalPaise;
      }
      cust.updatedAt = nowIso;
      await repo.upsertCustomer(cust);
    }
  }

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: params.toStatus === "cancelled" ? "order_cancelled" : "order_status_changed",
    fromOrderStatus: prevOrderStatus,
    toOrderStatus: params.toStatus,
    fromPaymentStatus: prevPaymentStatus,
    toPaymentStatus: order.paymentStatus,
    actorType: params.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: params.actor.id,
    actorName: params.actor.name,
    publicMessage:
      params.toStatus === "cancelled"
        ? `Order cancelled: ${order.cancellationReason}`
        : params.toStatus === "failed_delivery"
        ? `Delivery could not be completed: ${order.failureReason}`
        : `Order status updated to ${ORDER_STATUS_LABELS[params.toStatus]}.`,
    internalNote: params.reason,
    createdAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    action: `order.status.${params.toStatus}`,
    entityType: "order",
    entityId: order._id,
    before: { orderStatus: prevOrderStatus, paymentStatus: prevPaymentStatus },
    after: { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus },
    reason: params.reason,
    ipAddress: params.ipAddress,
    createdAt: nowIso,
  });

  // Dispatch matching WhatsApp template
  const templateMap: Partial<Record<OrderStatus, Parameters<typeof sendOrderWhatsAppNotification>[0]["templateKey"]>> = {
    preparing: "order_preparing",
    ready_for_pickup: "ready_for_pickup",
    out_for_delivery: "out_for_delivery",
    delivered: "delivered_or_picked_up",
    picked_up: "delivered_or_picked_up",
    cancelled: "order_expired_or_cancelled",
  };
  const tpl = templateMap[params.toStatus];
  if (tpl) {
    await sendOrderWhatsAppNotification({ order, templateKey: tpl, reason: params.reason });
  }

  return order;
}

export async function cancelOrderByCustomer(params: {
  orderNumber: string;
  reason: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderByNumber(params.orderNumber);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");

  if (TERMINAL_ORDER_STATUSES.has(order.orderStatus)) {
    throw new ServiceError("This order is already closed and cannot be cancelled.", 400, "ORDER_TERMINAL");
  }

  if (order.orderStatus === "preparing" || order.orderStatus === "out_for_delivery" || order.orderStatus === "ready_for_pickup") {
    throw new ServiceError(
      "Preparation has already started. Please message WhatsApp support for cancellation assistance.",
      400,
      "CANCELLATION_WINDOW_CLOSED"
    );
  }

  const windowMins = order.policySnapshot.cancellationWindowMinutes;
  const elapsedMins = (Date.now() - new Date(order.createdAt).getTime()) / 60000;
  if (order.orderStatus === "confirmed" && elapsedMins > windowMins) {
    throw new ServiceError(
      `Self-service cancellation is available within ${windowMins} minutes of ordering. Please contact WhatsApp support.`,
      400,
      "CANCELLATION_WINDOW_EXPIRED"
    );
  }

  const nowIso = new Date().toISOString();
  const prevStatus = order.orderStatus;
  order.orderStatus = "cancelled";
  order.cancellationReason = sanitizePlainText(params.reason, 300);
  order.updatedAt = nowIso;
  await releaseOrderAllocations(order, true);
  await repo.updateOrder(order);

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "order_cancelled",
    fromOrderStatus: prevStatus,
    toOrderStatus: "cancelled",
    fromPaymentStatus: order.paymentStatus,
    toPaymentStatus: order.paymentStatus,
    actorType: "customer",
    actorName: order.customerSnapshot.name,
    publicMessage: `Order cancelled by customer: ${order.cancellationReason}`,
    createdAt: nowIso,
  });

  await sendOrderWhatsAppNotification({
    order,
    templateKey: "order_expired_or_cancelled",
    reason: order.cancellationReason,
  });

  return order;
}

export async function assignDeliveryResource(params: {
  orderId: string;
  assigneeType: "unassigned" | "internal" | "third_party";
  name?: string;
  phone?: string;
  externalRef?: string;
  notes?: string;
  actor: AuthActor;
  ipAddress?: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderById(params.orderId);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");
  if (order.fulfillmentType !== "delivery") {
    throw new ServiceError("Delivery assignment applies only to home-delivery orders.", 400);
  }

  const nowIso = new Date().toISOString();
  const prev = order.deliveryAssignment;
  const cleanName = sanitizePlainText(params.name, 100) || undefined;
  const cleanPhone = params.phone ? normalizeIndianPhone(params.phone) ?? sanitizePlainText(params.phone, 20) : undefined;
  const cleanRef = sanitizePlainText(params.externalRef, 100) || undefined;
  const cleanNotes = sanitizePlainText(params.notes, 300) || undefined;

  order.deliveryAssignment = {
    assigneeType: params.assigneeType,
    name: cleanName,
    phone: cleanPhone,
    externalRef: cleanRef,
    notes: cleanNotes,
    assignedAt: nowIso,
    assignedBy: params.actor.name,
  };
  order.updatedAt = nowIso;
  await repo.updateOrder(order);

  await repo.createDeliveryAssignment({
    _id: generateId("delasg"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    assigneeType: params.assigneeType,
    name: cleanName,
    phone: cleanPhone,
    externalRef: cleanRef,
    notes: cleanNotes,
    assignedBy: params.actor.name,
    assignedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "delivery_assigned",
    actorType: params.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: params.actor.id,
    actorName: params.actor.name,
    publicMessage:
      params.assigneeType === "unassigned"
        ? "Delivery assignment cleared."
        : `Assigned to ${params.assigneeType === "internal" ? "Sogno delivery staff" : "delivery partner"}${cleanName ? `: ${cleanName}` : ""}.`,
    internalNote: cleanNotes,
    createdAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    action: "order.assign_delivery",
    entityType: "order",
    entityId: order._id,
    before: prev as unknown as Record<string, unknown>,
    after: order.deliveryAssignment as unknown as Record<string, unknown>,
    reason: cleanNotes,
    ipAddress: params.ipAddress,
    createdAt: nowIso,
  });

  return order;
}

export async function recordRefundOrAdjustment(params: {
  orderId: string;
  type: "refund" | "adjustment";
  amountPaise: number;
  reason: string;
  referenceId?: string;
  cancelOrder?: boolean;
  restockItems?: boolean;
  actor: AuthActor;
  ipAddress?: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderById(params.orderId);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");

  const alreadyRefunded = order.totalsSnapshot.refundedTotalPaise ?? 0;
  const maxRefundable = order.totalsSnapshot.grandTotalPaise - alreadyRefunded;
  if (params.type === "refund" && params.amountPaise > maxRefundable) {
    throw new ServiceError(
      `Refund exceeds remaining refundable balance (${formatINR(maxRefundable)}).`,
      400,
      "REFUND_EXCEEDS_BALANCE"
    );
  }

  const nowIso = new Date().toISOString();
  const prevPaymentStatus = order.paymentStatus;
  const prevOrderStatus = order.orderStatus;

  if (params.type === "refund") {
    order.totalsSnapshot.refundedTotalPaise = alreadyRefunded + params.amountPaise;
    order.paymentStatus =
      order.totalsSnapshot.refundedTotalPaise >= order.totalsSnapshot.grandTotalPaise
        ? "refunded"
        : "partially_refunded";
  }

  if (params.cancelOrder && !TERMINAL_ORDER_STATUSES.has(order.orderStatus)) {
    order.orderStatus = "cancelled";
    order.cancellationReason = sanitizePlainText(params.reason, 400);
    await releaseOrderAllocations(order, Boolean(params.restockItems));
  }
  order.updatedAt = nowIso;
  await repo.updateOrder(order);

  await repo.createPaymentRecord({
    _id: generateId("pay"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    type: params.type,
    method: order.paymentMethod,
    amountPaise: params.amountPaise,
    status: order.paymentStatus,
    referenceId: sanitizePlainText(params.referenceId, 100) || undefined,
    gatewayProvider: "manual",
    actorId: params.actor.id,
    actorName: params.actor.name,
    reason: sanitizePlainText(params.reason, 400),
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "refund_recorded",
    fromOrderStatus: prevOrderStatus,
    toOrderStatus: order.orderStatus,
    fromPaymentStatus: prevPaymentStatus,
    toPaymentStatus: order.paymentStatus,
    actorType: params.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: params.actor.id,
    actorName: params.actor.name,
    publicMessage:
      params.type === "refund"
        ? `Manual refund of ${formatINR(params.amountPaise)} recorded.`
        : `Account adjustment of ${formatINR(params.amountPaise)} recorded.`,
    internalNote: params.reason,
    createdAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    action: `order.${params.type}`,
    entityType: "order",
    entityId: order._id,
    before: { paymentStatus: prevPaymentStatus, refundedTotalPaise: alreadyRefunded },
    after: {
      paymentStatus: order.paymentStatus,
      refundedTotalPaise: order.totalsSnapshot.refundedTotalPaise,
    },
    reason: params.reason,
    ipAddress: params.ipAddress,
    createdAt: nowIso,
  });

  return order;
}
