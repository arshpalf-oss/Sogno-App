import crypto from "crypto";
import { getMediaSigningSecret, getTrackingTokenSecret } from "../env";

function hmacHex(secret: string, data: string): string {
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

function safeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
  } catch {
    return false;
  }
}

export function createOrderTrackingToken(
  orderNumber: string,
  normalizedPhone: string
): string {
  return hmacHex(getTrackingTokenSecret(), `track:${orderNumber}:${normalizedPhone}`).slice(0, 32);
}

export function hashTrackingToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function verifyOrderTrackingToken(
  token: string | null | undefined,
  expectedHash: string
): boolean {
  if (!token || !expectedHash) return false;
  const candidateHash = hashTrackingToken(token.trim());
  return safeEqualHex(candidateHash, expectedHash);
}

export function createSignedProofUrl(
  proofId: string,
  ttlSeconds = 300
): { url: string; exp: number; sig: string } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = hmacHex(getMediaSigningSecret(), `proof:${proofId}:${exp}`).slice(0, 40);
  const url = `/api/media/proof/${encodeURIComponent(proofId)}?exp=${exp}&sig=${sig}`;
  return { url, exp, sig };
}

export function verifySignedProofUrl(
  proofId: string,
  expParam: string | null,
  sigParam: string | null
): { ok: boolean; reason?: string } {
  if (!expParam || !sigParam) {
    return { ok: false, reason: "Missing signature parameters." };
  }
  const exp = Number(expParam);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) {
    return { ok: false, reason: "Payment proof link has expired. Refresh to view." };
  }
  const expected = hmacHex(getMediaSigningSecret(), `proof:${proofId}:${exp}`).slice(0, 40);
  if (!safeEqualHex(sigParam, expected)) {
    return { ok: false, reason: "Invalid payment proof signature." };
  }
  return { ok: true };
}
