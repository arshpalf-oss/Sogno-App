import type {
  AddressDoc,
  AdminAuditLogDoc,
  AdminUserDoc,
  CategoryDoc,
  CouponDoc,
  CouponRedemptionDoc,
  CustomerDoc,
  DeliveryAssignmentDoc,
  DeliveryConfigurationDoc,
  DeliverySlotDoc,
  DeliveryZoneDoc,
  InventoryDoc,
  NotificationDoc,
  OrderDoc,
  OrderEventDoc,
  PaymentProofDoc,
  PaymentRecordDoc,
  ProductDoc,
  ProductVariantDoc,
  StaffUserDoc,
  StoreSettingsDoc,
  SupportTicketDoc,
  WhatsAppMessageLogDoc,
} from "../domain/types";

import type {
  ClearDemoDataOptions,
  ClearDemoDataResult,
  DemoDataCounts,
} from "./demo-ids";

export interface Repository {
  driver: "mongo" | "memory";

  // Settings & Delivery Config
  getStoreSettings(): Promise<StoreSettingsDoc>;
  saveStoreSettings(doc: StoreSettingsDoc): Promise<StoreSettingsDoc>;
  getDeliveryConfig(): Promise<DeliveryConfigurationDoc>;
  saveDeliveryConfig(doc: DeliveryConfigurationDoc): Promise<DeliveryConfigurationDoc>;
  listDeliveryZones(): Promise<DeliveryZoneDoc[]>;
  upsertDeliveryZone(doc: DeliveryZoneDoc): Promise<DeliveryZoneDoc>;
  deleteDeliveryZone(id: string): Promise<void>;
  listDeliverySlots(): Promise<DeliverySlotDoc[]>;
  upsertDeliverySlot(doc: DeliverySlotDoc): Promise<DeliverySlotDoc>;
  deleteDeliverySlot(id: string): Promise<void>;
  atomicReserveSlot(slotId: string, dateKey: string): Promise<boolean>;
  atomicReleaseSlot(slotId: string, dateKey: string): Promise<void>;

  // Auth Users
  findAdminByEmail(email: string): Promise<AdminUserDoc | null>;
  findAdminById(id: string): Promise<AdminUserDoc | null>;
  listAdminUsers(): Promise<AdminUserDoc[]>;
  upsertAdminUser(doc: AdminUserDoc): Promise<AdminUserDoc>;
  findStaffByEmail(email: string): Promise<StaffUserDoc | null>;
  findStaffById(id: string): Promise<StaffUserDoc | null>;
  listStaffUsers(): Promise<StaffUserDoc[]>;
  upsertStaffUser(doc: StaffUserDoc): Promise<StaffUserDoc>;

  // Customers & Addresses
  findCustomerByPhone(normalizedPhone: string): Promise<CustomerDoc | null>;
  upsertCustomer(doc: CustomerDoc): Promise<CustomerDoc>;
  listCustomers(): Promise<CustomerDoc[]>;
  upsertAddress(doc: AddressDoc): Promise<AddressDoc>;

  // Catalog & Inventory
  listCategories(): Promise<CategoryDoc[]>;
  upsertCategory(doc: CategoryDoc): Promise<CategoryDoc>;
  deleteCategory(id: string): Promise<void>;
  listProducts(): Promise<ProductDoc[]>;
  findProductById(id: string): Promise<ProductDoc | null>;
  upsertProduct(doc: ProductDoc): Promise<ProductDoc>;
  listVariants(productId?: string): Promise<ProductVariantDoc[]>;
  findVariantById(id: string): Promise<ProductVariantDoc | null>;
  upsertVariant(doc: ProductVariantDoc): Promise<ProductVariantDoc>;
  listInventory(dateKey?: string): Promise<InventoryDoc[]>;
  getOrInitInventory(params: {
    productId: string;
    variantId: string;
    scope: InventoryDoc["scope"];
    dateKey: string;
    slotId: string;
    defaultCapacity: number | null;
  }): Promise<InventoryDoc>;
  upsertInventory(doc: InventoryDoc): Promise<InventoryDoc>;
  atomicReserveInventory(key: string, quantity: number): Promise<boolean>;
  atomicReleaseReservedInventory(key: string, quantity: number): Promise<void>;
  atomicCommitReservedInventory(key: string, quantity: number): Promise<void>;
  atomicCommitDirectInventory(key: string, quantity: number): Promise<boolean>;
  atomicReleaseCommittedInventory(key: string, quantity: number): Promise<void>;

