import { formatINR } from "./money";
import type { FulfillmentType, StoreSettingsDoc } from "./types";

export interface CodEligibilityResult {
  eligible: boolean;
  reason?: string;
}

export function evaluateCodEligibility(params: {
  settings: StoreSettingsDoc;
  fulfillmentType: FulfillmentType;
  grandTotalPaise: number;
  normalizedPhone?: string;
  zoneCode?: string;
  zoneCodAllowed: boolean;
  slotCodAllowed: boolean;
  slotId?: string;
  allItemsCodAllowed: boolean;
}): CodEligibilityResult {
  const pay = params.settings.paymentSettings;

  if (!pay.codEnabled) {
    return { eligible: false, reason: "Cash on Delivery is currently disabled." };
  }

  if (params.fulfillmentType === "pickup" && !pay.codAllowedForPickup) {
    return {
      eligible: false,
      reason: "Cash payment at pickup is disabled. Please pay via UPI or bank transfer.",
    };
  }

  if (
    params.normalizedPhone &&
    pay.codBlockedPhones.includes(params.normalizedPhone)
  ) {
    return {
      eligible: false,
      reason: "Cash on Delivery is not available for this mobile number. Please pay online.",
    };
  }

  if (!params.allItemsCodAllowed) {
    return {
      eligible: false,
      reason: "One or more items in your cart require prepaid payment.",
    };
  }

  if (params.fulfillmentType === "delivery") {
    if (!params.zoneCodAllowed) {
      return {
        eligible: false,
        reason: "Cash on Delivery is not available in this delivery zone.",
      };
    }
    if (
      pay.codAllowedZoneCodes.length > 0 &&
      (!params.zoneCode || !pay.codAllowedZoneCodes.includes(params.zoneCode))
    ) {
      return {
        eligible: false,
        reason: "Cash on Delivery is limited to selected Moradabad zones.",
      };
    }
  }

  if (params.slotId && (!params.slotCodAllowed || pay.codBlockedSlotIds.includes(params.slotId))) {
    return {
      eligible: false,
      reason: "Cash on Delivery is not available for the selected time slot.",
    };
  }

  if (params.grandTotalPaise < pay.codMinOrderPaise) {
    return {
      eligible: false,
      reason: `Cash on Delivery requires a minimum order of ${formatINR(pay.codMinOrderPaise)}.`,
    };
  }

  if (pay.codMaxOrderPaise > 0 && params.grandTotalPaise > pay.codMaxOrderPaise) {
    return {
      eligible: false,
      reason: `Cash on Delivery is available up to ${formatINR(pay.codMaxOrderPaise)}. Please pay via UPI.`,
    };
  }

  return { eligible: true };
}
