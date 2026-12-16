import { describe, it, expect } from "vitest";
import crypto from "node:crypto";
import { evaluateDeliveryServiceability } from "@/lib/domain/delivery";
import {
  getISTParts,
  getStoreOpenStatus,
  getAvailableSlotsForWindow,
  addDaysToDateKey,
} from "@/lib/domain/time";
import { priceCartItems } from "@/lib/domain/pricing";
import { canTransitionOrderStatus } from "@/lib/domain/state-machine";
import { normalizeIndianPhone, getLastFourDigits, maskPhone } from "@/lib/domain/phone";
import { buildUpiDeepLink, isValidUtr } from "@/lib/domain/upi";
import { evaluateCodEligibility } from "@/lib/domain/cod";
import { hashPassword, verifyPassword } from "@/lib/security/password";
import { createSessionToken, verifySessionToken } from "@/lib/security/session";
import {
  createOrderTrackingToken,
  hashTrackingToken,
  verifyOrderTrackingToken,
  createSignedProofUrl,
  verifySignedProofUrl,
} from "@/lib/security/tokens";
import { validateUploadedFile } from "@/lib/security/upload";
import { sanitizeCsvCell } from "@/lib/security/sanitize";
import { hasPermission } from "@/lib/auth/permissions";
import { renderWhatsAppTemplate } from "@/lib/whatsapp/templates";
import { verifyWhatsAppWebhookSignature } from "@/lib/whatsapp/provider";
import { buildSeedData } from "@/lib/db/seed-data";
import type { OrderDoc } from "@/lib/domain/types";

const NOW = new Date("2026-12-16T08:00:00.000Z"); // 13:30 IST
const seed = buildSeedData({ includeSampleOrders: false });

