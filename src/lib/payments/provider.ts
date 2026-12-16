import { buildUpiDeepLink, generateUpiQrDataUrl } from "../domain/upi";
import type { OrderDoc, PaymentMethod, StoreSettingsDoc } from "../domain/types";

export interface PaymentIntentResult {
  provider: "manual" | "razorpay" | "cashfree";
  method: PaymentMethod;
  amountPaise: number;
  upiDeepLink?: string;
  upiQrDataUrl?: string;
  staticQrImageUrl?: string;
  upiId?: string;
  payeeName?: string;
  bankDetails?: {
    accountName: string;
    bankName: string;
    accountNumber: string;
    ifsc: string;
    branch: string;
  };
  instructions: string;
  requiresManualVerification: boolean;
}

/**
 * Payment abstraction layer so Phase 3 can plug in Razorpay/Cashfree
 * without reworking the core Order or checkout models.
 */
export async function buildManualPaymentInstructions(
  order: OrderDoc,
  settings: StoreSettingsDoc
): Promise<PaymentIntentResult> {
  const pay = settings.paymentSettings;

  if (order.paymentMethod === "upi") {
    const upiId = order.policySnapshot.upiIdAtOrder || pay.upiId;
    const payeeName = order.policySnapshot.upiPayeeNameAtOrder || pay.upiPayeeName;
    const upiDeepLink = buildUpiDeepLink({
      upiId,
      payeeName,
      amountPaise: order.totalsSnapshot.grandTotalPaise,
      orderNumber: order.orderNumber,
      note: `Sogno ${order.orderNumber}`,
    });
    const upiQrDataUrl = pay.dynamicUpiQrEnabled
      ? await generateUpiQrDataUrl(upiDeepLink)
      : undefined;

    return {
      provider: "manual",
      method: "upi",
      amountPaise: order.totalsSnapshot.grandTotalPaise,
      upiDeepLink,
      upiQrDataUrl,
      staticQrImageUrl: pay.staticQrImageUrl || undefined,
      upiId,
      payeeName,
      instructions: pay.upiInstructions,
      requiresManualVerification: true,
    };
  }

  if (order.paymentMethod === "bank_transfer") {
    return {
      provider: "manual",
      method: "bank_transfer",
      amountPaise: order.totalsSnapshot.grandTotalPaise,
      bankDetails: {
        accountName: pay.bankAccountName,
        bankName: pay.bankName,
        accountNumber: pay.bankAccountNumber,
        ifsc: pay.bankIfsc,
        branch: pay.bankBranch,
      },
      instructions: pay.bankInstructions,
      requiresManualVerification: true,
    };
  }

  return {
    provider: "manual",
    method: "cod",
    amountPaise: order.totalsSnapshot.grandTotalPaise,
    instructions: pay.codInstructions,
    requiresManualVerification: false,
  };
}
