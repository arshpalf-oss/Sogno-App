import crypto from "crypto";
import { phoneToWhatsAppDigits } from "../domain/phone";
import { getEnv } from "../env";
import type { RenderedTemplate } from "./templates";

export interface WhatsAppSendResult {
  ok: boolean;
  provider: "meta_cloud" | "bsp" | "mock";
  providerMessageId: string;
  errorSafe?: string;
}

export interface WhatsAppProvider {
  name: "meta_cloud" | "bsp" | "mock";
  sendTemplate(toE164: string, rendered: RenderedTemplate): Promise<WhatsAppSendResult>;
}

class MockWhatsAppProvider implements WhatsAppProvider {
  name = "mock" as const;
  async sendTemplate(_toE164: string, _rendered: RenderedTemplate): Promise<WhatsAppSendResult> {
    return {
      ok: true,
      provider: "mock",
      providerMessageId: `mock_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
    };
  }
}

class MetaCloudWhatsAppProvider implements WhatsAppProvider {
  name = "meta_cloud" as const;
  constructor(
    private phoneNumberId: string,
    private accessToken: string,
    private apiVersion: string
  ) {}

  async sendTemplate(toE164: string, rendered: RenderedTemplate): Promise<WhatsAppSendResult> {
    const recipient = phoneToWhatsAppDigits(toE164);
    const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipient,
          type: "template",
          template: {
            name: rendered.metaTemplateName,
            language: { code: "en" },
            components: [
              {
                type: "body",
                parameters: rendered.components.map((text) => ({
                  type: "text",
                  text,
                })),
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(8000),
      });

      const body = (await res.json()) as {
        messages?: [{ id?: string }];
        error?: { message?: string; code?: number };
      };

      if (!res.ok || !body.messages?.[0]?.id) {
        return {
          ok: false,
          provider: "meta_cloud",
          providerMessageId: `failed_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
          errorSafe: `Provider rejected request (code ${body.error?.code ?? res.status})`,
        };
      }

      return {
        ok: true,
        provider: "meta_cloud",
        providerMessageId: body.messages[0].id,
      };
    } catch (err) {
      return {
        ok: false,
        provider: "meta_cloud",
        providerMessageId: `failed_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`,
        errorSafe: err instanceof Error ? err.message.slice(0, 140) : "Network error",
      };
    }
  }
}

export function getWhatsAppProvider(): WhatsAppProvider {
  const mode = getEnv("WHATSAPP_PROVIDER", "mock");
  const phoneId = getEnv("WHATSAPP_PHONE_NUMBER_ID");
  const token = getEnv("WHATSAPP_ACCESS_TOKEN");
  const version = getEnv("WHATSAPP_API_VERSION", "v21.0");

  if (mode === "meta_cloud" && phoneId && token) {
    return new MetaCloudWhatsAppProvider(phoneId, token, version);
  }
  return new MockWhatsAppProvider();
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const appSecret = getEnv("WHATSAPP_APP_SECRET");
  if (!appSecret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const provided = signatureHeader.slice("sha256=".length);
  const expected = crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}
