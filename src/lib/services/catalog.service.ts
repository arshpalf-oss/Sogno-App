import { getRepository } from "../db/repository";
import { getISTParts, getStoreOpenStatus } from "../domain/time";
import type {
  CategoryDoc,
  CouponDoc,
  InventoryDoc,
  ProductDoc,
  ProductVariantDoc,
  StoreSettingsDoc,
} from "../domain/types";

export interface EnrichedVariant extends ProductVariantDoc {
  availableStock: number | null; // null = unlimited
  lowStock: boolean;
}

export interface EnrichedProduct extends ProductDoc {
  categoryName: string;
  categorySlug: string;
  variants: EnrichedVariant[];
  startingPricePaise: number;
  orderable: boolean;
  unavailableLabel?: string;
}

export function sanitizePublicSettings(settings: StoreSettingsDoc) {
  return {
    businessName: settings.businessName,
    tagline: settings.tagline,
    heroHeadline: settings.heroHeadline,
    heroSubheadline: settings.heroSubheadline,
    announcementText: settings.announcementText,
    city: settings.city,
    state: settings.state,
    storeAddress: settings.storeAddress,
    storeLandmark: settings.storeLandmark,
    storeCoordinates: settings.storeCoordinates,
    supportPhone: settings.supportPhone,
    supportWhatsApp: settings.supportWhatsApp,
    supportEmail: settings.supportEmail,
    instagramUrl: settings.instagramUrl,
    logoUrl: settings.logoUrl,
    brandColors: settings.brandColors,
    gstEnabled: settings.gstEnabled,
    gstRatePercent: settings.gstRatePercent,
    gstPriceInclusive: settings.gstPriceInclusive,
    gstin: settings.gstin,
    legalName: settings.legalName,
    fssaiNumber: settings.fssaiNumber,
    packagingFeePaise: settings.packagingFeePaise,
    immediateOrderingEnabled: settings.immediateOrderingEnabled,
    scheduledOrderingEnabled: settings.scheduledOrderingEnabled,
    pickupEnabled: settings.pickupEnabled,
    deliveryEnabled: settings.deliveryEnabled,
    defaultPrepTimeMinutes: settings.defaultPrepTimeMinutes,
    sameDayCutoffTime: settings.sameDayCutoffTime,
    cancellationWindowMinutes: settings.cancellationWindowMinutes,
    cancellationPolicySummary: settings.cancellationPolicySummary,
    refundPolicySummary: settings.refundPolicySummary,
    pickupInstructions: settings.pickupInstructions,
    businessHours: settings.businessHours,
    holidayClosures: settings.holidayClosures,
    faqs: settings.faqs.filter((f) => f.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    banners: settings.banners.filter((b) => b.isActive),
    policies: settings.policies,
    // Public-safe payment config (no raw bank account secrets exposed when bank transfer disabled)
    paymentOptions: {
      upiEnabled: settings.paymentSettings.upiEnabled,
      upiPayeeName: settings.paymentSettings.upiPayeeName,
      dynamicUpiQrEnabled: settings.paymentSettings.dynamicUpiQrEnabled,
      bankTransferEnabled: settings.paymentSettings.bankTransferEnabled,
      codEnabled: settings.paymentSettings.codEnabled,
      codMinOrderPaise: settings.paymentSettings.codMinOrderPaise,
      codMaxOrderPaise: settings.paymentSettings.codMaxOrderPaise,
      codAllowedForPickup: settings.paymentSettings.codAllowedForPickup,
      codInstructions: settings.paymentSettings.codInstructions,
      upiInstructions: settings.paymentSettings.upiInstructions,
      bankInstructions: settings.paymentSettings.bankInstructions,
      paymentDeadlineMinutes: settings.paymentSettings.paymentDeadlineMinutes,
      utrFormatHint: settings.paymentSettings.utrFormatHint,
      acceptedProofMimeTypes: settings.paymentSettings.acceptedProofMimeTypes,
      maxProofSizeBytes: settings.paymentSettings.maxProofSizeBytes,
      requireProofScreenshot: settings.paymentSettings.requireProofScreenshot,
    },
  };
}

function enrichProducts(
  categories: CategoryDoc[],
  products: ProductDoc[],
  variants: ProductVariantDoc[],
  inventory: InventoryDoc[],
  dateKey: string,
  includeHidden: boolean
): EnrichedProduct[] {
  const out: EnrichedProduct[] = [];
  for (const product of products) {
    if (!includeHidden && product.status === "hidden") continue;
    const cat = categories.find((c) => c._id === product.categoryId);
    if (!includeHidden && (!cat || cat.status === "hidden")) continue;

    const prodVariants = variants
      .filter((v) => v.productId === product._id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((v): EnrichedVariant => {
        const inv = inventory.find(
          (i) => i.variantId === v._id && (i.dateKey === dateKey || i.dateKey === "all")
        );
        const cap = inv ? inv.totalCapacity : v.defaultDailyStock;
        const used = inv ? inv.reservedCount + inv.committedCount : 0;
        const availableStock = cap === null ? null : Math.max(0, cap - used);
        const lowStock = availableStock !== null && availableStock > 0 && availableStock <= 4;
        return { ...v, availableStock, lowStock };
      });

    const orderableVariants = prodVariants.filter(
      (v) => v.isAvailable && (v.availableStock === null || v.availableStock > 0)
    );
    const catActive = cat?.status === "active";
    const statusOk = product.status === "available" || product.status === "pre_order";
    const orderable = catActive && statusOk && orderableVariants.length > 0;

    let unavailableLabel: string | undefined;
    if (!catActive) unavailableLabel = "Category paused";
    else if (product.status === "out_of_stock") unavailableLabel = "Out of stock";
    else if (product.status === "available_later") unavailableLabel = "Available later";
    else if (product.status === "temporarily_unavailable") unavailableLabel = "Temporarily unavailable";
    else if (orderableVariants.length === 0) unavailableLabel = "Sold out today";

    const prices = prodVariants.map((v) => v.pricePaise);
    out.push({
      ...product,
      categoryName: cat?.name ?? "Desserts",
      categorySlug: cat?.slug ?? "desserts",
      variants: prodVariants,
      startingPricePaise: prices.length > 0 ? Math.min(...prices) : product.basePricePaise,
      orderable,
      unavailableLabel,
    });
  }
  return out.sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getPublicStorefrontData() {
  const repo = await getRepository();
  const ist = getISTParts(new Date());
  const [settings, deliveryConfig, zones, categories, products, variants, inventory, coupons] =
    await Promise.all([
      repo.getStoreSettings(),
      repo.getDeliveryConfig(),
      repo.listDeliveryZones(),
      repo.listCategories(),
      repo.listProducts(),
      repo.listVariants(),
      repo.listInventory(ist.dateKey),
      repo.listCoupons(),
    ]);

  const nowMs = Date.now();
  const publicOffers: Array<Pick<CouponDoc, "_id" | "code" | "title" | "description" | "minCartPaise" | "discountType" | "discountValue" | "maxDiscountPaise" | "validUntil">> =
    coupons
      .filter(
        (c) =>
          c.isActive &&
          c.isPublicBanner &&
          new Date(c.validFrom).getTime() <= nowMs &&
          new Date(c.validUntil).getTime() >= nowMs
      )
      .map((c) => ({
        _id: c._id,
        code: c.code,
        title: c.title,
        description: c.description,
        minCartPaise: c.minCartPaise,
        discountType: c.discountType,
        discountValue: c.discountValue,
        maxDiscountPaise: c.maxDiscountPaise,
        validUntil: c.validUntil,
      }));

  const openStatus = getStoreOpenStatus({
    businessHours: settings.businessHours,
    holidayClosures: settings.holidayClosures,
    sameDayCutoffTime: settings.sameDayCutoffTime,
  });

  return {
    settings: sanitizePublicSettings(settings),
    openStatus,
    deliverySummary: {
      centerName: deliveryConfig.centerName,
      maxRadiusKm: deliveryConfig.maxRadiusKm,
      feeMode: deliveryConfig.feeMode,
      fixedFeePaise: deliveryConfig.fixedFeePaise,
      bands: deliveryConfig.bands,
      minOrderPaise: deliveryConfig.minOrderPaise,
      freeDeliveryThresholdPaise: deliveryConfig.freeDeliveryThresholdPaise,
      peakSurchargeEnabled: deliveryConfig.peakSurchargeEnabled,
      peakSurchargePaise: deliveryConfig.peakSurchargePaise,
      peakSurchargeLabel: deliveryConfig.peakSurchargeLabel,
      zones: zones
        .filter((z) => z.isActive && !z.isBlocked)
        .map((z) => ({
          code: z.code,
          name: z.name,
          pins: z.pins,
          localities: z.localities,
          estimatedDistanceKm: z.estimatedDistanceKm,
          codAllowed: z.codAllowed,
        })),
    },
    categories: categories.filter((c) => c.status !== "hidden"),
    products: enrichProducts(categories, products, variants, inventory, ist.dateKey, false),
    offers: publicOffers,
    serverNow: new Date().toISOString(),
  };
}

export async function getAdminCatalogData() {
  const repo = await getRepository();
  const ist = getISTParts(new Date());
  const [categories, products, variants, inventory] = await Promise.all([
    repo.listCategories(),
    repo.listProducts(),
    repo.listVariants(),
    repo.listInventory(ist.dateKey),
  ]);
  return {
    dateKey: ist.dateKey,
    categories,
    products: enrichProducts(categories, products, variants, inventory, ist.dateKey, true),
    inventory,
  };
}
