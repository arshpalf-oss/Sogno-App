"use client";

import * as React from "react";
import Link from "next/link";
import { Minus, Plus, Trash2, Tag, Truck, Store, ArrowRight, ShieldAlert } from "lucide-react";
import { Button, Card, Input, Label, Separator, Textarea } from "@/components/ui/primitives";
import { StorefrontShell, type PublicShellSettings } from "@/components/storefront/StorefrontShell";
import { VegMark } from "@/components/brand/SognoBrand";
import { useCart } from "@/components/providers/CartContext";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";

interface ValidateResponse {
  valid: boolean;
  errors: Array<{ code: string; message: string }>;
  couponApplied: { code: string; title: string; discountPaise: number } | null;
  couponError?: string;
  totals: {
    itemsSubtotalPaise: number;
    discountPaise: number;
    packagingFeePaise: number;
    deliveryFeePaise: number;
    peakSurchargePaise: number;
    taxPaise: number;
    gstRatePercent: number;
    gstPriceInclusive: boolean;
    grandTotalPaise: number;
  };
  minOrderPaise: number;
  freeDeliveryThresholdPaise: number;
  serviceability: { serviceable: boolean; reason?: string; distanceKm: number } | null;
}

const FALLBACK_SETTINGS: PublicShellSettings = {
  businessName: "Sogno",
  tagline: "Handcrafted Eggless Tiramisu Atelier",
  announcementText: "",
  storeAddress: "MDA Colony, Moradabad, UP 244001",
  supportPhone: "+91 98765 00000",
  supportWhatsApp: "+919876500000",
  supportEmail: "hello@sogno.in",
  instagramUrl: "",
  logoUrl: "",
  gstin: "",
  legalName: "Sogno Desserts Moradabad",
  fssaiNumber: "",
  businessHours: [],
};

