import { z } from "zod";

export const geoPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const cartItemSchema = z.object({
  productId: z.string().min(1).max(80),
  variantId: z.string().min(1).max(80),
  quantity: z.number().int().min(1).max(50),
  addOnIds: z.array(z.string().max(80)).max(20).default([]),
  note: z.string().max(250).optional(),
});

export const serviceabilityRequestSchema = z.object({
  coordinates: geoPointSchema.nullable().optional(),
  pinCode: z.string().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code").optional().or(z.literal("")),
  locality: z.string().max(120).optional(),
  orderSubtotalPaise: z.number().int().min(0).optional(),
});

export const cartValidateSchema = z.object({
  items: z.array(cartItemSchema).max(40),
  fulfillmentType: z.enum(["delivery", "pickup"]),
  couponCode: z.string().max(40).optional(),
  coordinates: geoPointSchema.nullable().optional(),
  pinCode: z.string().max(10).optional(),
  locality: z.string().max(120).optional(),
  phone: z.string().max(20).optional(),
  slotId: z.string().max(80).optional(),
});

export const addressInputSchema = z.object({
  line1: z.string().trim().min(5, "Enter complete house/building & street").max(200),
  line2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(160).optional(),
  locality: z.string().trim().min(2, "Enter locality/area in Moradabad").max(120),
  pinCode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit PIN code"),
  city: z.string().trim().min(2).max(80).default("Moradabad"),
  instructions: z.string().trim().max(250).optional(),
  coordinates: geoPointSchema.nullable().optional(),
});

export const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1, "Cart cannot be empty").max(40),
  fulfillmentType: z.enum(["delivery", "pickup"]),
  orderMode: z.enum(["immediate", "scheduled"]),
  slotId: z.string().max(80).optional(),
  slotDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  customerName: z.string().trim().min(2, "Please enter your name").max(100),
  customerPhone: z.string().trim().min(10, "Enter a valid Indian mobile number").max(20),
  customerEmail: z.string().email().optional().or(z.literal("")),
  whatsappTransactionalConsent: z.boolean().refine((v) => v === true, {
    message: "Please confirm consent to receive transactional WhatsApp order updates.",
  }),
  marketingConsent: z.boolean().default(false),
  address: addressInputSchema.nullable().optional(),
  giftMessage: z.string().trim().max(250).optional(),
  customerNotes: z.string().trim().max(300).optional(),
  couponCode: z.string().trim().max(40).optional(),
  paymentMethod: z.enum(["upi", "cod", "bank_transfer"]),
  acceptedTerms: z.boolean().refine((v) => v === true, {
    message: "Please review and accept the cancellation & refund terms before placing your order.",
  }),
  idempotencyKey: z.string().max(100).optional(),
});

export const orderLookupSchema = z.object({
  orderNumber: z.string().trim().min(6).max(40),
  phoneLast4: z.string().trim().regex(/^\d{4}$/, "Enter the last 4 digits of your phone number"),
});

export const orderCancelCustomerSchema = z.object({
  token: z.string().optional(),
  phoneLast4: z.string().regex(/^\d{4}$/).optional(),
  reason: z.string().trim().min(3, "Please provide a brief reason").max(300),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(6, "Password is required").max(128),
});

export const orderStatusUpdateSchema = z.object({
  toStatus: z.enum([
    "preparing",
    "ready_for_pickup",
    "out_for_delivery",
    "delivered",
    "picked_up",
    "failed_delivery",
    "cancelled",
  ]),
  reason: z.string().trim().max(400).optional(),
  collectCodNow: z.boolean().optional(),
  restockOnCancel: z.boolean().optional(),
});

