export type AdminRole =
  | "owner"
  | "admin"
  | "payment_verifier"
  | "kitchen_staff"
  | "dispatcher"
  | "support";

export type FulfillmentType = "delivery" | "pickup";

export type OrderStatus =
  | "draft"
  | "awaiting_payment"
  | "payment_review"
  | "confirmed"
  | "preparing"
  | "ready_for_pickup"
  | "out_for_delivery"
  | "delivered"
  | "picked_up"
  | "cancelled"
  | "expired"
  | "failed_delivery";

export type PaymentStatus =
  | "pending_payment"
  | "proof_submitted"
  | "under_review"
  | "verified"
  | "rejected"
  | "expired"
  | "cash_due"
  | "cash_collected"
  | "refunded"
  | "partially_refunded";

export type PaymentMethod = "upi" | "cod" | "bank_transfer";

export type ProductStatus =
  | "available"
  | "out_of_stock"
  | "hidden"
  | "pre_order"
  | "available_later"
  | "temporarily_unavailable";

export type CategoryStatus = "active" | "hidden" | "temporarily_unavailable";

export type StockScope = "unlimited" | "daily" | "slot";

export type InventoryState = "none" | "reserved" | "committed" | "released";

export type DeliveryFeeMode = "distance_band" | "fixed" | "per_km";

export type AssigneeType = "unassigned" | "internal" | "third_party";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface BusinessHourDay {
  day: number; // 0 = Sun, 6 = Sat
  label: string;
  isOpen: boolean;
  openTime: string; // HH:mm IST
  closeTime: string; // HH:mm IST
}

export interface HolidayClosure {
  date: string; // YYYY-MM-DD IST
  reason: string;
}

export interface PolicyContent {
  slug: "privacy" | "terms" | "cancellation" | "allergens" | "about";
  title: string;
  summary: string;
  content: string; // plain structured markdown-like paragraphs
  updatedAt: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  badge?: string;
  isActive: boolean;
}

export interface PaymentSettings {
  upiEnabled: boolean;
  upiId: string;
  upiPayeeName: string;
  dynamicUpiQrEnabled: boolean;
  staticQrImageUrl: string;
  upiInstructions: string;
  bankTransferEnabled: boolean;
  bankAccountName: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankBranch: string;
  bankInstructions: string;
  codEnabled: boolean;
  codInstructions: string;
  codMinOrderPaise: number;
  codMaxOrderPaise: number;
  codAllowedForPickup: boolean;
  codAutoConfirm: boolean;
  codExcludedProductIds: string[];
  codExcludedCategoryIds: string[];
  codAllowedZoneCodes: string[]; // empty = all serviceable zones
  codBlockedSlotIds: string[];
  codBlockedPhones: string[];
  paymentDeadlineMinutes: number; // default 30
  proofReviewGraceMinutes: number; // extra grace when proof submitted
  paymentReminderBeforeMinutes: number; // e.g. 10
  acceptedProofMimeTypes: string[];
  maxProofSizeBytes: number;
  utrFormatHint: string;
  utrRegex: string;
  requireProofScreenshot: boolean;
}

export interface StoreSettingsDoc {
  _id: string;
  key: "default";
  businessName: string;
  tagline: string;
  heroHeadline: string;
  heroSubheadline: string;
  announcementText: string;
  city: string;
  state: string;
  storeAddress: string;
  storeLandmark: string;
  storeCoordinates: GeoPoint;
  supportPhone: string;
  supportWhatsApp: string;
  supportEmail: string;
  instagramUrl: string;
  logoUrl: string;
  brandColors: {
    primary: string;
    cream: string;
    espresso: string;
    gold: string;
  };
  gstEnabled: boolean;
  gstRatePercent: number;
  gstPriceInclusive: boolean;
  gstin: string;
  legalName: string;
  fssaiNumber: string;
  packagingFeePaise: number;
  immediateOrderingEnabled: boolean;
  scheduledOrderingEnabled: boolean;
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  defaultPrepTimeMinutes: number;
  sameDayCutoffTime: string; // HH:mm IST
  cancellationWindowMinutes: number;
  cancellationPolicySummary: string;
  refundPolicySummary: string;
  pickupInstructions: string;
  businessHours: BusinessHourDay[];
  holidayClosures: HolidayClosure[];
  faqs: FaqItem[];
  banners: BannerItem[];
  policies: PolicyContent[];
  whatsappEnabled: boolean;
  whatsappTemplateOverrides: Record<string, string>;
  paymentSettings: PaymentSettings;
  updatedAt: string;
}

