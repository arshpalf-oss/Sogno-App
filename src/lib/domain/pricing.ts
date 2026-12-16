import { calculatePercentagePaise, calculateTaxPaise } from "./money";
import type {
  CartItemInput,
  CategoryDoc,
  CouponDoc,
  OrderItemSnapshot,
  OrderTotalsSnapshot,
  ProductDoc,
  ProductVariantDoc,
  StoreSettingsDoc,
} from "./types";

export interface PricingValidationError {
  code: string;
  message: string;
  productId?: string;
}

export interface PricedCartResult {
  valid: boolean;
  errors: PricingValidationError[];
  items: OrderItemSnapshot[];
  couponApplied: {
    couponId: string;
    code: string;
    title: string;
    discountPaise: number;
  } | null;
  couponError?: string;
  totals: OrderTotalsSnapshot;
  maxPrepTimeMinutes: number;
  allItemsCodAllowed: boolean;
}

export function isProductOrderable(product: ProductDoc, category?: CategoryDoc): {
  ok: boolean;
  reason?: string;
} {
  if (!category || category.status !== "active") {
    return { ok: false, reason: `${product.name}'s category is currently unavailable.` };
  }
  if (product.status === "available" || product.status === "pre_order") {
    return { ok: true };
  }
  if (product.status === "out_of_stock") {
    return { ok: false, reason: `${product.name} is currently out of stock.` };
  }
  if (product.status === "available_later") {
    return { ok: false, reason: `${product.name} is scheduled to be available later.` };
  }
  return { ok: false, reason: `${product.name} is currently unavailable.` };
}

