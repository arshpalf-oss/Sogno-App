import crypto from "crypto";
import { getISTParts } from "./time";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateOrderNumber(now: Date = new Date()): string {
  const { compactDate } = getISTParts(now);
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `SOG-${compactDate}-${suffix}`;
}

export function generateTicketNumber(now: Date = new Date()): string {
  const { compactDate } = getISTParts(now);
  const bytes = crypto.randomBytes(3);
  let suffix = "";
  for (let i = 0; i < 3; i++) {
    suffix += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return `TKT-${compactDate}-${suffix}`;
}
