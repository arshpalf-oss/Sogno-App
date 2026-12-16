"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Truck,
  Store,
  Smartphone,
  Banknote,
  Landmark,
  Clock,
  Navigation,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
} from "lucide-react";
import { Button, Card, Input, Label, Separator, Textarea } from "@/components/ui/primitives";
import { StorefrontShell, type PublicShellSettings } from "@/components/storefront/StorefrontShell";
import { useCart } from "@/components/providers/CartContext";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";
import type { AvailableSlotOption } from "@/lib/domain/time";
import type { PaymentMethod } from "@/lib/domain/types";

interface PaymentOptionsPublic {
  upiEnabled: boolean;
  bankTransferEnabled: boolean;
  codEnabled: boolean;
  codInstructions: string;
  upiInstructions: string;
  bankInstructions: string;
  paymentDeadlineMinutes: number;
}

const FALLBACK_SETTINGS: PublicShellSettings = {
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

export default function CheckoutPage() {
  const router = useRouter();
  const {
    items,
    hydrated,
    fulfillmentType,
    couponCode,
    giftMessage,
    location,
    setFulfillmentType,
    setGiftMessage,
    setLocation,
    clearCart,
  } = useCart();
  const { toast } = useToast();

  const [settings, setSettings] = React.useState<
    PublicShellSettings & {
      cancellationPolicySummary?: string;
      refundPolicySummary?: string;
      pickupInstructions?: string;
      pickupEnabled?: boolean;
      deliveryEnabled?: boolean;
      paymentOptions?: PaymentOptionsPublic;
    }
  >(FALLBACK_SETTINGS);

  const [orderMode, setOrderMode] = React.useState<"immediate" | "scheduled">("immediate");
  const [immediateAvailable, setImmediateAvailable] = React.useState(true);
  const [openNotice, setOpenNotice] = React.useState("");
  const [slots, setSlots] = React.useState<AvailableSlotOption[]>([]);
  const [selectedSlotKey, setSelectedSlotKey] = React.useState(""); // `${slotId}|${dateKey}`

  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [line1, setLine1] = React.useState("");
  const [line2, setLine2] = React.useState("");
  const [landmark, setLandmark] = React.useState("");
  const [locality, setLocality] = React.useState(location?.locality ?? "");
  const [pinCode, setPinCode] = React.useState(location?.pinCode ?? "");
  const [instructions, setInstructions] = React.useState("");
  const [coords, setCoords] = React.useState<{ lat: number; lng: number } | null>(
    location?.coordinates ?? null
  );
  const [customerNotes, setCustomerNotes] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>("upi");
  const [waConsent, setWaConsent] = React.useState(false);
  const [marketingConsent, setMarketingConsent] = React.useState(false);
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);

  const [quote, setQuote] = React.useState<{
    valid: boolean;
    errors: Array<{ message: string }>;
    couponError?: string;
    totals: {
      itemsSubtotalPaise: number;
      discountPaise: number;
      packagingFeePaise: number;
      deliveryFeePaise: number;
      taxPaise: number;
      gstRatePercent: number;
      gstPriceInclusive: boolean;
      grandTotalPaise: number;
    };
    serviceability: { serviceable: boolean; reason?: string; distanceKm: number; minOrderPaise: number } | null;
    codEligibility: { eligible: boolean; reason?: string };
  } | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const idempotencyKeyRef = React.useRef<string>("");

  React.useEffect(() => {
    idempotencyKeyRef.current = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    fetch("/api/storefront")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings);
      })
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    fetch(`/api/slots?fulfillment=${fulfillmentType}`)
      .then((r) => r.json())
      .then((d) => {
        setSlots(d.slots ?? []);
        setImmediateAvailable(Boolean(d.immediateAvailable));
        setOpenNotice(d.openStatus?.notice ?? "");
        if (!d.immediateAvailable) {
          setOrderMode("scheduled");
        }
        const firstOpen = (d.slots ?? []).find((s: AvailableSlotOption) => s.isAvailable);
        if (firstOpen) {
          setSelectedSlotKey(`${firstOpen.slotId}|${firstOpen.dateKey}`);
        }
      })
      .catch(() => undefined);
  }, [fulfillmentType]);

  const selectedSlotId = selectedSlotKey.split("|")[0] || undefined;
  const selectedSlotDateKey = selectedSlotKey.split("|")[1] || undefined;

  const refreshQuote = React.useCallback(async () => {
    if (!hydrated || items.length === 0) return;
    const res = await fetch("/api/cart/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
          addOnIds: i.addOns.map((a) => a.id),
          note: i.note,
        })),
        fulfillmentType,
        couponCode: couponCode || undefined,
        coordinates: coords,
        pinCode: pinCode.length === 6 ? pinCode : undefined,
        locality: locality.trim() || undefined,
        phone: customerPhone || undefined,
        slotId: orderMode === "scheduled" ? selectedSlotId : undefined,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setQuote(data);
      if (data.serviceability && fulfillmentType === "delivery") {
        setLocation({
          pinCode,
          locality,
          coordinates: coords,
          serviceable: data.serviceability.serviceable,
          distanceKm: data.serviceability.distanceKm,
          feePaise: data.serviceability.finalDeliveryFeePaise ?? 0,
          minOrderPaise: data.serviceability.minOrderPaise ?? 0,
          zoneName: data.serviceability.zone?.name,
          reason: data.serviceability.reason,
          pickupSuggested: data.serviceability.pickupSuggested,
        });
      }
    }
  }, [hydrated, items, fulfillmentType, couponCode, coords, pinCode, locality, customerPhone, orderMode, selectedSlotId, setLocation]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      void refreshQuote();
    }, 250);
    return () => clearTimeout(timer);
  }, [refreshQuote]);

  // Auto-switch off COD if it becomes ineligible
  React.useEffect(() => {
    if (paymentMethod === "cod" && quote && !quote.codEligibility.eligible) {
      setPaymentMethod("upi");
    }
  }, [paymentMethod, quote]);

  function handleGps() {
    if (!navigator.geolocation) {
      toast("GPS unavailable. Enter PIN code & locality.", "error");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast("GPS coordinates captured for exact distance calculation.", "success");
      },
      () => toast("Could not access location. Please enter PIN & locality.", "error"),
      { timeout: 8000 }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (fulfillmentType === "delivery" && quote?.serviceability && !quote.serviceability.serviceable) {
      setError(quote.serviceability.reason || "Delivery is unavailable at this location.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
            addOnIds: i.addOns.map((a) => a.id),
            note: i.note,
          })),
          fulfillmentType,
          orderMode,
          slotId: orderMode === "scheduled" ? selectedSlotId : undefined,
          slotDateKey: orderMode === "scheduled" ? selectedSlotDateKey : undefined,
          customerName,
          customerPhone,
          customerEmail: customerEmail.trim() || undefined,
          whatsappTransactionalConsent: waConsent,
          marketingConsent,
          address:
            fulfillmentType === "delivery"
              ? {
                  line1,
                  line2: line2 || undefined,
                  landmark: landmark || undefined,
                  locality,
                  pinCode,
                  city: "Moradabad",
                  instructions: instructions || undefined,
                  coordinates: coords,
                }
              : null,
          giftMessage: giftMessage || undefined,
          customerNotes: customerNotes || undefined,
          couponCode: couponCode || undefined,
          paymentMethod,
          acceptedTerms,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please check all required fields.");
        toast(data.error || "Checkout error", "error");
        return;
      }

      clearCart();
      toast(`Order ${data.orderNumber} placed!`, "success");
      router.push(data.redirectUrl);
    } catch {
      setError("Network error while placing order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const payOpts = settings.paymentOptions;

  return (
    <StorefrontShell settings={settings} openNotice={openNotice}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <Link
          href="/cart"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#805B22] hover:underline mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Bag
        </Link>

        <h1 className="font-display text-4xl font-semibold text-[#2A1A12] mb-6">
          Guest Checkout
        </h1>

        {hydrated && items.length === 0 ? (
          <Card className="p-10 text-center space-y-4">
            <p className="font-display text-2xl text-[#2A1A12]">No items to checkout</p>
            <Link href="/menu">
              <Button>Explore Menu</Button>
            </Link>
          </Card>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-7 space-y-5">
              {/* 1. Fulfillment & Schedule */}
              <Card className="p-5 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                  1. Fulfillment & Timing
                </h2>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={settings.deliveryEnabled === false}
                    onClick={() => setFulfillmentType("delivery")}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold cursor-pointer ${
                      fulfillmentType === "delivery"
                        ? "border-[#3D2418] bg-[#3D2418] text-[#FAF6F0]"
                        : "border-[#D8CBB8] bg-[#FFFDF9] text-[#4E3427]"
                    }`}
                  >
                    <Truck className="h-4 w-4" /> Delivery
                  </button>
                  <button
                    type="button"
                    disabled={settings.pickupEnabled === false}
                    onClick={() => setFulfillmentType("pickup")}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold cursor-pointer ${
                      fulfillmentType === "pickup"
                        ? "border-[#3D2418] bg-[#3D2418] text-[#FAF6F0]"
                        : "border-[#D8CBB8] bg-[#FFFDF9] text-[#4E3427]"
                    }`}
                  >
                    <Store className="h-4 w-4" /> Self-Pickup
                  </button>
                </div>

                {fulfillmentType === "pickup" && (
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3.5 text-xs text-[#4E3427] space-y-1">
                    <p className="font-bold text-[#2A1A12]">Pickup Address (MDA Moradabad)</p>
                    <p>{settings.storeAddress}</p>
                    <p className="text-[#725A4E]">{settings.pickupInstructions}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!immediateAvailable}
                    onClick={() => setOrderMode("immediate")}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      orderMode === "immediate"
                        ? "border-[#3D2418] bg-[#F2EAE0] text-[#2A1A12]"
                        : "border-[#D8CBB8] text-[#5C4437]"
                    }`}
                  >
                    Immediate Order {!immediateAvailable ? "(Closed now)" : ""}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderMode("scheduled")}
                    className={`rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer ${
                      orderMode === "scheduled"
                        ? "border-[#3D2418] bg-[#F2EAE0] text-[#2A1A12]"
                        : "border-[#D8CBB8] text-[#5C4437]"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5 inline mr-1" />
                    Schedule a Slot
                  </button>
                </div>

                {orderMode === "scheduled" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                    {slots.length === 0 ? (
                      <p className="text-xs text-[#725A4E]">No upcoming slots available.</p>
                    ) : (
                      slots.map((s) => {
                        const key = `${s.slotId}|${s.dateKey}`;
                        const active = selectedSlotKey === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={!s.isAvailable}
                            onClick={() => setSelectedSlotKey(key)}
                            className={`rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                              active
                                ? "border-[#3D2418] bg-[#F2EAE0] text-[#2A1A12]"
                                : "border-[#E4D8C7] bg-[#FFFDF9] hover:border-[#CFB898]"
                            }`}
                          >
                            <p className="font-bold">{s.dateLabel}</p>
                            <p className="text-[#5C4437]">{s.label}</p>
                            <p className="text-[10px] mt-1 text-[#805B22]">
                              {s.isAvailable
                                ? `${s.remaining} slots left${!s.codAllowed ? " · Prepaid only" : ""}`
                                : s.unavailableReason}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </Card>

              {/* 2. Recipient Details */}
              <Card className="p-5 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                  2. Recipient Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <Label htmlFor="cust-name">Full Name *</Label>
                    <Input
                      id="cust-name"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Rohan Saxena"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cust-phone">Mobile Number (WhatsApp) *</Label>
                    <Input
                      id="cust-phone"
                      required
                      type="tel"
                      inputMode="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="10-digit Indian mobile"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="cust-email">Email (Optional)</Label>
                  <Input
                    id="cust-email"
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="name@example.com"
                  />
                </div>
              </Card>

              {/* 3. Delivery Address */}
              {fulfillmentType === "delivery" && (
                <Card className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                      3. Delivery Address (Moradabad)
                    </h2>
                    <Button variant="secondary" size="sm" onClick={handleGps}>
                      <Navigation className="h-3.5 w-3.5" />
                      {coords ? "GPS Pinned ✓" : "Use GPS"}
                    </Button>
                  </div>

                  <div>
                    <Label htmlFor="addr-line1">House / Flat / Building & Street *</Label>
                    <Input
                      id="addr-line1"
                      required
                      value={line1}
                      onChange={(e) => setLine1(e.target.value)}
                      placeholder="e.g. House 14, Sector B, Ram Ganga Vihar"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <Label htmlFor="addr-locality">Locality / Area *</Label>
                      <Input
                        id="addr-locality"
                        required
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        placeholder="e.g. Civil Lines"
                      />
                    </div>
                    <div>
                      <Label htmlFor="addr-pin">PIN Code *</Label>
                      <Input
                        id="addr-pin"
                        required
                        inputMode="numeric"
                        maxLength={6}
                        value={pinCode}
                        onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="244001"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <Label htmlFor="addr-landmark">Landmark (Optional)</Label>
                      <Input
                        id="addr-landmark"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="Near park / school"
                      />
                    </div>
                    <div>
                      <Label htmlFor="addr-instr">Delivery Instructions</Label>
                      <Input
                        id="addr-instr"
                        value={instructions}
                        onChange={(e) => setInstructions(e.target.value)}
                        placeholder="Call on arrival / ring bell"
                      />
                    </div>
                  </div>

                  {quote?.serviceability && !quote.serviceability.serviceable && (
                    <div className="rounded-xl border border-[#ECC2BA] bg-[#FCECE9] p-3 text-xs text-[#A63D2F] space-y-2">
                      <p className="font-semibold flex items-start gap-1.5">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        {quote.serviceability.reason}
                      </p>
                      {settings.pickupEnabled !== false && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setFulfillmentType("pickup")}
                        >
                          Switch to Self-Pickup Instead
                        </Button>
                      )}
                    </div>
                  )}
                  {quote?.serviceability?.serviceable && (
                    <p className="text-xs font-semibold text-[#266044]">
                      ✓ Delivery eligible ({quote.serviceability.distanceKm.toFixed(1)} km from
                      MDA Moradabad)
                    </p>
                  )}
                </Card>
              )}

              {/* 4. Payment Selection */}
              <Card className="p-5 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                  {fulfillmentType === "delivery" ? "4." : "3."} Payment Method
                </h2>
                <p className="text-xs text-[#725A4E]">
                  No payment gateway fee. UPI orders are verified manually by our team within{" "}
                  {payOpts?.paymentDeadlineMinutes ?? 30} minutes.
                </p>

                <div className="space-y-2.5">
                  {payOpts?.upiEnabled !== false && (
                    <label
                      className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
                        paymentMethod === "upi"
                          ? "border-[#3D2418] bg-[#F2EAE0]/65"
                          : "border-[#E4D8C7] bg-[#FFFDF9]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "upi"}
                        onChange={() => setPaymentMethod("upi")}
                        className="mt-1 accent-[#3D2418]"
                      />
                      <div className="space-y-1 flex-1">
                        <p className="text-sm font-bold text-[#2A1A12] flex items-center gap-1.5">
                          <Smartphone className="h-4 w-4 text-[#805B22]" />
                          Manual UPI Payment (QR Code & App Link)
                        </p>
                        <p className="text-xs text-[#6B5346]">
                          GPay, PhonePe, Paytm, or BHIM. Exact amount QR generated on next step;
                          submit UTR for quick verification.
                        </p>
                      </div>
                    </label>
                  )}

                  <label
                    className={`flex items-start gap-3 rounded-xl border p-4 ${
                      quote?.codEligibility?.eligible
                        ? "cursor-pointer"
                        : "opacity-55 cursor-not-allowed bg-[#F2EAE0]/60"
                    } ${
                      paymentMethod === "cod"
                        ? "border-[#3D2418] bg-[#F2EAE0]/65"
                        : "border-[#E4D8C7] bg-[#FFFDF9]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={!quote?.codEligibility?.eligible}
                      checked={paymentMethod === "cod"}
                      onChange={() => setPaymentMethod("cod")}
                      className="mt-1 accent-[#3D2418]"
                    />
                    <div className="space-y-1 flex-1">
                      <p className="text-sm font-bold text-[#2A1A12] flex items-center gap-1.5">
                        <Banknote className="h-4 w-4 text-[#805B22]" />
                        Cash on Delivery / Pickup
                      </p>
                      <p className="text-xs text-[#6B5346]">
                        {quote?.codEligibility?.eligible
                          ? payOpts?.codInstructions || "Pay exact cash on arrival."
                          : quote?.codEligibility?.reason || "Checking COD eligibility..."}
                      </p>
                    </div>
                  </label>

                  {payOpts?.bankTransferEnabled && (
                    <label
                      className={`flex items-start gap-3 rounded-xl border p-4 cursor-pointer ${
                        paymentMethod === "bank_transfer"
                          ? "border-[#3D2418] bg-[#F2EAE0]/65"
                          : "border-[#E4D8C7] bg-[#FFFDF9]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "bank_transfer"}
                        onChange={() => setPaymentMethod("bank_transfer")}
                        className="mt-1 accent-[#3D2418]"
                      />
                      <div className="space-y-1 flex-1">
                        <p className="text-sm font-bold text-[#2A1A12] flex items-center gap-1.5">
                          <Landmark className="h-4 w-4 text-[#805B22]" />
                          Manual Bank Transfer (IMPS/NEFT)
                        </p>
                        <p className="text-xs text-[#6B5346]">{payOpts.bankInstructions}</p>
                      </div>
                    </label>
                  )}
                </div>
              </Card>

              {/* Notes & Consents */}
              <Card className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="chk-gift">Gift Note (Optional)</Label>
                    <Textarea
                      id="chk-gift"
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      maxLength={250}
                      className="min-h-[68px]"
                      placeholder="Card message..."
                    />
                  </div>
                  <div>
                    <Label htmlFor="chk-notes">Order Notes (Optional)</Label>
                    <Textarea
                      id="chk-notes"
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      maxLength={300}
                      className="min-h-[68px]"
                      placeholder="Any special request?"
                    />
                  </div>
                </div>

                <Separator />

                <div className="space-y-3 text-xs text-[#4E3427]">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={waConsent}
                      onChange={(e) => setWaConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#3D2418]"
                    />
                    <span>
                      <strong>Required:</strong> I consent to receive transactional WhatsApp
                      messages (payment instructions, order confirmation, and delivery status)
                      for this order.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={marketingConsent}
                      onChange={(e) => setMarketingConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#3D2418]"
                    />
                    <span>
                      <strong>Optional:</strong> Send me seasonal Sogno flavours and festival
                      offers on WhatsApp.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-[#3D2418]"
                    />
                    <span>
                      I agree to the{" "}
                      <Link href="/policies/terms" className="underline text-[#805B22]">
                        Terms
                      </Link>{" "}
                      and{" "}
                      <Link href="/policies/cancellation" className="underline text-[#805B22]">
                        Cancellation & Refund Policy
                      </Link>
                      .
                    </span>
                  </label>
                </div>
              </Card>
            </div>

            {/* Right Summary Column */}
            <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-28">
              <Card className="p-5 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                  Review & Place Order
                </h2>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div key={item.key} className="flex justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#2A1A12] truncate">
                          {item.quantity} × {item.productName}
                        </p>
                        <p className="text-[#725A4E]">{item.variantName}</p>
                      </div>
                      <span className="font-semibold text-[#2A1A12] shrink-0">
                        {formatINR(
                          (item.unitPricePaise +
                            item.addOns.reduce((s, a) => s + a.pricePaise, 0)) *
                            item.quantity
                        )}
                      </span>
                    </div>
                  ))}
                </div>

                <Separator />

                {quote?.totals ? (
                  <div className="space-y-2 text-sm text-[#4E3427]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{formatINR(quote.totals.itemsSubtotalPaise)}</span>
                    </div>
                    {quote.totals.discountPaise > 0 && (
                      <div className="flex justify-between text-[#266044]">
                        <span>Discount ({couponCode})</span>
                        <span>−{formatINR(quote.totals.discountPaise)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Packaging</span>
                      <span>{formatINR(quote.totals.packagingFeePaise)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery</span>
                      <span>
                        {fulfillmentType === "pickup"
                          ? "₹0"
                          : quote.serviceability?.serviceable
                          ? quote.totals.deliveryFeePaise === 0
                            ? "FREE"
                            : formatINR(quote.totals.deliveryFeePaise)
                          : "—"}
                      </span>
                    </div>
                    {quote.totals.gstRatePercent > 0 && (
                      <div className="flex justify-between text-xs text-[#725A4E]">
                        <span>GST ({quote.totals.gstRatePercent}%)</span>
                        <span>{formatINR(quote.totals.taxPaise)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between text-lg font-bold text-[#2A1A12]">
                      <span>Total Payable</span>
                      <span>{formatINR(quote.totals.grandTotalPaise)}</span>
                    </div>
                  </div>
                ) : null}

                {error && (
                  <div className="rounded-xl bg-[#FCECE9] border border-[#ECC2BA] p-3 text-xs font-semibold text-[#A63D2F]">
                    {error}
                  </div>
                )}

                <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                  <ShieldCheck className="h-4 w-4" />
                  {submitting
                    ? "Placing Order..."
                    : paymentMethod === "cod"
                    ? "Place COD Order"
                    : "Place Order & Get Payment QR"}
                </Button>

                <p className="text-[11px] text-[#725A4E] text-center leading-relaxed">
                  Totals and stock are validated atomically on our server. No card details are
                  collected on Sogno.
                </p>
              </Card>
            </div>
          </form>
        )}
      </div>
    </StorefrontShell>
  );
}
