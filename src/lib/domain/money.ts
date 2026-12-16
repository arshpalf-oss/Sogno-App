export function toPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0;
  return Math.round(rupees * 100);
}

export function fromPaise(paise: number): string {
  return (Math.round(paise) / 100).toFixed(2);
}

export function assertNonNegativePaise(paise: number, label = "amount"): number {
  if (!Number.isInteger(paise) || paise < 0) {
    throw new Error(`Invalid integer paise for ${label}: ${paise}`);
  }
  return paise;
}

export function formatINR(paise: number, options?: { showDecimals?: boolean }): string {
  const safe = Math.round(Number.isFinite(paise) ? paise : 0);
  const showDecimals = options?.showDecimals ?? safe % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe / 100);
}

export function calculatePercentagePaise(basePaise: number, percent: number): number {
  if (basePaise <= 0 || percent <= 0) return 0;
  return Math.round((basePaise * percent) / 100);
}

export function calculateTaxPaise(
  taxablePaise: number,
  ratePercent: number,
  inclusive: boolean
): number {
  if (taxablePaise <= 0 || ratePercent <= 0) return 0;
  if (inclusive) {
    return Math.round(taxablePaise - (taxablePaise * 100) / (100 + ratePercent));
  }
  return Math.round((taxablePaise * ratePercent) / 100);
}