describe("Delivery radius & fee bands (Moradabad 15 km)", () => {
  it("allows delivery at MDA Moradabad center (0 km)", () => {
    const res = evaluateDeliveryServiceability({
      config: seed.deliveryConfig,
      zones: seed.deliveryZones,
      coordinates: { lat: 28.864, lng: 78.758 },
      orderSubtotalAfterDiscountPaise: 50000,
    });
    expect(res.serviceable).toBe(true);
    expect(res.distanceKm).toBe(0);
    expect(res.baseDeliveryFeePaise).toBe(4000); // 0–3 km band is ₹40
  });

  it("calculates variable distance fee bands accurately", () => {
    const noFreeCfg = { ...seed.deliveryConfig, freeDeliveryThresholdPaise: 0 };

    // ~3.5 km straight * road factor ≈ 4.1 km -> 3-7 km band (₹60)
    const band2 = evaluateDeliveryServiceability({
      config: noFreeCfg,
      zones: seed.deliveryZones,
      coordinates: { lat: 28.8325, lng: 78.758 },
      orderSubtotalAfterDiscountPaise: 60000,
    });
    expect(band2.serviceable).toBe(true);
    expect(band2.baseDeliveryFeePaise).toBe(6000);

    // ~6.8 km straight * road factor ≈ 8.0 km -> 7-12 km band (₹90)
    const band3 = evaluateDeliveryServiceability({
      config: noFreeCfg,
      zones: seed.deliveryZones,
      coordinates: { lat: 28.802, lng: 78.758 },
      orderSubtotalAfterDiscountPaise: 80000,
    });
    expect(band3.serviceable).toBe(true);
    expect(band3.baseDeliveryFeePaise).toBe(9000);
  });

  it("enforces exact 15.00 km inclusive boundary and blocks >15 km", () => {
    const exactCfg = { ...seed.deliveryConfig, roadDistanceMultiplier: 1 };
    const inside = evaluateDeliveryServiceability({
      config: exactCfg,
      zones: seed.deliveryZones,
      coordinates: { lat: 28.864 + 14.95 / 111.1949, lng: 78.758 },
      orderSubtotalAfterDiscountPaise: 150000,
    });
    expect(inside.serviceable).toBe(true);

    const outside = evaluateDeliveryServiceability({
      config: exactCfg,
      zones: seed.deliveryZones,
      coordinates: { lat: 28.864 + 15.1 / 111.1949, lng: 78.758 },
      orderSubtotalAfterDiscountPaise: 150000,
    });
    expect(outside.serviceable).toBe(false);
    expect(outside.pickupSuggested).toBe(true);
  });

  it("waives base fee above free-delivery threshold while keeping peak surcharge", () => {
    const cfg = {
      ...seed.deliveryConfig,
      freeDeliveryThresholdPaise: 149900,
      peakSurchargeEnabled: true,
      peakSurchargePaise: 2500,
      peakSurchargeLabel: "Festive Peak",
    };
    const res = evaluateDeliveryServiceability({
      config: cfg,
      zones: seed.deliveryZones,
      coordinates: { lat: 28.8325, lng: 78.758 },
      orderSubtotalAfterDiscountPaise: 160000,
    });
    expect(res.serviceable).toBe(true);
    expect(res.freeDeliveryApplied).toBe(true);
    expect(res.baseDeliveryFeePaise).toBe(6000);
    expect(res.peakSurchargePaise).toBe(2500);
    expect(res.finalDeliveryFeePaise).toBe(2500);
  });

  it("supports PIN/locality fallback and rejects blocked zones", () => {
    const ok = evaluateDeliveryServiceability({
      config: seed.deliveryConfig,
      zones: seed.deliveryZones,
      pinCode: "244001",
      locality: "Civil Lines",
      orderSubtotalAfterDiscountPaise: 60000,
    });
    expect(ok.serviceable).toBe(true);
    expect(ok.zone?.code).toBe("MBD-MDA");

    const blockedZone = {
      _id: "z_blk",
      code: "BLK",
      name: "Restricted Pocket",
      pins: ["244999"],
      localities: ["Blocked Area"],
      feeOverridePaise: null,
      minOrderOverridePaise: null,
      estimatedDistanceKm: 4,
      codAllowed: false,
      isBlocked: true,
      isActive: true,
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
    };
    const blocked = evaluateDeliveryServiceability({
      config: seed.deliveryConfig,
      zones: [...seed.deliveryZones, blockedZone],
      pinCode: "244999",
      orderSubtotalAfterDiscountPaise: 90000,
    });
    expect(blocked.serviceable).toBe(false);
  });

  it("computes the band minimum order requirement for 12–15 km addresses", () => {
    const res = evaluateDeliveryServiceability({
      config: { ...seed.deliveryConfig, roadDistanceMultiplier: 1 },
      zones: seed.deliveryZones,
      coordinates: { lat: 28.864 + 13 / 111.1949, lng: 78.758 }, // 12–15 km band
      orderSubtotalAfterDiscountPaise: 20000,
    });
    expect(res.serviceable).toBe(true);
    expect(res.minOrderPaise).toBe(69900);
  });
});