export const deliveryAssignmentSchema = z.object({
  assigneeType: z.enum(["unassigned", "internal", "third_party"]),
  name: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(20).optional(),
  externalRef: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const paymentVerifySchema = z.object({
  utrNumber: z.string().trim().max(40).optional(),
  note: z.string().trim().max(300).optional(),
  confirmed: z.boolean().refine((v) => v === true, {
    message: "Please confirm you have verified this payment in your bank/UPI statement.",
  }),
});

export const paymentRejectSchema = z.object({
  reason: z.string().trim().min(4, "Rejection reason is mandatory").max(400),
  confirmed: z.boolean().refine((v) => v === true, {
    message: "Please confirm rejection before proceeding.",
  }),
});

export const paymentClarifySchema = z.object({
  reason: z.string().trim().min(4, "Please explain what clarification is needed").max(400),
});

export const refundSchema = z.object({
  type: z.enum(["refund", "adjustment"]).default("refund"),
  amountPaise: z.number().int().positive("Refund amount must be greater than zero"),
  reason: z.string().trim().min(4, "Reason is mandatory for refunds/adjustments").max(400),
  referenceId: z.string().trim().max(100).optional(),
  cancelOrder: z.boolean().optional(),
  restockItems: z.boolean().optional(),
});

export const couponSchema = z.object({
  code: z.string().trim().min(3).max(32).transform((s) => s.toUpperCase()),
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).default(""),
  discountType: z.enum(["fixed", "percentage"]),
  discountValue: z.number().int().positive(),
  minCartPaise: z.number().int().min(0).default(0),
  maxDiscountPaise: z.number().int().positive().nullable().default(null),
  usageLimit: z.number().int().positive().nullable().default(null),
  perCustomerLimit: z.number().int().min(1).default(1),
  validFrom: z.string().min(10),
  validUntil: z.string().min(10),
  validZoneCodes: z.array(z.string()).default([]),
  validProductIds: z.array(z.string()).default([]),
  validCategoryIds: z.array(z.string()).default([]),
  excludedProductIds: z.array(z.string()).default([]),
  isPublicBanner: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).default(""),
  imageUrl: z.string().max(400).optional(),
  status: z.enum(["active", "hidden", "temporarily_unavailable"]).default("active"),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const productVariantInputSchema = z.object({
  _id: z.string().optional(),
  sku: z.string().trim().min(2).max(60),
  name: z.string().trim().min(1).max(80),
  servingSize: z.string().trim().min(1).max(60),
  pricePaise: z.number().int().positive(),
  compareAtPricePaise: z.number().int().positive().optional(),
  stockScope: z.enum(["unlimited", "daily", "slot"]).default("daily"),
  defaultDailyStock: z.number().int().min(0).nullable().default(20),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});

export const productSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().max(120).optional(),
  shortDescription: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(2000),
  basePricePaise: z.number().int().positive(),
  images: z.array(z.string().max(500)).min(1),
  isEggless: z.boolean().default(true),
  isPureVeg: z.boolean().default(true),
  dietaryTags: z.array(z.string().max(40)).default(["Eggless", "Pure Vegetarian"]),
  allergens: z.array(z.string().max(60)).default([]),
  ingredients: z.string().trim().max(1000).default(""),
  servingSize: z.string().trim().max(80).default("1 portion"),
  storageInstructions: z.string().trim().max(400).default("Keep refrigerated at 2–5°C."),
  consumptionInstructions: z.string().trim().max(400).default("Best enjoyed chilled within 48 hours."),
  prepTimeMinutes: z.number().int().min(5).max(1440).default(30),
  status: z
    .enum([
      "available",
      "out_of_stock",
      "hidden",
      "pre_order",
      "available_later",
      "temporarily_unavailable",
    ])
    .default("available"),
  availableFrom: z.string().optional(),
  isFeatured: z.boolean().default(false),
  isBestseller: z.boolean().default(false),
  addOns: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        name: z.string().trim().min(1).max(80),
        pricePaise: z.number().int().min(0),
        isAvailable: z.boolean().default(true),
      })
    )
    .default([]),
  sortOrder: z.number().int().min(0).default(0),
  codAllowed: z.boolean().default(true),
  variants: z.array(productVariantInputSchema).min(1).optional(),
});