  // Coupons
  listCoupons(): Promise<CouponDoc[]>;
  findCouponByCode(code: string): Promise<CouponDoc | null>;
  upsertCoupon(doc: CouponDoc): Promise<CouponDoc>;
  countCustomerCouponRedemptions(couponId: string, normalizedPhone: string): Promise<number>;
  atomicIncrementCouponUsed(couponId: string): Promise<boolean>;
  atomicDecrementCouponUsed(couponId: string): Promise<void>;
  createCouponRedemption(doc: CouponRedemptionDoc): Promise<void>;
  releaseCouponRedemptionByOrder(orderId: string): Promise<CouponRedemptionDoc | null>;
  listCouponRedemptions(couponId?: string): Promise<CouponRedemptionDoc[]>;

  // Orders & Fulfillment
  createOrder(doc: OrderDoc): Promise<OrderDoc>;
  findOrderById(id: string): Promise<OrderDoc | null>;
  findOrderByNumber(orderNumber: string): Promise<OrderDoc | null>;
  findOrderByIdempotencyKey(key: string): Promise<OrderDoc | null>;
  updateOrder(doc: OrderDoc): Promise<OrderDoc>;
  listOrders(filters?: {
    orderStatus?: string;
    paymentStatus?: string;
    fulfillmentType?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
  }): Promise<OrderDoc[]>;
  listOrdersByPhone(normalizedPhone: string): Promise<OrderDoc[]>;

  // Payments & Proofs
  createPaymentRecord(doc: PaymentRecordDoc): Promise<PaymentRecordDoc>;
  listPaymentRecords(orderId?: string): Promise<PaymentRecordDoc[]>;
  createPaymentProof(doc: PaymentProofDoc): Promise<PaymentProofDoc>;
  findPaymentProofById(id: string): Promise<PaymentProofDoc | null>;
  listPaymentProofsByOrder(orderId: string): Promise<PaymentProofDoc[]>;

  // Events & Delivery Assignment
  createOrderEvent(doc: OrderEventDoc): Promise<OrderEventDoc>;
  listOrderEvents(orderId: string): Promise<OrderEventDoc[]>;
  createDeliveryAssignment(doc: DeliveryAssignmentDoc): Promise<DeliveryAssignmentDoc>;
  listDeliveryAssignments(orderId?: string): Promise<DeliveryAssignmentDoc[]>;

  // WhatsApp, Audit, Notifications, Support
  createWhatsAppLog(doc: WhatsAppMessageLogDoc): Promise<WhatsAppMessageLogDoc>;
  findWhatsAppLogByProviderId(providerMessageId: string): Promise<WhatsAppMessageLogDoc | null>;
  findWhatsAppLogByWebhookEventId(webhookEventId: string): Promise<WhatsAppMessageLogDoc | null>;
  updateWhatsAppLog(doc: WhatsAppMessageLogDoc): Promise<WhatsAppMessageLogDoc>;
  listWhatsAppLogs(orderId?: string, limit?: number): Promise<WhatsAppMessageLogDoc[]>;

  createAuditLog(doc: AdminAuditLogDoc): Promise<AdminAuditLogDoc>;
  listAuditLogs(limit?: number): Promise<AdminAuditLogDoc[]>;

  createNotification(doc: NotificationDoc): Promise<NotificationDoc>;
  listNotifications(limit?: number): Promise<NotificationDoc[]>;
  markNotificationRead(id: string): Promise<void>;

  createSupportTicket(doc: SupportTicketDoc): Promise<SupportTicketDoc>;
  listSupportTickets(): Promise<SupportTicketDoc[]>;

  getDemoDataCounts(): Promise<DemoDataCounts>;
  clearDemoData(options: ClearDemoDataOptions): Promise<ClearDemoDataResult>;

  resetAllDataForTests?(): Promise<void>;
}

let cachedRepo: Repository | null = null;

export async function getRepository(): Promise<Repository> {
  if (cachedRepo) return cachedRepo;
  const { getStorageDriver } = await import("../env");
  const driver = getStorageDriver();
  if (driver === "mongo") {
    const { createMongoRepository } = await import("./mongo-store");
    cachedRepo = await createMongoRepository();
  } else {
    const { createMemoryRepository } = await import("./memory-store");
    cachedRepo = await createMemoryRepository();
  }
  return cachedRepo;
}

export function setRepositoryForTests(repo: Repository | null): void {
  cachedRepo = repo;
}