export interface DeliveryBand {
  id: string;
  label: string;
  minKm: number;
  maxKm: number;
  feePaise: number;
  minOrderPaise: number;
}

export interface DeliveryConfigurationDoc {
  _id: string;
  key: "default";
  centerName: string;
  centerAddress: string;
  centerCoordinates: GeoPoint;
  maxRadiusKm: number;
  roadDistanceMultiplier: number;
  feeMode: DeliveryFeeMode;
  fixedFeePaise: number;
  perKmFeePaise: number;
  perKmBaseFeePaise: number;
  bands: DeliveryBand[];
  minOrderPaise: number;
  freeDeliveryThresholdPaise: number;
  peakSurchargeEnabled: boolean;
  peakSurchargePaise: number;
  peakSurchargeLabel: string;
  fallbackRequiresZoneMatch: boolean;
  updatedAt: string;
}

export interface DeliveryZoneDoc {
  _id: string;
  code: string;
  name: string;
  pins: string[];
  localities: string[];
  estimatedDistanceKm: number;
  feeOverridePaise: number | null;
  minOrderOverridePaise: number | null;
  codAllowed: boolean;
  isBlocked: boolean;
  blockReason?: string;
  isActive: boolean;
  updatedAt: string;
}

export interface DeliverySlotDoc {
  _id: string;
  code: string;
  label: string;
  startTime: string; // HH:mm IST
  endTime: string;
  fulfillmentType: "delivery" | "pickup" | "both";
  maxOrders: number;
  leadTimeMinutes: number;
  codAllowed: boolean;
  blackoutDates: string[]; // YYYY-MM-DD
  bookedByDate: Record<string, number>; // atomic counter per YYYY-MM-DD
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
}

