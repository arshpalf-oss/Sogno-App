import { getRepository } from "../db/repository";
import { getISTParts, parseHHMM } from "../domain/time";
import { sendInternalAlertEmail } from "../notifications/email";
import { generateId } from "../utils";
import { sendOrderWhatsAppNotification } from "../whatsapp/service";
import { releaseOrderAllocations } from "./order.service";

export async function expireUnpaidOrders(now: Date = new Date()): Promise<{
  expiredCount: number;
  overdueAlertsCount: number;
  expiredOrderNumbers: string[];
}> {
  const repo = await getRepository();
  const settings = await repo.getStoreSettings();
  const graceMs = settings.paymentSettings.proofReviewGraceMinutes * 60 * 1000;
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const candidates = await repo.listOrders({
    orderStatus: "awaiting_payment,payment_review",
    limit: 500,
  });

  let expiredCount = 0;
  let overdueAlertsCount = 0;
  const expiredOrderNumbers: string[] = [];

  for (const order of candidates) {
    if (order.paymentMethod === "cod" || !order.paymentExpiresAt) continue;
    const deadlineMs = new Date(order.paymentExpiresAt).getTime();
    if (deadlineMs > nowMs) continue;

    // Proof already submitted / under review gets grace period so paying customers aren't auto-dropped
    const inReview =
      order.paymentStatus === "proof_submitted" || order.paymentStatus === "under_review";
    if (inReview && nowMs < deadlineMs + graceMs) {
      await repo.createNotification({
        _id: generateId("ntf"),
        type: "payment_review_overdue",
        severity: "urgent",
        title: `Overdue payment review: ${order.orderNumber}`,
        message: "Payment deadline passed while proof awaits verification. Please review urgently.",
        entityType: "order",
        entityId: order._id,
        isRead: false,
        createdAt: nowIso,
      });
      overdueAlertsCount++;
      continue;
    }

    const prevOrderStatus = order.orderStatus;
    const prevPaymentStatus = order.paymentStatus;

    order.orderStatus = "expired";
    order.paymentStatus = "expired";
    order.cancellationReason = "Payment verification deadline elapsed.";
    order.updatedAt = nowIso;

    await releaseOrderAllocations(order, true);
    await repo.updateOrder(order);

    await repo.createOrderEvent({
      _id: generateId("evt"),
      orderId: order._id,
      orderNumber: order.orderNumber,
      eventType: "order_expired",
      fromOrderStatus: prevOrderStatus,
      toOrderStatus: "expired",
      fromPaymentStatus: prevPaymentStatus,
      toPaymentStatus: "expired",
      actorType: "system",
      actorName: "Expiry Scheduler",
      publicMessage:
        "Payment deadline elapsed without verified payment. Reserved stock has been released.",
      createdAt: nowIso,
    });

    await repo.createNotification({
      _id: generateId("ntf"),
      type: "order_expired",
      severity: "info",
      title: `Order expired: ${order.orderNumber}`,
      message: "Unpaid order expired and reserved stock was released.",
      entityType: "order",
      entityId: order._id,
      isRead: false,
      createdAt: nowIso,
    });

    await sendOrderWhatsAppNotification({
      order,
      templateKey: "order_expired_or_cancelled",
      reason: "Payment deadline elapsed",
    });

    expiredCount++;
    expiredOrderNumbers.push(order.orderNumber);
  }

  if (expiredCount > 0) {
    await sendInternalAlertEmail({
      subject: `[Sogno] ${expiredCount} unpaid order(s) expired`,
      text: `Expired orders: ${expiredOrderNumbers.join(", ")}`,
    });
  }

  return { expiredCount, overdueAlertsCount, expiredOrderNumbers };
}

export async function sendPaymentReminders(now: Date = new Date()): Promise<{
  remindersSent: number;
}> {
  const repo = await getRepository();
  const settings = await repo.getStoreSettings();
  const leadMs = settings.paymentSettings.paymentReminderBeforeMinutes * 60 * 1000;
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const orders = await repo.listOrders({
    orderStatus: "awaiting_payment",
    paymentStatus: "pending_payment,rejected",
    limit: 200,
  });

  let remindersSent = 0;
  for (const order of orders) {
    if (!order.paymentExpiresAt || order.paymentReminderSentAt) continue;
    const deadlineMs = new Date(order.paymentExpiresAt).getTime();
    const remainingMs = deadlineMs - nowMs;
    if (remainingMs > 0 && remainingMs <= leadMs) {
      const minutesRemaining = Math.max(1, Math.ceil(remainingMs / 60000));
      order.paymentReminderSentAt = nowIso;
      order.updatedAt = nowIso;
      await repo.updateOrder(order);

      await sendOrderWhatsAppNotification({
        order,
        templateKey: "payment_reminder",
        minutesRemaining,
      });

      await repo.createOrderEvent({
        _id: generateId("evt"),
        orderId: order._id,
        orderNumber: order.orderNumber,
        eventType: "reminder_sent",
        actorType: "system",
        actorName: "Reminder Scheduler",
        publicMessage: `Payment reminder sent (~${minutesRemaining} minutes remaining).`,
        createdAt: nowIso,
      });
      remindersSent++;
    }
  }

  return { remindersSent };
}

export async function sendUpcomingSlotReminders(now: Date = new Date()): Promise<{
  remindersSent: number;
}> {
  const repo = await getRepository();
  const ist = getISTParts(now);
  const nowIso = now.toISOString();

  const orders = await repo.listOrders({
    orderStatus: "confirmed,preparing",
    limit: 300,
  });

  let remindersSent = 0;
  for (const order of orders) {
    if (
      order.slotSnapshot.mode !== "scheduled" ||
      order.slotSnapshot.dateKey !== ist.dateKey ||
      !order.slotSnapshot.startTime ||
      order.slotReminderSentAt
    ) {
      continue;
    }

    const startMins = parseHHMM(order.slotSnapshot.startTime);
    const diffMins = startMins - ist.minutesSinceMidnight;
    if (diffMins > 0 && diffMins <= 90) {
      order.slotReminderSentAt = nowIso;
      order.updatedAt = nowIso;
      await repo.updateOrder(order);

      await repo.createNotification({
        _id: generateId("ntf"),
        type: "order_created",
        severity: "info",
        title: `Upcoming slot: ${order.orderNumber}`,
        message: `${order.fulfillmentType} slot ${order.slotSnapshot.label} starts in ~${diffMins} mins.`,
        entityType: "order",
        entityId: order._id,
        isRead: false,
        createdAt: nowIso,
      });
      remindersSent++;
    }
  }

  return { remindersSent };
}
