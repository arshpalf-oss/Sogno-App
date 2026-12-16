/**
 * Indian mobile number validation and E.164 normalization (+91XXXXXXXXXX).
 */
export function normalizeIndianPhone(input: string): string | null {
  if (typeof input !== "string") return null;
  const digits = input.replace(/[^\d]/g, "");
  let national = digits;

  if (digits.length === 12 && digits.startsWith("91")) {
    national = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    national = digits.slice(1);
  } else if (digits.length === 13 && digits.startsWith("091")) {
    national = digits.slice(3);
  }

  if (!/^[6-9]\d{9}$/.test(national)) {
    return null;
  }
  return `+91${national}`;
}

export function getLastFourDigits(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  return digits.slice(-4);
}

export function maskPhone(phone: string): string {
  const normalized = normalizeIndianPhone(phone);
  if (!normalized) return "••••";
  return `+91 ••••••${normalized.slice(-4)}`;
}

export function phoneToWhatsAppDigits(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}