export interface AdminUserDoc {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Extract<AdminRole, "owner" | "admin">;
  passwordHash: string;
  isActive: boolean;
  sessionVersion: number;
  totpEnabled: boolean;
  totpSecretEncrypted?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StaffUserDoc {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Exclude<AdminRole, "owner" | "admin">;
  passwordHash: string;
  isActive: boolean;
  sessionVersion: number;
  totpEnabled: boolean;
  totpSecretEncrypted?: string;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerDoc {
  _id: string;
  normalizedPhone: string; // +91XXXXXXXXXX
  name: string;
  email?: string;
  whatsappTransactionalConsent: boolean;
  marketingConsent: boolean;
  consentUpdatedAt?: string;
  totalOrders: number;
  completedOrders: number;
  totalSpentPaise: number;
  lastOrderAt?: string;
  notes?: string;
  isCodBlocked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressDoc {
  _id: string;
  customerId: string;
  normalizedPhone: string;
  label: string;
  line1: string;
  line2?: string;
  landmark?: string;
  locality: string;
  pinCode: string;
  city: string;
  coordinates?: GeoPoint;
  isVerified: boolean; // true only after future OTP verification
  createdAt: string;
  updatedAt: string;
}

export interface CategoryDoc {
  _id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
  status: CategoryStatus;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductAddOn {
  id: string;
  name: string;
  pricePaise: number;
  isAvailable: boolean;
}

export interface ProductDoc {
  _id: string;
  categoryId: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  basePricePaise: number;
  images: string[];
  isEggless: boolean;
  isPureVeg: boolean;
  dietaryTags: string[];
  allergens: string[];
  ingredients: string;
  servingSize: string;
  storageInstructions: string;
  consumptionInstructions: string;
  prepTimeMinutes: number;
  status: ProductStatus;
  availableFrom?: string; // ISO string for available_later / return to stock
  isFeatured: boolean;
  isBestseller: boolean;
  addOns: ProductAddOn[];
  sortOrder: number;
  codAllowed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariantDoc {
  _id: string;
  productId: string;
  sku: string;
  name: string;
  servingSize: string;
  pricePaise: number;
  compareAtPricePaise?: number;
  stockScope: StockScope;
  defaultDailyStock: number | null;
  isDefault: boolean;
  isAvailable: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryDoc {
  _id: string;
  key: string; // `${productId}:${variantId}:${scope}:${dateKey|'all'}:${slotId|'all'}`
  productId: string;
  variantId: string;
  scope: StockScope;
  dateKey: string; // YYYY-MM-DD or 'all'
  slotId: string; // slot _id or 'all'
  totalCapacity: number | null; // null = unlimited
  reservedCount: number;
  committedCount: number;
  lowStockThreshold: number;
  returnToStockAt?: string;
  updatedAt: string;
}

export interface CartItemInput {
  productId: string;
  variantId: string;
  quantity: number;
  addOnIds: string[];
  note?: string;
}

export interface CartDoc {
  _id: string;
  sessionId: string;
  items: CartItemInput[];
  fulfillmentType: FulfillmentType;
  couponCode?: string;
  giftMessage?: string;
  updatedAt: string;
  expiresAt: string;
}

export interface OrderItemSnapshot {
  productId: string;
  variantId: string;
  sku: string;
  name: string;
  variantName: string;
  servingSize: string;
  imageUrl: string;
  isEggless: boolean;
  isPureVeg: boolean;
  unitPricePaise: number;
  addOns: { id: string; name: string; pricePaise: number }[];
  addOnUnitTotalPaise: number;
  quantity: number;
  lineTotalPaise: number;
  prepTimeMinutes: number;
  note?: string;
  inventoryKey?: string;
  stockScope: StockScope;
}

export interface OrderTotalsSnapshot {
  itemsSubtotalPaise: number;
  discountPaise: number;
  couponCode?: string;
  packagingFeePaise: number;
  deliveryFeePaise: number;
  peakSurchargePaise: number;
  taxPaise: number;
  gstRatePercent: number;
  gstPriceInclusive: boolean;
  grandTotalPaise: number;
  refundedTotalPaise: number;
}

export interface OrderAddressSnapshot {
  line1: string;
  line2?: string;
  landmark?: string;
  locality: string;
  pinCode: string;
  city: string;
  instructions?: string;
  coordinates?: GeoPoint;
}

export interface OrderDeliveryCalcSnapshot {
  method: "coordinates" | "zone_pin" | "zone_locality" | "pickup";
  distanceKm: number;
  straightLineKm: number;
  zoneCode?: string;
  zoneName?: string;
  bandLabel?: string;
  freeDeliveryApplied: boolean;
  peakSurchargeApplied: boolean;
  baseDeliveryFeePaise: number;
  peakSurchargePaise: number;
  finalDeliveryFeePaise: number;
  estimatedMinutes: number;
}

export interface OrderSlotSnapshot {
  mode: "immediate" | "scheduled";
  slotId?: string;
  dateKey: string; // YYYY-MM-DD IST
  label: string;
  startTime?: string;
  endTime?: string;
}

export interface OrderPolicySnapshot {
  cancellationWindowMinutes: number;
  cancellationPolicySummary: string;
  refundPolicySummary: string;
  paymentDeadlineMinutes: number;
  upiIdAtOrder: string;
  upiPayeeNameAtOrder: string;
}

export interface DeliveryAssignmentDoc {
  _id: string;
  orderId: string;
  orderNumber: string;
  assigneeType: AssigneeType;
  name?: string;
  phone?: string;
  externalRef?: string;
  notes?: string;
  assignedBy?: string;
  assignedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDeliveryAssignmentSnapshot {
  assigneeType: AssigneeType;
  name?: string;
  phone?: string;
  externalRef?: string;
  notes?: string;
  assignedAt?: string;
  assignedBy?: string;
}

export interface OrderDoc {
  _id: string;
  orderNumber: string;
  customerId: string;
  customerSnapshot: {
    name: string;
    phone: string; // normalized +91...
    email?: string;
    whatsappTransactionalConsent: boolean;
    marketingConsent: boolean;
  };
  fulfillmentType: FulfillmentType;
  addressSnapshot: OrderAddressSnapshot | null;
  pickupStoreSnapshot: {
    name: string;
    address: string;
    instructions: string;
    phone: string;
  } | null;
  deliveryCalcSnapshot: OrderDeliveryCalcSnapshot;
  slotSnapshot: OrderSlotSnapshot;
  itemsSnapshot: OrderItemSnapshot[];
  totalsSnapshot: OrderTotalsSnapshot;
  policySnapshot: OrderPolicySnapshot;
  giftMessage?: string;
  customerNotes?: string;
  internalNotes: { id: string; actorName: string; text: string; createdAt: string }[];
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  inventoryState: InventoryState;
  slotReserved: boolean;
  paymentExpiresAt: string | null;
  paymentReminderSentAt: string | null;
  slotReminderSentAt: string | null;
  latestUtrNumber?: string;
  latestProofId?: string;
  latestProofSubmittedAt?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  failureReason?: string;
  deliveryAssignment: OrderDeliveryAssignmentSnapshot;
  trackingTokenHash: string;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecordDoc {
  _id: string;
  orderId: string;
  orderNumber: string;
  type: "payment" | "refund" | "adjustment";
  method: PaymentMethod;
  amountPaise: number;
  status: PaymentStatus;
  utrNumber?: string;
  referenceId?: string;
  gatewayProvider: "manual" | "razorpay" | "cashfree";
  actorId?: string;
  actorName?: string;
  reason?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentProofDoc {
  _id: string;
  orderId: string;
  orderNumber: string;
  paymentRecordId?: string;
  storageProvider: "local" | "vercel-blob" | "cloudinary";
  storageKey: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: number;
  utrNumber?: string;
  customerNote?: string;
  submittedBy: "customer" | "staff";
  uploadedAt: string;
}

export interface OrderEventDoc {
  _id: string;
  orderId: string;
  orderNumber: string;
  eventType:
    | "order_created"
    | "payment_proof_submitted"
    | "payment_status_changed"
    | "order_status_changed"
    | "delivery_assigned"
    | "note_added"
    | "refund_recorded"
    | "reminder_sent"
    | "order_expired"
    | "order_cancelled";
  fromOrderStatus?: OrderStatus;
  toOrderStatus?: OrderStatus;
  fromPaymentStatus?: PaymentStatus;
  toPaymentStatus?: PaymentStatus;
  actorType: "customer" | "admin" | "staff" | "system";
  actorId?: string;
  actorName: string;
  publicMessage: string;
  internalNote?: string;
  createdAt: string;
}

export interface CouponDoc {
  _id: string;
  code: string; // UPPERCASE unique
  title: string;
  description: string;
  discountType: "fixed" | "percentage";
  discountValue: number; // paise if fixed, 1-100 if percentage
  minCartPaise: number;
  maxDiscountPaise: number | null;
  usageLimit: number | null;
  usedCount: number;
  perCustomerLimit: number;
  validFrom: string;
  validUntil: string;
  validZoneCodes: string[];
  validProductIds: string[];
  validCategoryIds: string[];
  excludedProductIds: string[];
  isPublicBanner: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRedemptionDoc {
  _id: string;
  couponId: string;
  couponCode: string;
  orderId: string;
  orderNumber: string;
  normalizedPhone: string;
  discountPaise: number;
  released: boolean;
  createdAt: string;
}

export type WhatsAppTemplateKey =
  | "order_received_awaiting_payment"
  | "upi_payment_instructions"
  | "payment_reminder"
  | "payment_proof_received"
  | "payment_verified_confirmed"
  | "payment_clarification_rejected"
  | "order_preparing"
  | "ready_for_pickup"
  | "out_for_delivery"
  | "delivered_or_picked_up"
  | "order_expired_or_cancelled"
  | "feedback_request"
  | "staff_support_reply";

export interface WhatsAppMessageLogDoc {
  _id: string;
  orderId?: string;
  orderNumber?: string;
  normalizedPhone: string;
  direction: "outbound" | "inbound";
  templateKey?: WhatsAppTemplateKey;
  bodyPreview: string; // scrubbed: no secrets/proof URLs/full address
  provider: "meta_cloud" | "bsp" | "mock";
  providerMessageId: string;
  webhookEventId?: string;
  status: "queued" | "sent" | "delivered" | "read" | "failed" | "received";
  retryCount: number;
  lastErrorSafe?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLogDoc {
  _id: string;
  actorId: string;
  actorName: string;
  actorRole: AdminRole;
  action: string;
  entityType: string;
  entityId: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reason?: string;
  ipAddress?: string;
  createdAt: string;
}

export interface NotificationDoc {
  _id: string;
  type:
    | "payment_proof_submitted"
    | "payment_review_overdue"
    | "order_expired"
    | "order_created"
    | "whatsapp_failed"
    | "low_stock"
    | "support_ticket";
  severity: "info" | "warning" | "urgent";
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupportTicketDoc {
  _id: string;
  ticketNumber: string;
  orderNumber?: string;
  customerPhone: string;
  customerName: string;
  subject: string;
  message: string;
  status: "open" | "in_progress" | "resolved";
  assignedTo?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthActor {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  collection: "admin_users" | "staff_users";
  sessionVersion: number;
}