export const staffCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(["owner", "admin", "payment_verifier", "kitchen_staff", "dispatcher", "support"]),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .regex(/[A-Z]/, "Include an uppercase letter")
    .regex(/[a-z]/, "Include a lowercase letter")
    .regex(/[0-9]/, "Include a number"),
  isActive: z.boolean().default(true),
});

export const paymentSettingsUpdateSchema = z.object({
  upiEnabled: z.boolean(),
  upiId: z.string().trim().max(120),
  upiPayeeName: z.string().trim().max(80),
  dynamicUpiQrEnabled: z.boolean(),
  staticQrImageUrl: z.string().max(500).default(""),
  upiInstructions: z.string().max(1000).default(""),
  bankTransferEnabled: z.boolean(),
  bankAccountName: z.string().max(120).default(""),
  bankName: z.string().max(120).default(""),
  bankAccountNumber: z.string().max(60).default(""),
  bankIfsc: z.string().max(20).default(""),
  bankBranch: z.string().max(120).default(""),
  bankInstructions: z.string().max(1000).default(""),
  codEnabled: z.boolean(),
  codInstructions: z.string().max(600).default(""),
  codMinOrderPaise: z.number().int().min(0),
  codMaxOrderPaise: z.number().int().min(0),
  codAllowedForPickup: z.boolean(),
  codAutoConfirm: z.boolean(),
  codExcludedProductIds: z.array(z.string()).default([]),
  codExcludedCategoryIds: z.array(z.string()).default([]),
  codAllowedZoneCodes: z.array(z.string()).default([]),
  codBlockedSlotIds: z.array(z.string()).default([]),
  codBlockedPhones: z.array(z.string()).default([]),
  paymentDeadlineMinutes: z.number().int().min(5).max(180),
  proofReviewGraceMinutes: z.number().int().min(0).max(240),
  paymentReminderBeforeMinutes: z.number().int().min(1).max(60),
  acceptedProofMimeTypes: z.array(z.string()).min(1),
  maxProofSizeBytes: z.number().int().min(200_000).max(10_485_760),
  utrFormatHint: z.string().max(200).default(""),
  utrRegex: z.string().max(200).default(""),
  requireProofScreenshot: z.boolean().default(false),
});

export const deliveryConfigUpdateSchema = z.object({
  centerName: z.string().trim().min(2).max(120),
  centerAddress: z.string().trim().min(5).max(300),
  centerCoordinates: geoPointSchema,
  maxRadiusKm: z.number().min(1).max(50),
  roadDistanceMultiplier: z.number().min(1).max(2.5),
  feeMode: z.enum(["distance_band", "fixed", "per_km"]),
  fixedFeePaise: z.number().int().min(0),
  perKmFeePaise: z.number().int().min(0),
  perKmBaseFeePaise: z.number().int().min(0),
  bands: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(60),
        minKm: z.number().min(0),
        maxKm: z.number().positive(),
        feePaise: z.number().int().min(0),
        minOrderPaise: z.number().int().min(0),
      })
    )
    .min(1),
  minOrderPaise: z.number().int().min(0),
  freeDeliveryThresholdPaise: z.number().int().min(0),
  peakSurchargeEnabled: z.boolean(),
  peakSurchargePaise: z.number().int().min(0),
  peakSurchargeLabel: z.string().max(60),
  fallbackRequiresZoneMatch: z.boolean().default(true),
});

export const whatsappSendManualSchema = z.object({
  templateKey: z.enum([
    "order_received_awaiting_payment",
    "upi_payment_instructions",
    "payment_reminder",
    "payment_proof_received",
    "payment_verified_confirmed",
    "payment_clarification_rejected",
    "order_preparing",
    "ready_for_pickup",
    "out_for_delivery",
    "delivered_or_picked_up",
    "order_expired_or_cancelled",
    "feedback_request",
    "staff_support_reply",
  ]),
  customMessage: z.string().trim().max(500).optional(),
});