export default function CartPage() {
  const {
    items,
    hydrated,
    fulfillmentType,
    couponCode,
    giftMessage,
    location,
    updateQuantity,
    updateNote,
    removeItem,
    setFulfillmentType,
    setCouponCode,
    setGiftMessage,
  } = useCart();
  const { toast } = useToast();

  const [settings, setSettings] = React.useState<PublicShellSettings>(FALLBACK_SETTINGS);
  const [cancelSummary, setCancelSummary] = React.useState("");
  const [couponInput, setCouponInput] = React.useState(couponCode);
  const [validation, setValidation] = React.useState<ValidateResponse | null>(null);
  const [validating, setValidating] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/storefront")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setSettings(d.settings);
          setCancelSummary(d.settings.cancellationPolicySummary ?? "");
        }
      })
      .catch(() => undefined);
  }, []);

  const revalidate = React.useCallback(async () => {
    if (!hydrated || items.length === 0) {
      setValidation(null);
      return;
    }
    setValidating(true);
    try {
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
          coordinates: location?.coordinates ?? undefined,
          pinCode: location?.pinCode || undefined,
          locality: location?.locality || undefined,
        }),
      });
      if (res.ok) {
        setValidation((await res.json()) as ValidateResponse);
      }
    } finally {
      setValidating(false);
    }
  }, [hydrated, items, fulfillmentType, couponCode, location]);

  React.useEffect(() => {
    void revalidate();
  }, [revalidate]);

  React.useEffect(() => {
    setCouponInput(couponCode);
  }, [couponCode]);

  const totals = validation?.totals;
  const remainingForFree =
    validation && validation.freeDeliveryThresholdPaise > 0 && totals
      ? Math.max(
          0,
          validation.freeDeliveryThresholdPaise -
            (totals.itemsSubtotalPaise - totals.discountPaise)
        )
      : 0;

  return (
    <StorefrontShell settings={settings}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        <div className="mb-6">
          <h1 className="font-display text-4xl font-semibold text-[#2A1A12]">Your Bag</h1>
          <p className="text-xs text-[#725A4E] mt-1 inline-flex items-center gap-1.5">
            <VegMark size={12} /> Prices, stock & coupons are verified live on our server
          </p>
        </div>

        {!hydrated ? (
          <Card className="p-10 text-center text-sm text-[#725A4E]">Loading your bag...</Card>
        ) : items.length === 0 ? (
          <Card className="p-12 text-center space-y-4">
            <h2 className="font-display text-3xl text-[#2A1A12]">Your bag is empty</h2>
            <p className="text-sm text-[#6B5346]">
              Explore our eggless Classic, Biscoff, Hazelnut, and Pistachio Tiramisu jars.
            </p>
            <Link href="/menu">
              <Button size="lg">Browse Menu</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left items column */}
            <div className="lg:col-span-7 space-y-4">
              {/* Fulfillment switcher */}
              <Card className="p-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillmentType("delivery")}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold cursor-pointer transition-colors ${
                    fulfillmentType === "delivery"
                      ? "bg-[#3D2418] text-[#FAF6F0]"
                      : "text-[#4E3427] hover:bg-[#F2EAE0]"
                  }`}
                >
                  <Truck className="h-4 w-4" /> Home Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillmentType("pickup")}
                  className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold cursor-pointer transition-colors ${
                    fulfillmentType === "pickup"
                      ? "bg-[#3D2418] text-[#FAF6F0]"
                      : "text-[#4E3427] hover:bg-[#F2EAE0]"
                  }`}
                >
                  <Store className="h-4 w-4" /> Self-Pickup
                </button>
              </Card>

              {fulfillmentType === "delivery" && remainingForFree > 0 && (
                <div className="rounded-xl border border-[#E6D0A7] bg-[#FAF2E1] px-4 py-2.5 text-xs font-medium text-[#805B22]">
                  Add <strong>{formatINR(remainingForFree)}</strong> more to unlock{" "}
                  <strong>free Moradabad delivery</strong>!
                </div>
              )}

              {validation && !validation.valid && (
                <div className="rounded-xl border border-[#ECC2BA] bg-[#FCECE9] p-4 text-xs text-[#A63D2F] space-y-1">
                  {validation.errors.map((e, i) => (
                    <p key={i} className="font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 shrink-0" /> {e.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="space-y-3">
                {items.map((item) => {
                  const addOnTotal = item.addOns.reduce((s, a) => s + a.pricePaise, 0);
                  const lineTotal = (item.unitPricePaise + addOnTotal) * item.quantity;
                  return (
                    <Card key={item.key} className="p-4 flex gap-3.5">
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-20 w-20 sm:h-24 sm:w-24 rounded-xl object-cover shrink-0 bg-[#EFE6DA]"
                      />
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-xl font-semibold text-[#2A1A12] leading-tight">
                              {item.productName}
                            </h3>
                            <p className="text-xs text-[#725A4E]">{item.variantName}</p>
                            {item.addOns.length > 0 && (
                              <p className="text-[11px] text-[#805B22] mt-0.5">
                                + {item.addOns.map((a) => a.name).join(", ")}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.key)}
                            aria-label={`Remove ${item.productName}`}
                            className="p-1.5 rounded-lg text-[#8E7A6E] hover:bg-[#FCECE9] hover:text-[#A63D2F] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <Input
                          value={item.note ?? ""}
                          onChange={(e) => updateNote(item.key, e.target.value)}
                          placeholder="Item note (optional)"
                          maxLength={250}
                          className="h-8 text-xs"
                        />

                        <div className="flex items-center justify-between pt-1">
                          <div className="inline-flex items-center gap-2 rounded-full border border-[#D8CBB8] bg-[#FAF6F0] p-0.5">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => updateQuantity(item.key, item.quantity - 1)}
                              className="h-7 w-7 flex items-center justify-center rounded-full bg-[#FFFDF9] cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => updateQuantity(item.key, item.quantity + 1)}
                              className="h-7 w-7 flex items-center justify-center rounded-full bg-[#FFFDF9] cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-bold text-[#2A1A12]">
                            {formatINR(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>

              <Card className="p-4 space-y-2">
                <Label htmlFor="gift-msg">Gift Message / Celebration Card Note (Optional)</Label>
                <Textarea
                  id="gift-msg"
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  maxLength={250}
                  placeholder="Write a warm note to include on your chilled Sogno box..."
                  className="min-h-[68px]"
                />
              </Card>
            </div>

            {/* Right summary column */}
            <div className="lg:col-span-5 space-y-4">
              <Card className="p-5 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                  Order Summary
                </h2>

                {/* Coupon */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setCouponCode(couponInput.trim().toUpperCase());
                    toast("Checking coupon...", "info");
                  }}
                  className="flex gap-2"
                >
                  <div className="relative flex-1">
                    <Tag className="h-3.5 w-3.5 text-[#805B22] absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      placeholder="Coupon code (e.g. SOGNO75)"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      className="pl-9 font-mono text-xs uppercase"
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="md">
                    Apply
                  </Button>
                </form>

                {validation?.couponError && (
                  <p className="text-xs font-medium text-[#A63D2F]">{validation.couponError}</p>
                )}
                {validation?.couponApplied && (
                  <div className="flex items-center justify-between rounded-xl bg-[#E9F3EE] px-3 py-2 text-xs text-[#266044]">
                    <span className="font-semibold">
                      {validation.couponApplied.code} applied (−
                      {formatINR(validation.couponApplied.discountPaise)})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode("");
                        setCouponInput("");
                      }}
                      className="underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <Separator />

                {validating && !totals ? (
                  <p className="text-xs text-[#725A4E]">Calculating exact total...</p>
                ) : totals ? (
                  <div className="space-y-2 text-sm text-[#4E3427]">
                    <div className="flex justify-between">
                      <span>Items subtotal</span>
                      <span className="font-medium text-[#2A1A12]">
                        {formatINR(totals.itemsSubtotalPaise)}
                      </span>
                    </div>
                    {totals.discountPaise > 0 && (
                      <div className="flex justify-between text-[#266044]">
                        <span>Discount ({validation?.couponApplied?.code})</span>
                        <span>−{formatINR(totals.discountPaise)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Insulated chilled packaging</span>
                      <span>{formatINR(totals.packagingFeePaise)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        {fulfillmentType === "pickup" ? "Self-pickup fee" : "Delivery fee"}
                      </span>
                      <span>
                        {fulfillmentType === "pickup"
                          ? "₹0"
                          : validation?.serviceability?.serviceable
                          ? totals.deliveryFeePaise === 0
                            ? "FREE"
                            : formatINR(totals.deliveryFeePaise)
                          : "Calculated at checkout"}
                      </span>
                    </div>
                    {totals.gstRatePercent > 0 && (
                      <div className="flex justify-between text-xs text-[#725A4E]">
                        <span>
                          GST ({totals.gstRatePercent}%{" "}
                          {totals.gstPriceInclusive ? "incl." : "extra"})
                        </span>
                        <span>{formatINR(totals.taxPaise)}</span>
                      </div>
                    )}
                    <Separator />
                    <div className="flex justify-between text-base font-bold text-[#2A1A12]">
                      <span>Estimated Total</span>
                      <span>{formatINR(totals.grandTotalPaise)}</span>
                    </div>
                  </div>
                ) : null}

                {cancelSummary && (
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3 text-[11px] leading-relaxed text-[#6B5346]">
                    <strong className="text-[#2A1A12]">Cancellation & Refunds:</strong>{" "}
                    {cancelSummary}
                  </div>
                )}

                <Link href="/checkout" className="block">
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={validation !== null && !validation.valid}
                  >
                    Proceed to Checkout <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </Card>
            </div>
          </div>
        )}
      </div>
    </StorefrontShell>
  );
}
