import { getRepository } from "../db/repository";
import { formatINR } from "../domain/money";
import {
  canRejectPayment,
  canSubmitProof,
  canVerifyPayment,
  TERMINAL_ORDER_STATUSES,
} from "../domain/state-machine";
import { isValidUtr } from "../domain/upi";
import type { AuthActor, OrderDoc } from "../domain/types";
import { sanitizePlainText } from "../security/sanitize";
import { uploadPrivateProof } from "../storage/provider";
import { generateId } from "../utils";
import { sendOrderWhatsAppNotification } from "../whatsapp/service";
import { ServiceError } from "./order.service";

export async function submitPaymentProofForOrder(params: {
  orderNumber: string;
  utrNumber?: string;
  customerNote?: string;
  file?: { buffer: Buffer; ext: string; mimeType: string; safeName: string };
  submittedBy: "customer" | "staff";
}): Promise<{ order: OrderDoc; proofId?: string }> {
  const repo = await getRepository();
  const [order, settings] = await Promise.all([
    repo.findOrderByNumber(params.orderNumber),
    repo.getStoreSettings(),
  ]);

  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");
  if (order.paymentMethod === "cod") {
    throw new ServiceError("Cash on Delivery orders do not require payment proof.", 400);
  }
  if (!canSubmitProof(order.paymentStatus, order.orderStatus)) {
    throw new ServiceError(
      `Payment proof cannot be submitted while order is "${order.orderStatus}" / "${order.paymentStatus}".`,
      400,
      "PROOF_NOT_ALLOWED"
    );
  }

  const cleanUtr = (params.utrNumber ?? "").trim().toUpperCase();
  if (cleanUtr && !isValidUtr(cleanUtr, settings.paymentSettings.utrRegex)) {
    throw new ServiceError(
      settings.paymentSettings.utrFormatHint ||
        "Enter a valid UTR/reference number (8–24 alphanumeric characters).",
      400,
      "INVALID_UTR"
    );
  }
  if (!cleanUtr && !params.file) {
    throw new ServiceError(
      "Please enter your UTR/reference number or attach a payment screenshot.",
      400,
      "PROOF_REQUIRED"
    );
  }
  if (settings.paymentSettings.requireProofScreenshot && !params.file && !order.latestProofId) {
    throw new ServiceError("A payment screenshot upload is required.", 400, "SCREENSHOT_REQUIRED");
  }

  const nowIso = new Date().toISOString();
  let proofId: string | undefined;

  if (params.file) {
    const stored = await uploadPrivateProof({
      buffer: params.file.buffer,
      ext: params.file.ext,
      mimeType: params.file.mimeType,
      orderNumber: order.orderNumber,
    });
    const proof = await repo.createPaymentProof({
      _id: generateId("prf"),
      orderId: order._id,
      orderNumber: order.orderNumber,
      storageProvider: stored.provider,
      storageKey: stored.storageKey,
      originalFileName: params.file.safeName,
      mimeType: params.file.mimeType,
      sizeBytes: params.file.buffer.length,
      utrNumber: cleanUtr || undefined,
      customerNote: sanitizePlainText(params.customerNote, 250) || undefined,
      submittedBy: params.submittedBy,
      uploadedAt: nowIso,
    });
    proofId = proof._id;
    order.latestProofId = proof._id;
  }

  const prevOrderStatus = order.orderStatus;
  const prevPaymentStatus = order.paymentStatus;

  if (cleanUtr) order.latestUtrNumber = cleanUtr;
  order.latestProofSubmittedAt = nowIso;
  order.paymentStatus = "proof_submitted";
  order.orderStatus = "payment_review";
  order.rejectionReason = undefined;
  order.updatedAt = nowIso;

  await repo.updateOrder(order);

  await repo.createPaymentRecord({
    _id: generateId("pay"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    type: "payment",
    method: order.paymentMethod,
    amountPaise: order.totalsSnapshot.grandTotalPaise,
    status: "proof_submitted",
    utrNumber: cleanUtr || order.latestUtrNumber,
    gatewayProvider: "manual",
    reason: sanitizePlainText(params.customerNote, 250) || undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "payment_proof_submitted",
    fromOrderStatus: prevOrderStatus,
    toOrderStatus: "payment_review",
    fromPaymentStatus: prevPaymentStatus,
    toPaymentStatus: "proof_submitted",
    actorType: params.submittedBy === "staff" ? "staff" : "customer",
    actorName: params.submittedBy === "staff" ? "Staff" : order.customerSnapshot.name,
    publicMessage:
      "Payment proof received. Our team is checking bank/UPI records manually to confirm your order.",
    createdAt: nowIso,
  });

  await repo.createNotification({
    _id: generateId("ntf"),
    type: "payment_proof_submitted",
    severity: "urgent",
    title: `Verify payment: ${order.orderNumber}`,
    message: `${formatINR(order.totalsSnapshot.grandTotalPaise)} · UTR ${
      cleanUtr || "(screenshot attached)"
    }`,
    entityType: "order",
    entityId: order._id,
    isRead: false,
    createdAt: nowIso,
  });

  await sendOrderWhatsAppNotification({
    order,
    templateKey: "payment_proof_received",
  });

  return { order, proofId };
}

export async function verifyManualPayment(params: {
  orderId: string;
  actor: AuthActor;
  utrNumber?: string;
  note?: string;
  ipAddress?: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderById(params.orderId);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");

  if (order.paymentStatus === "verified") {
    return order; // Idempotent guard
  }
  if (!canVerifyPayment(order.paymentStatus, order.orderStatus)) {
    throw new ServiceError(
      `Cannot verify payment when order is "${order.orderStatus}" / "${order.paymentStatus}".`,
      400,
      "VERIFY_NOT_ALLOWED"
    );
  }

  const nowIso = new Date().toISOString();
  const prevOrderStatus = order.orderStatus;
  const prevPaymentStatus = order.paymentStatus;

  // Idempotently convert reserved stock to committed stock
  if (order.inventoryState === "reserved") {
    for (const item of order.itemsSnapshot) {
      if (item.inventoryKey) {
        await repo.atomicCommitReservedInventory(item.inventoryKey, item.quantity);
      }
    }
    order.inventoryState = "committed";
  }

  if (params.utrNumber?.trim()) {
    order.latestUtrNumber = params.utrNumber.trim().toUpperCase();
  }
  order.paymentStatus = "verified";
  order.orderStatus = "confirmed";
  order.verifiedAt = nowIso;
  order.verifiedBy = params.actor.name;
  order.rejectionReason = undefined;
  order.updatedAt = nowIso;

  await repo.updateOrder(order);

  // Update customer spent metric upon verified receipt
  const customer = await repo.findCustomerByPhone(order.customerSnapshot.phone);
  if (customer) {
    customer.totalSpentPaise += order.totalsSnapshot.grandTotalPaise;
    customer.updatedAt = nowIso;
    await repo.upsertCustomer(customer);
  }

  await repo.createPaymentRecord({
    _id: generateId("pay"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    type: "payment",
    method: order.paymentMethod,
    amountPaise: order.totalsSnapshot.grandTotalPaise,
    status: "verified",
    utrNumber: order.latestUtrNumber,
    gatewayProvider: "manual",
    actorId: params.actor.id,
    actorName: params.actor.name,
    reason: sanitizePlainText(params.note, 300) || "Verified against UPI/bank statement",
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "payment_status_changed",
    fromOrderStatus: prevOrderStatus,
    toOrderStatus: "confirmed",
    fromPaymentStatus: prevPaymentStatus,
    toPaymentStatus: "verified",
    actorType: params.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: params.actor.id,
    actorName: params.actor.name,
    publicMessage:
      "Payment verified and order confirmed! Our kitchen will begin preparing your chilled eggless Tiramisu.",
    internalNote: params.note,
    createdAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    action: "payment.verify",
    entityType: "order",
    entityId: order._id,
    before: { paymentStatus: prevPaymentStatus, orderStatus: prevOrderStatus },
    after: {
      paymentStatus: "verified",
      orderStatus: "confirmed",
      utrNumber: order.latestUtrNumber,
    },
    reason: params.note || "Manual bank/UPI statement verified",
    ipAddress: params.ipAddress,
    createdAt: nowIso,
  });

  await sendOrderWhatsAppNotification({
    order,
    templateKey: "payment_verified_confirmed",
  });

  return order;
}

export async function rejectOrClarifyPayment(params: {
  orderId: string;
  actor: AuthActor;
  reason: string;
  mode: "reject" | "clarify";
  ipAddress?: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderById(params.orderId);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");
  if (!canRejectPayment(order.paymentStatus, order.orderStatus)) {
    throw new ServiceError(
      `Cannot reject/request clarification when order is "${order.orderStatus}" / "${order.paymentStatus}".`,
      400,
      "REJECT_NOT_ALLOWED"
    );
  }

  const nowIso = new Date().toISOString();
  const prevOrderStatus = order.orderStatus;
  const prevPaymentStatus = order.paymentStatus;
  const cleanReason = sanitizePlainText(params.reason, 400);

  order.paymentStatus = "rejected";
  order.orderStatus = "awaiting_payment";
  order.rejectionReason =
    params.mode === "clarify" ? `Clarification requested: ${cleanReason}` : cleanReason;
  order.updatedAt = nowIso;

  await repo.updateOrder(order);

  await repo.createPaymentRecord({
    _id: generateId("pay"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    type: "payment",
    method: order.paymentMethod,
    amountPaise: order.totalsSnapshot.grandTotalPaise,
    status: "rejected",
    utrNumber: order.latestUtrNumber,
    gatewayProvider: "manual",
    actorId: params.actor.id,
    actorName: params.actor.name,
    reason: order.rejectionReason,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "payment_status_changed",
    fromOrderStatus: prevOrderStatus,
    toOrderStatus: "awaiting_payment",
    fromPaymentStatus: prevPaymentStatus,
    toPaymentStatus: "rejected",
    actorType: params.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: params.actor.id,
    actorName: params.actor.name,
    publicMessage: `${order.rejectionReason} Please resubmit a valid UTR or screenshot.`,
    internalNote: cleanReason,
    createdAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    action: params.mode === "clarify" ? "payment.clarify" : "payment.reject",
    entityType: "order",
    entityId: order._id,
    before: { paymentStatus: prevPaymentStatus, orderStatus: prevOrderStatus },
    after: { paymentStatus: "rejected", orderStatus: "awaiting_payment" },
    reason: cleanReason,
    ipAddress: params.ipAddress,
    createdAt: nowIso,
  });

  await sendOrderWhatsAppNotification({
    order,
    templateKey: "payment_clarification_rejected",
    reason: order.rejectionReason,
  });

  return order;
}

export async function markCodCashCollected(params: {
  orderId: string;
  actor: AuthActor;
  note?: string;
  ipAddress?: string;
}): Promise<OrderDoc> {
  const repo = await getRepository();
  const order = await repo.findOrderById(params.orderId);
  if (!order) throw new ServiceError("Order not found.", 404, "NOT_FOUND");
  if (order.paymentMethod !== "cod") {
    throw new ServiceError("Only Cash on Delivery orders can be marked cash collected.", 400);
  }
  if (order.paymentStatus === "cash_collected") return order;
  if (order.paymentStatus !== "cash_due") {
    throw new ServiceError(`Cannot mark cash collected from status "${order.paymentStatus}".`, 400);
  }
  if (TERMINAL_ORDER_STATUSES.has(order.orderStatus) && !["delivered", "picked_up"].includes(order.orderStatus)) {
    throw new ServiceError("Cannot collect cash on a cancelled/expired/failed order.", 400);
  }

  const nowIso = new Date().toISOString();
  order.paymentStatus = "cash_collected";
  order.updatedAt = nowIso;
  await repo.updateOrder(order);

  const cust = await repo.findCustomerByPhone(order.customerSnapshot.phone);
  if (cust) {
    cust.totalSpentPaise += order.totalsSnapshot.grandTotalPaise;
    cust.updatedAt = nowIso;
    await repo.upsertCustomer(cust);
  }

  await repo.createPaymentRecord({
    _id: generateId("pay"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    type: "payment",
    method: "cod",
    amountPaise: order.totalsSnapshot.grandTotalPaise,
    status: "cash_collected",
    gatewayProvider: "manual",
    actorId: params.actor.id,
    actorName: params.actor.name,
    reason: sanitizePlainText(params.note, 250) || "COD cash collected",
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await repo.createOrderEvent({
    _id: generateId("evt"),
    orderId: order._id,
    orderNumber: order.orderNumber,
    eventType: "payment_status_changed",
    fromPaymentStatus: "cash_due",
    toPaymentStatus: "cash_collected",
    actorType: params.actor.collection === "admin_users" ? "admin" : "staff",
    actorId: params.actor.id,
    actorName: params.actor.name,
    publicMessage: `Cash payment of ${formatINR(order.totalsSnapshot.grandTotalPaise)} received.`,
    internalNote: params.note,
    createdAt: nowIso,
  });

  await repo.createAuditLog({
    _id: generateId("aud"),
    actorId: params.actor.id,
    actorName: params.actor.name,
    actorRole: params.actor.role,
    action: "payment.cod_collected",
    entityType: "order",
    entityId: order._id,
    before: { paymentStatus: "cash_due" },
    after: { paymentStatus: "cash_collected" },
    reason: params.note || "Cash collected",
    ipAddress: params.ipAddress,
    createdAt: nowIso,
  });

  return order;
}
