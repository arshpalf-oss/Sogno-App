import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import { verifyWhatsAppWebhookSignature } from "@/lib/whatsapp/provider";
import {
  processWhatsAppWebhookPayload,
  type MetaWebhookPayload,
} from "@/lib/whatsapp/service";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expectedToken = getEnv("WHATSAPP_VERIFY_TOKEN");

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Webhook verification failed." }, { status: 403 });
}

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `wa_webhook:${ip}`, limit: 120, windowMs: 60 * 1000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");

  if (!verifyWhatsAppWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as MetaWebhookPayload;
    const summary = await processWhatsAppWebhookPayload(payload);
    return NextResponse.json({ ok: true, ...summary });
  } catch {
    return NextResponse.json({ error: "Invalid webhook JSON payload." }, { status: 400 });
  }
}