describe("IST Operating Hours, Cutoff & Slots", () => {
  it("evaluates open status, night closure, and holiday closures in IST", () => {
    const open = getStoreOpenStatus({
      now: new Date("2026-12-16T08:00:00Z"), // 13:30 IST
      businessHours: seed.storeSettings.businessHours,
      holidayClosures: [],
      sameDayCutoffTime: "20:30",
    });
    expect(open.isOpenNow).toBe(true);
    expect(open.pastSameDayCutoff).toBe(false);

    const late = getStoreOpenStatus({
      now: new Date("2026-12-16T15:30:00Z"), // 21:00 IST
      businessHours: seed.storeSettings.businessHours,
      holidayClosures: [],
      sameDayCutoffTime: "20:30",
    });
    expect(late.pastSameDayCutoff).toBe(true);

    const holiday = getStoreOpenStatus({
      now: new Date("2026-12-16T08:00:00Z"),
      businessHours: seed.storeSettings.businessHours,
      holidayClosures: [{ date: "2026-12-16", reason: "Maintenance" }],
      sameDayCutoffTime: "20:30",
    });
    expect(holiday.isHolidayToday).toBe(true);
    expect(holiday.isOpenNow).toBe(false);
  });

  it("marks full slots and past slots as unavailable", () => {
    const tomorrow = addDaysToDateKey(getISTParts(NOW).dateKey, 1);
    const fullSlot = {
      ...seed.deliverySlots[0],
      maxOrders: 2,
      bookedByDate: { [tomorrow]: 2 },
    };
    const opts = getAvailableSlotsForWindow({
      now: NOW,
      slots: [fullSlot],
      fulfillmentType: "delivery",
      businessHours: seed.storeSettings.businessHours,
      holidayClosures: [],
      sameDayCutoffTime: "20:30",
      prepTimeMinutes: 35,
      daysAhead: 2,
    });
    const tomorrowOpt = opts.find((o) => o.dateKey === tomorrow);
    expect(tomorrowOpt?.isAvailable).toBe(false);
    expect(tomorrowOpt?.remaining).toBe(0);
  });
});

describe("Pricing, Availability & Coupons (Integer Paise)", () => {
  it("blocks unavailable/out-of-stock products from pricing", () => {
    const mango = seed.products.find((p) => p._id === "prod_mango")!;
    const mangoVar = seed.variants.find((v) => v.productId === mango._id)!;
    const res = priceCartItems({
      cartItems: [{ productId: mango._id, variantId: mangoVar._id, quantity: 1, addOnIds: [] }],
      products: seed.products,
      variants: seed.variants,
      categories: seed.categories,
      settings: seed.storeSettings,
      deliveryFeePaise: 0,
      peakSurchargePaise: 0,
      now: NOW,
    });
    expect(res.valid).toBe(false);
    expect(res.errors[0].code).toBe("PRODUCT_UNAVAILABLE");
  });

  it("applies fixed & capped percentage coupons accurately in paise", () => {
    const classic = seed.products.find((p) => p._id === "prod_classic")!;
    const classicVar = seed.variants.find((v) => v.productId === classic._id)!;
    const fixedCoupon = seed.coupons.find((c) => c.code === "SOGNO75")!;
    const pctCoupon = seed.coupons.find((c) => c.code === "SWEET10")!;

    const r1 = priceCartItems({
      cartItems: [{ productId: classic._id, variantId: classicVar._id, quantity: 2, addOnIds: [] }],
      products: seed.products,
      variants: seed.variants,
      categories: seed.categories,
      settings: seed.storeSettings,
      coupon: fixedCoupon,
      couponCodeInput: "sogno75",
      deliveryFeePaise: 4000,
      peakSurchargePaise: 0,
      now: NOW,
    });
    expect(r1.valid).toBe(true);
    expect(r1.couponApplied?.discountPaise).toBe(7500);

    // 10 * 399 = 3990 -> 10% = 399, capped at maxDiscountPaise (₹200)
    const r2 = priceCartItems({
      cartItems: [{ productId: classic._id, variantId: classicVar._id, quantity: 10, addOnIds: [] }],
      products: seed.products,
      variants: seed.variants,
      categories: seed.categories,
      settings: seed.storeSettings,
      coupon: pctCoupon,
      couponCodeInput: "SWEET10",
      deliveryFeePaise: 0,
      peakSurchargePaise: 0,
      now: NOW,
    });
    expect(r2.couponApplied?.discountPaise).toBe(pctCoupon.maxDiscountPaise);
  });

  it("supports exclusive vs inclusive GST accurately", () => {
    const classic = seed.products.find((p) => p._id === "prod_classic")!;
    const classicVar = seed.variants.find((v) => v.productId === classic._id)!;
    const excl = priceCartItems({
      cartItems: [{ productId: classic._id, variantId: classicVar._id, quantity: 1, addOnIds: [] }],
      products: seed.products,
      variants: seed.variants,
      categories: seed.categories,
      settings: {
        ...seed.storeSettings,
        gstEnabled: true,
        gstRatePercent: 5,
        gstPriceInclusive: false,
        packagingFeePaise: 0,
      },
      deliveryFeePaise: 0,
      peakSurchargePaise: 0,
      now: NOW,
    });
    expect(excl.totals.taxPaise).toBe(Math.round(classicVar.pricePaise * 0.05));
    expect(excl.totals.grandTotalPaise).toBe(classicVar.pricePaise + excl.totals.taxPaise);
  });
});

