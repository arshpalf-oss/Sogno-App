import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { evaluateCodEligibility } from "@/lib/domain/cod";
import { evaluateDeliveryServiceability } from "@/lib/domain/delivery";
import { normalizeIndianPhone } from "@/lib/domain/phone";
import { priceCartItems } from "@/lib/domain/pricing";
import { cartValidateSchema } from "@/lib/validation/schemas";

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = cartValidateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid cart payload." },
        { status: 400 }
      );
    }

    const repo = await getRepository();
    const [settings, deliveryConfig, zones, slots, categories, products, variants] =
      await Promise.all([
        repo.getStoreSettings(),
        repo.getDeliveryConfig(),
        repo.listDeliveryZones(),
        repo.listDeliverySlots(),
        repo.listCategories(),
        repo.listProducts(),
        repo.listVariants(),
      ]);

    const normalizedPhone = parsed.data.phone
      ? normalizeIndianPhone(parsed.data.phone) ?? undefined
      : undefined;

    const coupon = parsed.data.couponCode
      ? await repo.findCouponByCode(parsed.data.couponCode)
      : null;

    const redemptions =
      coupon && normalizedPhone
        ? await repo.countCustomerCouponRedemptions(coupon._id, normalizedPhone)
        : 0;

    const pre = priceCartItems({
      cartItems: parsed.data.items,
      products,
      variants,
      categories,
      settings,
      coupon,
      couponCodeInput: parsed.data.couponCode,
      couponCustomerRedemptions: redemptions,
      deliveryFeePaise: 0,
      peakSurchargePaise: 0,
    });

    let serviceability = null;
    let deliveryFeePaise = 0;
    let peakSurchargePaise = 0;
    let zoneCode: string | undefined;
    let zoneCodAllowed = true;

    if (
      parsed.data.fulfillmentType === "delivery" &&
      (parsed.data.coordinates || parsed.data.pinCode || parsed.data.locality)
    ) {
      serviceability = evaluateDeliveryServiceability({
        config: deliveryConfig,
        zones,
        coordinates: parsed.data.coordinates,
        pinCode: parsed.data.pinCode,
        locality: parsed.data.locality,
        orderSubtotalAfterDiscountPaise:
          pre.totals.itemsSubtotalPaise - pre.totals.discountPaise,
        prepTimeMinutes: pre.maxPrepTimeMinutes,
        pickupEnabled: settings.pickupEnabled,
        deliveryEnabled: settings.deliveryEnabled,
      });
      if (serviceability.serviceable) {
        deliveryFeePaise = serviceability.finalDeliveryFeePaise;
        peakSurchargePaise = serviceability.peakSurchargePaise;
        zoneCode = serviceability.zone?.code;
        zoneCodAllowed = serviceability.codAllowedByZone;
      }
    }

    const priced = priceCartItems({
      cartItems: parsed.data.items,
      products,
      variants,
      categories,
      settings,
      coupon,
      couponCodeInput: parsed.data.couponCode,
      couponCustomerRedemptions: redemptions,
      zoneCode,
      deliveryFeePaise,
      peakSurchargePaise,
    });

    const selectedSlot = parsed.data.slotId
      ? slots.find((s) => s._id === parsed.data.slotId)
      : undefined;

    const codEligibility = evaluateCodEligibility({
      settings,
      fulfillmentType: parsed.data.fulfillmentType,
      grandTotalPaise: priced.totals.grandTotalPaise,
      normalizedPhone,
      zoneCode,
      zoneCodAllowed,
      slotCodAllowed: selectedSlot ? selectedSlot.codAllowed : true,
      slotId: selectedSlot?._id,
      allItemsCodAllowed: priced.allItemsCodAllowed,
    });

    return NextResponse.json({
      ...priced,
      serviceability,
      codEligibility,
      minOrderPaise: serviceability?.minOrderPaise ?? deliveryConfig.minOrderPaise,
      freeDeliveryThresholdPaise: deliveryConfig.freeDeliveryThresholdPaise,
    });
  } catch {
    return NextResponse.json({ error: "Unable to validate cart." }, { status: 500 });
  }
}
