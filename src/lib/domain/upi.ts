import QRCode from "qrcode";
import { fromPaise } from "./money";

export interface UpiPaymentPayload {
  upiId: string;
  payeeName: string;
  amountPaise: number;
  orderNumber: string;
  note?: string;
}

export function buildUpiDeepLink(payload: UpiPaymentPayload): string {
  const params = new URLSearchParams();
  params.set("pa", payload.upiId.trim());
  params.set("pn", payload.payeeName.trim().slice(0, 50));
  params.set("am", fromPaise(payload.amountPaise));
  params.set("cu", "INR");
  params.set("tr", payload.orderNumber);
  params.set("tn", (payload.note ?? `Sogno Order ${payload.orderNumber}`).slice(0, 80));
  return `upi://pay?${params.toString()}`;
}

export async function generateUpiQrDataUrl(upiUri: string): Promise<string> {
  return QRCode.toDataURL(upiUri, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
    color: {
      dark: "#2A1A12",
      light: "#FFFDF9",
    },
  });
}

export function isValidUtr(utr: string, customRegex?: string): boolean {
  const cleaned = utr.trim().toUpperCase();
  if (customRegex) {
    try {
      return new RegExp(customRegex).test(cleaned);
    } catch {
      // Fallback to safe default pattern
    }
  }
  return /^[A-Z0-9-]{8,24}$/.test(cleaned);
}
