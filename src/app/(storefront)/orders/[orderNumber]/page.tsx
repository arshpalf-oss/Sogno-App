"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  Copy,
  Check,
  Smartphone,
  UploadCloud,
  MessageCircle,
  Clock,
  AlertTriangle,
  Store,
  Truck,
  CheckCircle2,
  XCircle,
  RefreshCw,
} from "lucide-react";
import { Button, Card, Input, Label, Separator, Textarea } from "@/components/ui/primitives";
import {
  CountdownTimer,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/brand/SognoBrand";
import { StorefrontShell, type PublicShellSettings } from "@/components/storefront/StorefrontShell";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";
import { phoneToWhatsAppDigits } from "@/lib/domain/phone";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/domain/types";

interface TrackingPayload {
  order: {
    orderNumber: string;
    createdAt: string;
    fulfillmentType: "delivery" | "pickup";
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    paymentExpiresAt: string | null;
    latestUtrNumber?: string;
    hasUploadedProof: boolean;
    rejectionReason?: string;
    cancellationReason?: string;
    customerFirstName: string;
    maskedPhone: string;
    addressSummary: { line1?: string; locality: string; pinCode: string; city: string; landmark?: string } | null;
    pickupStore: { name: string; address: string; instructions: string; phone: string } | null;
    slotSnapshot: { label: string; mode: string };
    deliveryCalcSnapshot: { distanceKm: number; estimatedMinutes: number };
    items: Array<{
      productId: string;
      name: string;
      variantName: string;
      quantity: number;
      lineTotalPaise: number;
      addOns: Array<{ name: string }>;
      note?: string;
    }>;
    totals: {
      itemsSubtotalPaise: number;
      discountPaise: number;
      couponCode?: string;
      packagingFeePaise: number;
      deliveryFeePaise: number;
      taxPaise: number;
      grandTotalPaise: number;
    };
    giftMessage?: string;
    deliveryAssignment: { assigneeType: string; name?: string; externalRef?: string } | null;
    canSubmitProof: boolean;
    canCustomerCancel: boolean;
  };
  events: Array<{
    id: string;
    eventType: string;
    toOrderStatus?: string;
    publicMessage: string;
    createdAt: string;
  }>;
  paymentInstructions: {
    method: string;
    upiId?: string;
    payeeName?: string;
    upiDeepLink?: string;
    upiQrDataUrl?: string;
    staticQrImageUrl?: string;
    bankDetails?: {
      accountName: string;
      bankName: string;
      accountNumber: string;
      ifsc: string;
      branch: string;
    };
    instructions: string;
  } | null;
  supportWhatsApp: string;
  supportPhone: string;
  serverNow: string;
}

const FALLBACK: PublicShellSettings = {
  businessName: "Sogno",
  tagline: "Handcrafted Eggless Tiramisu Atelier",
  announcementText: "",
  storeAddress: "MDA Colony, Moradabad",
  supportPhone: "+91 98765 00000",
  supportWhatsApp: "+919876500000",
  supportEmail: "",
  instagramUrl: "",
  logoUrl: "",
  gstin: "",
  legalName: "Sogno",
  fssaiNumber: "",
  businessHours: [],
};

function OrderDetailInner() {
  const params = useParams<{ orderNumber: string }>();
  const searchParams = useSearchParams();
  const token = searchParams.get("t") ?? "";
  const { toast } = useToast();

  const [data, setData] = React.useState<TrackingPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedField, setCopiedField] = React.useState<string | null>(null);

  const [utrNumber, setUtrNumber] = React.useState("");
  const [customerNote, setCustomerNote] = React.useState("");
  const [proofFile, setProofFile] = React.useState<File | null>(null);
  const [submittingProof, setSubmittingProof] = React.useState(false);

  const [cancelling, setCancelling] = React.useState(false);

  const loadOrder = React.useCallback(async () => {
    try {
      const url = `/api/orders/${encodeURIComponent(params.orderNumber)}?t=${encodeURIComponent(
        token
      )}`;
      const res = await fetch(url, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to load order.");
        return;
      }
      setData(json as TrackingPayload);
      setError(null);
      if (json.order?.latestUtrNumber) {
        setUtrNumber((prev) => prev || json.order.latestUtrNumber);
      }
    } catch {
      setError("Network error while refreshing order status.");
    } finally {
      setLoading(false);
    }
  }, [params.orderNumber, token]);

  React.useEffect(() => {
    void loadOrder();
    const timer = setInterval(() => {
      void loadOrder();
    }, 20000);
    return () => clearInterval(timer);
  }, [loadOrder]);

  function copyText(label: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedField(label);
    toast(`${label} copied`, "success");
    setTimeout(() => setCopiedField(null), 2000);
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return;
    if (!utrNumber.trim() && !proofFile) {
      toast("Enter your UTR reference number or upload a screenshot.", "error");
      return;
    }

    setSubmittingProof(true);
    try {
      const form = new FormData();
      form.append("token", token);
      form.append("utrNumber", utrNumber.trim());
      form.append("customerNote", customerNote.trim());
      if (proofFile) form.append("proofFile", proofFile);

      const res = await fetch(
        `/api/orders/${encodeURIComponent(data.order.orderNumber)}/payment-proof`,
        { method: "POST", body: form }
      );
      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "Could not submit proof.", "error");
        return;
      }
      toast("Payment proof received! Our team is verifying it now.", "success");
      setProofFile(null);
      setCustomerNote("");
      await loadOrder();
    } catch {
      toast("Network error uploading proof.", "error");
    } finally {
      setSubmittingProof(false);
    }
  }

  async function handleCustomerCancel() {
    if (!data) return;
    const reason = window.prompt("Please enter a brief reason for cancelling this order:");
    if (!reason || reason.trim().length < 3) return;

    setCancelling(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(data.order.orderNumber)}/cancel`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, reason: reason.trim() }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "Could not cancel order.", "error");
        return;
      }
      toast("Order cancelled.", "info");
      await loadOrder();
    } finally {
      setCancelling(false);
    }
  }

  const settingsForShell: PublicShellSettings = data
    ? {
        ...FALLBACK,
        supportPhone: data.supportPhone,
        supportWhatsApp: data.supportWhatsApp,
      }
    : FALLBACK;

  if (loading) {
    return (
      <StorefrontShell settings={settingsForShell}>
        <div className="mx-auto max-w-3xl px-4 py-16 text-center text-sm text-[#725A4E]">
          Loading your Sogno order...
        </div>
      </StorefrontShell>
    );
  }

  if (error || !data) {
    return (
      <StorefrontShell settings={settingsForShell}>
        <div className="mx-auto max-w-lg px-4 py-16">
          <Card className="p-8 text-center space-y-4">
            <XCircle className="h-10 w-10 text-[#A63D2F] mx-auto" />
            <h1 className="font-display text-3xl text-[#2A1A12]">Access Needed</h1>
            <p className="text-sm text-[#6B5346]">{error || "Order not found."}</p>
            <Link href="/track">
              <Button>Verify with Phone Digits</Button>
            </Link>
          </Card>
        </div>
      </StorefrontShell>
    );
  }

  const { order, events, paymentInstructions } = data;
  const waDigits = phoneToWhatsAppDigits(data.supportWhatsApp);
  const waSupportUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    `Hi Sogno! Need help with order ${order.orderNumber} (${order.orderStatus}).`
  )}`;

  const showUpiPanel =
    Boolean(paymentInstructions) &&
    !["confirmed", "preparing", "ready_for_pickup", "out_for_delivery", "delivered", "picked_up", "cancelled", "expired"].includes(
      order.orderStatus
    );

  const stageSteps =
    order.fulfillmentType === "pickup"
      ? [
          { key: "confirmed", label: "Confirmed" },
          { key: "preparing", label: "Preparing" },
          { key: "ready_for_pickup", label: "Ready" },
          { key: "picked_up", label: "Picked Up" },
        ]
      : [
          { key: "confirmed", label: "Confirmed" },
          { key: "preparing", label: "Preparing" },
          { key: "out_for_delivery", label: "Out for Delivery" },
          { key: "delivered", label: "Delivered" },
        ];
  const stageIdx = stageSteps.findIndex((s) => s.key === order.orderStatus);

  return (
    <StorefrontShell settings={settingsForShell}>
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-6">
        {/* Top order header */}
        <Card className="p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#805B22]">
              Order Reference
            </p>
            <div className="flex items-center gap-2">
              <h1 className="font-mono text-2xl sm:text-3xl font-bold text-[#2A1A12]">
                {order.orderNumber}
              </h1>
              <button
                type="button"
                aria-label="Copy order number"
                onClick={() => copyText("Order number", order.orderNumber)}
                className="p-1.5 rounded-lg bg-[#F2EAE0] text-[#4E3427] cursor-pointer"
              >
                {copiedField === "Order number" ? (
                  <Check className="h-3.5 w-3.5 text-[#266044]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <p className="text-xs text-[#725A4E]">
              Placed {formatISTTimestamp(order.createdAt)} · {order.customerFirstName} ({order.maskedPhone})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.orderStatus} />
            <PaymentStatusBadge status={order.paymentStatus} />
            <button
              type="button"
              onClick={() => void loadOrder()}
              aria-label="Refresh status"
              className="h-8 w-8 rounded-full border border-[#E4D8C7] flex items-center justify-center hover:bg-[#F2EAE0] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </Card>

        {/* Rejection / Clarification banner */}
        {order.paymentStatus === "rejected" && order.rejectionReason && (
          <div className="rounded-2xl border border-[#ECC2BA] bg-[#FCECE9] p-4 flex items-start gap-3 text-sm text-[#A63D2F]">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Action Needed — Payment Verification Update</p>
              <p className="text-xs mt-1">{order.rejectionReason}</p>
            </div>
          </div>
        )}

        {/* Dynamic Manual UPI / Bank Transfer Payment Panel */}
        {showUpiPanel && paymentInstructions && (
          <Card className="p-5 sm:p-6 border-[#D8C5A5] bg-gradient-to-br from-[#FFFDF9] to-[#F8F1E7] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-3xl font-semibold text-[#2A1A12]">
                  Complete Manual {paymentInstructions.method === "upi" ? "UPI" : "Bank"} Payment
                </h2>
                <p className="text-xs text-[#6B5346] mt-0.5">
                  Exact payable amount:{" "}
                  <strong className="text-[#2A1A12] text-sm">
                    {formatINR(order.totals.grandTotalPaise)}
                  </strong>
                </p>
              </div>
              {order.paymentExpiresAt && (
                <div className="rounded-xl border border-[#E6D0A7] bg-[#FAF2E1] px-3.5 py-2 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#805B22] flex items-center gap-1 justify-center">
                    <Clock className="h-3 w-3" /> Time Left
                  </p>
                  <CountdownTimer
                    expiresAtIso={order.paymentExpiresAt}
                    serverNowIso={data.serverNow}
                    onExpire={() => void loadOrder()}
                  />
                </div>
              )}
            </div>

            {paymentInstructions.method === "upi" && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-5 flex flex-col items-center gap-3 rounded-2xl border border-[#E4D8C7] bg-[#FFFDF9] p-4">
                  {paymentInstructions.upiQrDataUrl ? (
                    <img
                      src={paymentInstructions.upiQrDataUrl}
                      alt={`UPI QR code for ${formatINR(order.totals.grandTotalPaise)}`}
                      className="h-52 w-52 rounded-xl border border-[#EFE5D7]"
                    />
                  ) : paymentInstructions.staticQrImageUrl ? (
                    <img
                      src={paymentInstructions.staticQrImageUrl}
                      alt="Sogno Payment QR"
                      className="h-52 w-52 rounded-xl object-contain"
                    />
                  ) : null}
                  {paymentInstructions.upiDeepLink && (
                    <a
                      href={paymentInstructions.upiDeepLink}
                      className="w-full inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#3D2418] text-[#FAF6F0] text-sm font-semibold hover:bg-[#2A1A12] shadow-warm"
                    >
                      <Smartphone className="h-4 w-4" />
                      Pay via UPI App
                    </a>
                  )}
                </div>

                <div className="md:col-span-7 space-y-3 text-sm">
                  <div className="rounded-xl border border-[#E4D8C7] bg-[#FFFDF9] p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-wider text-[#725A4E]">
                        UPI ID (VPA)
                      </p>
                      <p className="font-mono font-semibold text-[#2A1A12] break-all">
                        {paymentInstructions.upiId}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => copyText("UPI ID", paymentInstructions.upiId || "")}
                    >
                      {copiedField === "UPI ID" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy
                    </Button>
                  </div>

                  <div className="rounded-xl border border-[#E4D8C7] bg-[#FFFDF9] p-3.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-wider text-[#725A4E]">
                        Payee Name
                      </p>
                      <p className="font-semibold text-[#2A1A12]">
                        {paymentInstructions.payeeName}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        copyText("Amount", (order.totals.grandTotalPaise / 100).toFixed(2))
                      }
                    >
                      Copy ₹{(order.totals.grandTotalPaise / 100).toFixed(2)}
                    </Button>
                  </div>

                  <p className="text-xs leading-relaxed text-[#5C4437]">
                    {paymentInstructions.instructions}
                  </p>
                  <p className="text-[11px] font-medium text-[#805B22] rounded-lg bg-[#FAF2E1] border border-[#E6D0A7] px-3 py-2">
                    Note: Scanning the QR does not automatically confirm payment. Always submit
                    your UTR reference below so our team can verify receipt.
                  </p>
                </div>
              </div>
            )}

            {paymentInstructions.bankDetails && (
              <div className="rounded-xl border border-[#E4D8C7] bg-[#FFFDF9] p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-[#725A4E]">Account Name</p>
                  <p className="font-bold text-[#2A1A12]">{paymentInstructions.bankDetails.accountName}</p>
                </div>
                <div>
                  <p className="text-[#725A4E]">Bank & Branch</p>
                  <p className="font-bold text-[#2A1A12]">
                    {paymentInstructions.bankDetails.bankName} · {paymentInstructions.bankDetails.branch}
                  </p>
                </div>
                <div>
                  <p className="text-[#725A4E]">Account Number</p>
                  <p className="font-mono font-bold text-[#2A1A12]">{paymentInstructions.bankDetails.accountNumber}</p>
                </div>
                <div>
                  <p className="text-[#725A4E]">IFSC Code</p>
                  <p className="font-mono font-bold text-[#2A1A12]">{paymentInstructions.bankDetails.ifsc}</p>
                </div>
              </div>
            )}

            {/* Submit UTR / Screenshot Proof Form */}
            {order.canSubmitProof && (
              <form
                onSubmit={handleSubmitProof}
                className="rounded-2xl border border-[#D8CBB8] bg-[#FFFDF9] p-4 sm:p-5 space-y-4"
              >
                <h3 className="font-display text-2xl font-semibold text-[#2A1A12]">
                  {order.paymentStatus === "proof_submitted"
                    ? "Update Payment Proof"
                    : "I Have Paid — Submit Proof"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="utr-input">UTR / Reference Number</Label>
                    <Input
                      id="utr-input"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                      placeholder="12-digit UPI UTR number"
                      className="font-mono uppercase"
                    />
                  </div>
                  <div>
                    <Label htmlFor="proof-file">Payment Screenshot (Optional)</Label>
                    <Input
                      id="proof-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                      className="pt-2.5 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="proof-note">Note for Verification Team (Optional)</Label>
                  <Textarea
                    id="proof-note"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="Paid from name / app used..."
                    className="min-h-[60px]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" size="md" disabled={submittingProof}>
                    <UploadCloud className="h-4 w-4" />
                    {submittingProof ? "Submitting..." : "Submit Payment Proof"}
                  </Button>
                  <a href={waSupportUrl} target="_blank" rel="noopener noreferrer">
                    <Button type="button" variant="outline" size="md">
                      <MessageCircle className="h-4 w-4 text-[#1F7A3E]" />
                      Send on WhatsApp
                    </Button>
                  </a>
                </div>
              </form>
            )}
          </Card>
        )}

        {/* Fulfillment Progress Bar */}
        {stageIdx >= 0 && (
          <Card className="p-5">
            <div className="grid grid-cols-4 gap-2">
              {stageSteps.map((st, idx) => {
                const done = idx <= stageIdx;
                return (
                  <div key={st.key} className="text-center space-y-1.5">
                    <div
                      className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold ${
                        done
                          ? "border-[#266044] bg-[#266044] text-[#FFFDF9]"
                          : "border-[#D8CBB8] bg-[#FAF6F0] text-[#8E7A6E]"
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                    </div>
                    <p
                      className={`text-[11px] font-semibold ${
                        done ? "text-[#2A1A12]" : "text-[#8E7A6E]"
                      }`}
                    >
                      {st.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Visual Timeline + Order Summary */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          <Card className="md:col-span-7 p-5 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
              Order Timeline
            </h2>
            <ol className="space-y-4 border-l-2 border-[#E4D8C7] pl-4 ml-1.5">
              {events.map((evt) => (
                <li key={evt.id} className="relative">
                  <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-[#FFFDF9] bg-[#B68B4C]" />
                  <p className="text-sm font-semibold text-[#2A1A12]">{evt.publicMessage}</p>
                  <p className="text-[11px] text-[#725A4E] mt-0.5">
                    {formatISTTimestamp(evt.createdAt)}
                  </p>
                </li>
              ))}
            </ol>

            {order.deliveryAssignment && (
              <div className="rounded-xl border border-[#E4D8C7] bg-[#FAF6F0] p-3.5 text-xs space-y-0.5">
                <p className="font-bold text-[#2A1A12]">Delivery Handover</p>
                <p className="text-[#4E3427]">
                  {order.deliveryAssignment.assigneeType === "internal"
                    ? "Sogno Delivery Team"
                    : "Partner Delivery"}
                  {order.deliveryAssignment.name ? ` · ${order.deliveryAssignment.name}` : ""}
                </p>
                {order.deliveryAssignment.externalRef && (
                  <p className="font-mono text-[#725A4E]">
                    Ref: {order.deliveryAssignment.externalRef}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-2">
              <a href={waSupportUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="secondary" size="sm">
                  <MessageCircle className="h-3.5 w-3.5 text-[#1F7A3E]" /> WhatsApp Support
                </Button>
              </a>
              {order.canCustomerCancel && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={cancelling}
                  onClick={() => void handleCustomerCancel()}
                >
                  Cancel Order
                </Button>
              )}
            </div>
          </Card>

          <Card className="md:col-span-5 p-5 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
              Items & Details
            </h2>

            <div className="rounded-xl bg-[#FAF6F0] p-3.5 text-xs space-y-1 text-[#4E3427]">
              <p className="font-bold text-[#2A1A12] flex items-center gap-1.5">
                {order.fulfillmentType === "pickup" ? (
                  <Store className="h-3.5 w-3.5 text-[#805B22]" />
                ) : (
                  <Truck className="h-3.5 w-3.5 text-[#805B22]" />
                )}
                {order.fulfillmentType === "pickup" ? "Self-Pickup" : "Home Delivery"} ·{" "}
                {order.slotSnapshot.label}
              </p>
              {order.fulfillmentType === "pickup" && order.pickupStore ? (
                <p>{order.pickupStore.address}</p>
              ) : order.addressSummary ? (
                <p>
                  {order.addressSummary.line1 ? `${order.addressSummary.line1}, ` : ""}
                  {order.addressSummary.locality}, {order.addressSummary.city} –{" "}
                  {order.addressSummary.pinCode}
                </p>
              ) : null}
            </div>

            <div className="space-y-2 text-xs">
              {order.items.map((item, idx) => (
                <div key={idx} className="flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#2A1A12]">
                      {item.quantity} × {item.name}
                    </p>
                    <p className="text-[#725A4E]">{item.variantName}</p>
                    {item.addOns.length > 0 && (
                      <p className="text-[#805B22]">
                        + {item.addOns.map((a) => a.name).join(", ")}
                      </p>
                    )}
                    {item.note && <p className="italic text-[#725A4E]">“{item.note}”</p>}
                  </div>
                  <span className="font-semibold text-[#2A1A12]">
                    {formatINR(item.lineTotalPaise)}
                  </span>
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-1.5 text-xs text-[#4E3427]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatINR(order.totals.itemsSubtotalPaise)}</span>
              </div>
              {order.totals.discountPaise > 0 && (
                <div className="flex justify-between text-[#266044]">
                  <span>Discount</span>
                  <span>−{formatINR(order.totals.discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Packaging</span>
                <span>{formatINR(order.totals.packagingFeePaise)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>{formatINR(order.totals.deliveryFeePaise)}</span>
              </div>
              {order.totals.taxPaise > 0 && (
                <div className="flex justify-between">
                  <span>GST</span>
                  <span>{formatINR(order.totals.taxPaise)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-base font-bold text-[#2A1A12]">
                <span>Total</span>
                <span>{formatINR(order.totals.grandTotalPaise)}</span>
              </div>
            </div>

            {order.giftMessage && (
              <div className="rounded-xl border border-dashed border-[#D8C5A5] bg-[#FAF2E1]/60 p-3 text-xs text-[#5C4437]">
                <strong className="text-[#805B22]">Gift Card:</strong> {order.giftMessage}
              </div>
            )}
          </Card>
        </div>
      </div>
    </StorefrontShell>
  );
}

export default function OrderDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAF6F0] text-sm text-[#725A4E]">
          Loading order...
        </div>
      }
    >
      <OrderDetailInner />
    </React.Suspense>
  );
}