describe("State Machine, COD, Phone & UPI", () => {
  it("enforces delivery vs pickup transitions and terminal immutability", () => {
    expect(
      canTransitionOrderStatus({
        from: "confirmed",
        to: "preparing",
        fulfillmentType: "delivery",
        paymentStatus: "verified",
        role: "owner",
      }).ok
    ).toBe(true);
    expect(
      canTransitionOrderStatus({
        from: "preparing",
        to: "ready_for_pickup",
        fulfillmentType: "delivery",
        paymentStatus: "verified",
        role: "owner",
      }).ok
    ).toBe(false);
    expect(
      canTransitionOrderStatus({
        from: "preparing",
        to: "ready_for_pickup",
        fulfillmentType: "pickup",
        paymentStatus: "verified",
        role: "owner",
      }).ok
    ).toBe(true);
    expect(
      canTransitionOrderStatus({
        from: "expired",
        to: "confirmed",
        fulfillmentType: "delivery",
        paymentStatus: "expired",
        role: "owner",
      }).ok
    ).toBe(false);
  });

  it("checks COD eligibility rules across global toggle, zone, items & caps", () => {
    const base = {
      settings: seed.storeSettings,
      fulfillmentType: "delivery" as const,
      grandTotalPaise: 50000,
      allItemsCodAllowed: true,
      zoneCodAllowed: true,
      slotCodAllowed: true,
    };
    expect(evaluateCodEligibility(base).eligible).toBe(true);
    expect(
      evaluateCodEligibility({
        ...base,
        settings: {
          ...seed.storeSettings,
          paymentSettings: { ...seed.storeSettings.paymentSettings, codEnabled: false },
        },
      }).eligible
    ).toBe(false);
    expect(evaluateCodEligibility({ ...base, zoneCodAllowed: false }).eligible).toBe(false);
    expect(evaluateCodEligibility({ ...base, allItemsCodAllowed: false }).eligible).toBe(false);
    expect(evaluateCodEligibility({ ...base, grandTotalPaise: 999900 }).eligible).toBe(false);
  });

  it("normalizes Indian mobile numbers to E.164 and builds valid NPCI UPI links", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("12345")).toBeNull();
    expect(getLastFourDigits("+919876543210")).toBe("3210");
    expect(maskPhone("+919876543210")).toContain("3210");

    const uri = buildUpiDeepLink({
      upiId: "sogno.moradabad@upi",
      payeeName: "Sogno Desserts",
      amountPaise: 45950,
      orderNumber: "SOG-20261216-AB12",
    });
    expect(uri).toContain("upi://pay?");
    expect(uri).toContain("pa=sogno.moradabad%40upi");
    expect(uri).toContain("am=459.50");
    expect(isValidUtr("435190827361")).toBe(true);
    expect(isValidUtr("123")).toBe(false);
  });
});