export function priceCartItems(params: {
  cartItems: CartItemInput[];
  products: ProductDoc[];
  variants: ProductVariantDoc[];
  categories: CategoryDoc[];
  settings: StoreSettingsDoc;
  coupon?: CouponDoc | null;
  couponCodeInput?: string;
  couponCustomerRedemptions?: number;
  zoneCode?: string;
  deliveryFeePaise: number;
  peakSurchargePaise: number;
  now?: Date;
}): PricedCartResult {
  const now = params.now ?? new Date();
  const errors: PricingValidationError[] = [];
  const items: OrderItemSnapshot[] = [];

  if (params.cartItems.length === 0) {
    errors.push({ code: "EMPTY_CART", message: "Your cart is empty." });
  }

  let itemsSubtotalPaise = 0;
  let maxPrepTimeMinutes = params.settings.defaultPrepTimeMinutes;
  let allItemsCodAllowed = true;

  for (const line of params.cartItems) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
      errors.push({
        code: "INVALID_QTY",
        message: "Item quantity must be between 1 and 50.",
        productId: line.productId,
      });
      continue;
    }

    const product = params.products.find((p) => p._id === line.productId);
    if (!product) {
      errors.push({
        code: "PRODUCT_NOT_FOUND",
        message: "One of the desserts in your cart is no longer available.",
        productId: line.productId,
      });
      continue;
    }

    const category = params.categories.find((c) => c._id === product.categoryId);
    const orderable = isProductOrderable(product, category);
    if (!orderable.ok) {
      errors.push({
        code: "PRODUCT_UNAVAILABLE",
        message: orderable.reason ?? `${product.name} is unavailable.`,
        productId: product._id,
      });
      continue;
    }

    const variant = params.variants.find(
      (v) => v._id === line.variantId && v.productId === product._id
    );
    if (!variant || !variant.isAvailable) {
      errors.push({
        code: "VARIANT_UNAVAILABLE",
        message: `Selected size for ${product.name} is currently unavailable.`,
        productId: product._id,
      });
      continue;
    }

    const resolvedAddOns: { id: string; name: string; pricePaise: number }[] = [];
    let addOnUnitTotalPaise = 0;
    for (const addOnId of line.addOnIds ?? []) {
      const addOn = product.addOns.find((a) => a.id === addOnId && a.isAvailable);
      if (!addOn) {
        errors.push({
          code: "ADDON_UNAVAILABLE",
          message: `An add-on selected for ${product.name} is no longer available.`,
          productId: product._id,
        });
        continue;
      }
      resolvedAddOns.push({
        id: addOn.id,
        name: addOn.name,
        pricePaise: addOn.pricePaise,
      });
      addOnUnitTotalPaise += addOn.pricePaise;
    }

    const unitPricePaise = variant.pricePaise;
    const lineTotalPaise = (unitPricePaise + addOnUnitTotalPaise) * line.quantity;
    itemsSubtotalPaise += lineTotalPaise;
    maxPrepTimeMinutes = Math.max(maxPrepTimeMinutes, product.prepTimeMinutes);

    if (
      !product.codAllowed ||
      params.settings.paymentSettings.codExcludedProductIds.includes(product._id) ||
      params.settings.paymentSettings.codExcludedCategoryIds.includes(product.categoryId)
    ) {
      allItemsCodAllowed = false;
    }

    items.push({
      productId: product._id,
      variantId: variant._id,
      sku: variant.sku,
      name: product.name,
      variantName: variant.name,
      servingSize: variant.servingSize,
      imageUrl: product.images[0] ?? "/images/products/classic-tiramisu.jpg",
      isEggless: product.isEggless,
      isPureVeg: product.isPureVeg,
      unitPricePaise,
      addOns: resolvedAddOns,
      addOnUnitTotalPaise,
      quantity: line.quantity,
      lineTotalPaise,
      prepTimeMinutes: product.prepTimeMinutes,
      note: line.note?.trim() || undefined,
      stockScope: variant.stockScope,
    });
  }

  // Coupon evaluation
  let couponApplied: PricedCartResult["couponApplied"] = null;
  let couponError: string | undefined;
  let discountPaise = 0;

  if (params.couponCodeInput && params.couponCodeInput.trim()) {
    const cleanCode = params.couponCodeInput.trim().toUpperCase();
    const coupon = params.coupon;

    if (!coupon || coupon.code.toUpperCase() !== cleanCode || !coupon.isActive) {
      couponError = `Coupon "${cleanCode}" is invalid or inactive.`;
    } else if (now.getTime() < new Date(coupon.validFrom).getTime()) {
      couponError = `Coupon "${coupon.code}" is not active yet.`;
    } else if (now.getTime() > new Date(coupon.validUntil).getTime()) {
      couponError = `Coupon "${coupon.code}" has expired.`;
    } else if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      couponError = `Coupon "${coupon.code}" has reached its usage limit.`;
    } else if (
      coupon.perCustomerLimit > 0 &&
      (params.couponCustomerRedemptions ?? 0) >= coupon.perCustomerLimit
    ) {
      couponError = `You have already used coupon "${coupon.code}".`;
    } else if (itemsSubtotalPaise < coupon.minCartPaise) {
      couponError = `Minimum order of ₹${Math.round(coupon.minCartPaise / 100)} required for "${coupon.code}".`;
    } else if (
      coupon.validZoneCodes.length > 0 &&
      (!params.zoneCode || !coupon.validZoneCodes.includes(params.zoneCode))
    ) {
      couponError = `Coupon "${coupon.code}" is not valid for this delivery zone.`;
    } else {
      // Compute eligible subtotal for coupon product/category scopes
      const eligibleItems = items.filter((item) => {
        if (coupon.excludedProductIds.includes(item.productId)) return false;
        const product = params.products.find((p) => p._id === item.productId);
        if (
          coupon.validProductIds.length > 0 &&
          !coupon.validProductIds.includes(item.productId)
        ) {
          return false;
        }
        if (
          coupon.validCategoryIds.length > 0 &&
          (!product || !coupon.validCategoryIds.includes(product.categoryId))
        ) {
          return false;
        }
        return true;
      });

      const eligibleSubtotal = eligibleItems.reduce((sum, i) => sum + i.lineTotalPaise, 0);
      if (eligibleSubtotal <= 0) {
        couponError = `Coupon "${coupon.code}" does not apply to the items in your cart.`;
      } else {
        if (coupon.discountType === "fixed") {
          discountPaise = Math.min(eligibleSubtotal, coupon.discountValue);
        } else {
          const pctDiscount = calculatePercentagePaise(
            eligibleSubtotal,
            coupon.discountValue
          );
          discountPaise =
            coupon.maxDiscountPaise !== null
              ? Math.min(pctDiscount, coupon.maxDiscountPaise, eligibleSubtotal)
              : Math.min(pctDiscount, eligibleSubtotal);
        }
        couponApplied = {
          couponId: coupon._id,
          code: coupon.code,
          title: coupon.title,
          discountPaise,
        };
      }
    }
  }

  const packagingFeePaise = items.length > 0 ? Math.max(0, params.settings.packagingFeePaise) : 0;
  const deliveryFeePaise = Math.max(0, params.deliveryFeePaise);
  const peakSurchargePaise = Math.max(0, params.peakSurchargePaise);

  const taxablePaise = Math.max(
    0,
    itemsSubtotalPaise - discountPaise + packagingFeePaise + deliveryFeePaise
  );

  const taxPaise = params.settings.gstEnabled
    ? calculateTaxPaise(
        taxablePaise,
        params.settings.gstRatePercent,
        params.settings.gstPriceInclusive
      )
    : 0;

  const grandTotalPaise = params.settings.gstEnabled && !params.settings.gstPriceInclusive
    ? taxablePaise + taxPaise
    : taxablePaise;

  const totals: OrderTotalsSnapshot = {
    itemsSubtotalPaise,
    discountPaise,
    couponCode: couponApplied?.code,
    packagingFeePaise,
    deliveryFeePaise,
    peakSurchargePaise,
    taxPaise,
    gstRatePercent: params.settings.gstEnabled ? params.settings.gstRatePercent : 0,
    gstPriceInclusive: params.settings.gstPriceInclusive,
    grandTotalPaise,
    refundedTotalPaise: 0,
  };

  return {
    valid: errors.length === 0,
    errors,
    items,
    couponApplied,
    couponError,
    totals,
    maxPrepTimeMinutes,
    allItemsCodAllowed,
  };
}
