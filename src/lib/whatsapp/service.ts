import { getAppBaseUrl } from "../env";
import { getRepository } from "../db/repository";
import type { OrderDoc, WhatsAppTemplateKey } from "../domain/types";
import { logError, logInfo } from "../monitoring/logger";
import { createOrderTrackingToken } from "../security/tokens";
import { generateId } from "../utils";
import { getWhatsAppProvider } from "./provider";
import { renderWhatsAppTemplate } from "./templates";

export async function sendOrderWhatsAppNotification(params: {
  order: OrderDoc;
  templateKey: WhatsAppTemplateKey;
  reason?: string;
  customMessage?: string;
  minutesRemaining?: number;
  forceWithoutConsent?: boolean;
}): Promise<{ sent: boolean; skipped?: boolean; logId?: string }> {
  const repo = await getRepository();
  const settings = await repo.getStoreSettings();

  if (!settings.whatsappEnabled) {
    return { sent: false, skipped: true };
  }

  if (!params.order.customerSnapshot.whatsappTransactionalConsent && !params.forceWithoutConsent) {
    return { sent: false, skipped: true };
  }

  const token = createOrderTrackingToken(
    params.order.orderNumber,
    params.order.customerSnapshot.phone
  );
  const trackingUrl = `${getAppBaseUrl()}/orders/${encodeURIComponent(
    params.order.orderNumber
  )}?t=${token}`;

  const rendered = renderWhatsAppTemplate(params.templateKey, {
    order: params.order,
    trackingUrl,
    upiId: settings.paymentSettings.upiId,
    reason: params.reason,
    customMessage: params.customMessage,
    businessName: settings.businessName,
    minutesRemaining: params.minutesRemaining,
  });

  const provider = getWhatsAppProvider();
  const nowIso = new Date().toISOString();

  let result;
  try {
    result = await provider.sendTemplate(params.order.customerSnapshot.phone, rendered);
  } catch (err) {
    logError("whatsapp_send_exception", err, { orderNumber: params.order.orderNumber });
    result = {
      ok: false,
      provider: provider.name,
      providerMessageId: `err_${generateId("wa")}`,
      errorSafe: "WhatsApp dispatch unavailable; customer can view update in-app.",
    };
  }

  const log = await repo.createWhatsAppLog({
    _id: generateId("wal"),
    orderId: params.order._id,
    orderNumber: params.order.orderNumber,
    normalizedPhone: params.order.customerSnapshot.phone,
    direction: "outbound",
    templateKey: params.templateKey,
    bodyPreview: rendered.safeBody,
    provider: result.provider,
    providerMessageId: result.providerMessageId,
    status: result.ok ? "sent" : "failed",
    retryCount: 0,
    lastErrorSafe: result.errorSafe,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  if (!result.ok) {
    await repo.createNotification({
      _id: generateId("ntf"),
      type: "whatsapp_failed",
      severity: "warning",
      title: "WhatsApp delivery failed",
      message: `Template "${params.templateKey}" failed for ${params.order.orderNumber}.`,
      entityType: "order",
      entityId: params.order._id,
      isRead: false,
      createdAt: nowIso,
    });
  } else {
    logInfo("whatsapp_sent", {
      orderNumber: params.order.orderNumber,
      templateKey: params.templateKey,
      provider: result.provider,
    });
  }

  return { sent: result.ok, logId: log._id };
}

export interface MetaWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        statuses?: Array<{
          id: string;
          status: "sent" | "delivered" | "read" | "failed";
          timestamp?: string;
          errors?: Array<{ title?: string; code?: number }>;
        }>;
        messages?: Array<{
          id: string;
          from: string;
          timestamp?: string;
          text?: { body?: string };
        }>;
      };
    }>;
  }>;
}

/**
 * Idempotently processes Meta Cloud API webhook status & inbound message events.
 */
export async function processWhatsAppWebhookPayload(
  payload: MetaWebhookPayload
): Promise<{ updatedStatuses: number; recordedInbound: number; duplicatesSkipped: number }> {
  const repo = await getRepository();
  let updatedStatuses = 0;
  let recordedInbound = 0;
  let duplicatesSkipped = 0;
  const nowIso = new Date().toISOString();

  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value) continue;

      for (const st of value.statuses ?? []) {
        const existing = await repo.findWhatsAppLogByProviderId(st.id);
        if (!existing) continue;
        const eventKey = `st:${st.id}:${st.status}`;
        if (existing.webhookEventId === eventKey || existing.status === st.status) {
          duplicatesSkipped++;
          continue;
        }
        existing.status = st.status;
        existing.webhookEventId = eventKey;
        if (st.status === "failed" && st.errors?.[0]) {
          existing.lastErrorSafe = `Code ${st.errors[0].code ?? "err"}: ${
            st.errors[0].title ?? "Delivery failed"
          }`;
        }
        existing.updatedAt = nowIso;
        await repo.updateWhatsAppLog(existing);
        updatedStatuses++;
      }

      for (const msg of value.messages ?? []) {
        const existing = await repo.findWhatsAppLogByProviderId(msg.id);
        if (existing) {
          duplicatesSkipped++;
          continue;
        }
        const rawFrom = msg.from.startsWith("+") ? msg.from : `+${msg.from}`;
        const safeText = (msg.text?.body ?? "[Non-text message]").replace(/[<>]/g, "").slice(0, 400);
        await repo.createWhatsAppLog({
          _id: generateId("wal"),
          normalizedPhone: rawFrom,
          direction: "inbound",
          bodyPreview: safeText,
          provider: "meta_cloud",
          providerMessageId: msg.id,
          webhookEventId: `in:${msg.id}`,
          status: "received",
          retryCount: 0,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        recordedInbound++;
      }
    }
  }

  return { updatedStatuses, recordedInbound, duplicatesSkipped };
}