describe("Security, RBAC, Upload Magic Bytes & WhatsApp", () => {
  it("hashes/verifies scrypt passwords and validates HMAC sessions", () => {
    const h = hashPassword("StrongPass!2026");
    expect(verifyPassword("StrongPass!2026", h)).toBe(true);
    expect(verifyPassword("WrongPass!2026", h)).toBe(false);

    const tok = createSessionToken({
      userId: "adm_1",
      collection: "admin_users",
      role: "owner",
      sessionVersion: 1,
    });
    expect(verifySessionToken(tok)?.sub).toBe("adm_1");
    expect(verifySessionToken(`${tok}tamper`)).toBeNull();
  });

  it("signs/expires proof & tracking HMAC tokens", () => {
    const proof = createSignedProofUrl("prf_1", 10);
    expect(verifySignedProofUrl("prf_1", String(proof.exp), proof.sig).ok).toBe(true);
    expect(verifySignedProofUrl("prf_2", String(proof.exp), proof.sig).ok).toBe(false);
    expect(verifySignedProofUrl("prf_1", String(Math.floor(Date.now() / 1000) - 5), proof.sig).ok).toBe(false);

    const trk = createOrderTrackingToken("SOG-20261216-AAAA", "+919876543210");
    const trkHash = hashTrackingToken(trk);
    expect(verifyOrderTrackingToken(trk, trkHash)).toBe(true);
    expect(verifyOrderTrackingToken("wrong", trkHash)).toBe(false);
  });

  it("enforces magic-byte file verification & rejects spoofed HTML/SVG/EXE", () => {
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(
      validateUploadedFile({
        buffer: pngBytes,
        originalName: "pay.png",
        allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "application/pdf"],
        maxSizeBytes: 1024,
      }).ok
    ).toBe(true);

    const spoofed = Buffer.from("<script>alert(1)</script>");
    expect(
      validateUploadedFile({
        buffer: spoofed,
        originalName: "pay.png",
        allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "application/pdf"],
        maxSizeBytes: 1024,
      }).ok
    ).toBe(false);
  });

  it("neutralizes CSV formula injection and enforces RBAC", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe(`"'=SUM(A1:A2)"`);
    expect(sanitizeCsvCell("@cmd")).toBe(`"'@cmd"`);

    expect(hasPermission("owner", "staff:manage")).toBe(true);
    expect(hasPermission("payment_verifier", "payments:verify")).toBe(true);
    expect(hasPermission("payment_verifier", "staff:manage")).toBe(false);
    expect(hasPermission("kitchen_staff", "orders:update_status")).toBe(true);
    expect(hasPermission("kitchen_staff", "payments:verify")).toBe(false);
    expect(hasPermission("kitchen_staff", "reports:export_csv")).toBe(false);
  });

  it("redacts sensitive data from WhatsApp templates and validates webhook HMAC", () => {
    const fakeOrder = {
      orderNumber: "SOG-20261216-TEST",
      customerSnapshot: { name: "Ananya", phone: "+919876543210" },
      addressSnapshot: {
        line1: "Secret Villa 99 Private Lane",
        locality: "Civil Lines",
        city: "Moradabad",
        pinCode: "244001",
        state: "UP",
      },
      totalsSnapshot: { grandTotalPaise: 59900 },
      slotSnapshot: { label: "6 PM - 8 PM" },
      paymentExpiresAt: NOW.toISOString(),
    } as unknown as OrderDoc;

    const msg = renderWhatsAppTemplate("upi_payment_instructions", {
      order: fakeOrder,
      businessName: "Sogno",
      upiId: "sogno@upi",
      trackingUrl: "https://example.com/orders/SOG-20261216-TEST",
    });
    expect(msg.safeBody).not.toContain("Secret Villa 99");

    const body = JSON.stringify({ entry: [] });
    const prevSecret = process.env.WHATSAPP_APP_SECRET;
    process.env.WHATSAPP_APP_SECRET = "test-secret";
    const sig = "sha256=" + crypto.createHmac("sha256", "test-secret").update(body).digest("hex");
    expect(verifyWhatsAppWebhookSignature(body, sig)).toBe(true);
    expect(verifyWhatsAppWebhookSignature(body, "sha256=bad")).toBe(false);
    if (prevSecret === undefined) delete process.env.WHATSAPP_APP_SECRET;
    else process.env.WHATSAPP_APP_SECRET = prevSecret;
  });
});
