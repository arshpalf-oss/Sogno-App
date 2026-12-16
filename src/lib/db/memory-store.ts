import fs from "fs";
import path from "path";
import { getEnv } from "../env";
import { deepClone, generateId } from "../utils";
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
import type { Repository } from "./repository";
import {
  DEMO_CATEGORY_IDS,
  DEMO_COUPON_IDS,
  DEMO_CUSTOMER_IDS,
  DEMO_EVENT_IDS,
  DEMO_NOTIFICATION_IDS,
  DEMO_ORDER_IDS,
  DEMO_PAYMENT_IDS,
  DEMO_PRODUCT_IDS,
  DEMO_STAFF_IDS,
  DEMO_VARIANT_IDS,
  DEMO_WA_IDS,
  type ClearDemoDataResult,
} from "./demo-ids";
import { buildSeedData } from "./seed-data";

interface MemoryDbState {
  storeSettings: StoreSettingsDoc;
  deliveryConfig: DeliveryConfigurationDoc;
  deliveryZones: DeliveryZoneDoc[];
  deliverySlots: DeliverySlotDoc[];
  adminUsers: AdminUserDoc[];
  staffUsers: StaffUserDoc[];
  customers: CustomerDoc[];
  addresses: AddressDoc[];
  categories: CategoryDoc[];
  products: ProductDoc[];
  variants: ProductVariantDoc[];
  inventory: InventoryDoc[];
  coupons: CouponDoc[];
  couponRedemptions: CouponRedemptionDoc[];
  orders: OrderDoc[];
  paymentRecords: PaymentRecordDoc[];
  paymentProofs: PaymentProofDoc[];
  orderEvents: OrderEventDoc[];
  deliveryAssignments: DeliveryAssignmentDoc[];
  whatsappLogs: WhatsAppMessageLogDoc[];
  auditLogs: AdminAuditLogDoc[];
  notifications: NotificationDoc[];
  supportTickets: SupportTicketDoc[];
}

function buildInitialState(includeSampleOrders: boolean): MemoryDbState {
  const seed = buildSeedData({ includeSampleOrders });
  return {
    ...seed,
    addresses: [],
    couponRedemptions: [],
    paymentProofs: [],
    deliveryAssignments: [],
    auditLogs: [],
    notifications: includeSampleOrders
      ? [
          {
            _id: "notif_demo1",
            type: "payment_proof_submitted",
            severity: "urgent",
            title: "Payment proof awaiting verification",
            message: `${seed.orders[0]?.orderNumber ?? "Demo order"} submitted UTR for manual UPI verification.`,
            entityType: "order",
            entityId: seed.orders[0]?._id,
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ]
      : [],
    supportTickets: [],
  };
}

export async function createMemoryRepository(options?: {
  persist?: boolean;
  includeSampleOrders?: boolean;
}): Promise<Repository> {
  const isTest = process.env.NODE_ENV === "test";
  const isVercel = Boolean(process.env.VERCEL);
  const persist = options?.persist ?? !isTest;
  const includeSampleOrders = options?.includeSampleOrders ?? !isTest;
  const defaultDbPath = isVercel
    ? path.join("/tmp", "sogno-local-db.json")
    : path.resolve(process.cwd(), ".sogno-local-db.json");
  const explicitDbPath = getEnv("SOGNO_DEMO_DB_PATH");
  const dbPath = explicitDbPath ? path.resolve(process.cwd(), explicitDbPath) : defaultDbPath;

  let state: MemoryDbState;

  if (persist && fs.existsSync(dbPath)) {
    try {
      state = JSON.parse(fs.readFileSync(dbPath, "utf8")) as MemoryDbState;
    } catch {
      state = buildInitialState(includeSampleOrders);
    }
  } else {
    state = buildInitialState(includeSampleOrders);
    if (persist) {
      try {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
        fs.writeFileSync(dbPath, JSON.stringify(state, null, 2), "utf8");
      } catch {
        // Read-only filesystem (e.g. serverless fallback): keep running in memory
      }
    }
  }

  function flush(): void {
    if (!persist) return;
    try {
      const tmp = `${dbPath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf8");
      fs.renameSync(tmp, dbPath);
    } catch {
      // Read-only filesystem (e.g. serverless fallback): keep in-memory state alive
    }
  }

  function upsertById<T extends { _id: string }>(arr: T[], doc: T): T {
    const copy = deepClone(doc);
    const idx = arr.findIndex((item) => item._id === copy._id);
    if (idx >= 0) {
      arr[idx] = copy;
    } else {
      arr.push(copy);
    }
    flush();
    return deepClone(copy);
  }

  return {
    driver: "memory",

    async getStoreSettings() {
      return deepClone(state.storeSettings);
    },
    async saveStoreSettings(doc) {
      state.storeSettings = deepClone(doc);
      flush();
      return deepClone(state.storeSettings);
    },
    async getDeliveryConfig() {
      return deepClone(state.deliveryConfig);
    },
    async saveDeliveryConfig(doc) {
      state.deliveryConfig = deepClone(doc);
      flush();
      return deepClone(state.deliveryConfig);
    },
    async listDeliveryZones() {
      return deepClone(state.deliveryZones);
    },
    async upsertDeliveryZone(doc) {
      return upsertById(state.deliveryZones, doc);
    },
    async deleteDeliveryZone(id) {
      state.deliveryZones = state.deliveryZones.filter((z) => z._id !== id);
      flush();
    },
    async listDeliverySlots() {
      return deepClone(state.deliverySlots).sort((a, b) => a.sortOrder - b.sortOrder);
    },
    async upsertDeliverySlot(doc) {
      return upsertById(state.deliverySlots, doc);
    },
    async deleteDeliverySlot(id) {
      state.deliverySlots = state.deliverySlots.filter((s) => s._id !== id);
      flush();
    },
    async atomicReserveSlot(slotId, dateKey) {
      // Synchronous check-and-increment ensures zero race conditions in Node event loop
      const slot = state.deliverySlots.find((s) => s._id === slotId && s.isActive);
      if (!slot) return false;
      if (slot.blackoutDates.includes(dateKey)) return false;
      const booked = slot.bookedByDate[dateKey] ?? 0;
      if (booked >= slot.maxOrders) return false;
      slot.bookedByDate[dateKey] = booked + 1;
      slot.updatedAt = new Date().toISOString();
      flush();
      return true;
    },
    async atomicReleaseSlot(slotId, dateKey) {
      const slot = state.deliverySlots.find((s) => s._id === slotId);
      if (!slot) return;
      const booked = slot.bookedByDate[dateKey] ?? 0;
      if (booked > 0) {
        slot.bookedByDate[dateKey] = booked - 1;
        slot.updatedAt = new Date().toISOString();
        flush();
      }
    },

    async findAdminByEmail(email) {
      const found = state.adminUsers.find(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );
      return found ? deepClone(found) : null;
    },
    async findAdminById(id) {
      const found = state.adminUsers.find((u) => u._id === id);
      return found ? deepClone(found) : null;
    },
    async listAdminUsers() {
      return deepClone(state.adminUsers);
    },
    async upsertAdminUser(doc) {
      return upsertById(state.adminUsers, doc);
    },
    async findStaffByEmail(email) {
      const found = state.staffUsers.find(
        (u) => u.email.toLowerCase() === email.toLowerCase()
      );
      return found ? deepClone(found) : null;
    },
    async findStaffById(id) {
      const found = state.staffUsers.find((u) => u._id === id);
      return found ? deepClone(found) : null;
    },
    async listStaffUsers() {
      return deepClone(state.staffUsers);
    },
    async upsertStaffUser(doc) {
      return upsertById(state.staffUsers, doc);
    },

    async findCustomerByPhone(normalizedPhone) {
      const found = state.customers.find((c) => c.normalizedPhone === normalizedPhone);
      return found ? deepClone(found) : null;
    },
    async upsertCustomer(doc) {
      return upsertById(state.customers, doc);
    },
    async listCustomers() {
      return deepClone(state.customers).sort((a, b) =>
        (b.lastOrderAt ?? "").localeCompare(a.lastOrderAt ?? "")
      );
    },
    async upsertAddress(doc) {
      return upsertById(state.addresses, doc);
    },

    async listCategories() {
      return deepClone(state.categories).sort((a, b) => a.sortOrder - b.sortOrder);
    },
    async upsertCategory(doc) {
      return upsertById(state.categories, doc);
    },
    async deleteCategory(id) {
      state.categories = state.categories.filter((c) => c._id !== id);
      flush();
    },
    async listProducts() {
      return deepClone(state.products).sort((a, b) => a.sortOrder - b.sortOrder);
    },
    async findProductById(id) {
      const found = state.products.find((p) => p._id === id);
      return found ? deepClone(found) : null;
    },
    async upsertProduct(doc) {
      return upsertById(state.products, doc);
    },
    async listVariants(productId) {
      const list = productId
        ? state.variants.filter((v) => v.productId === productId)
        : state.variants;
      return deepClone(list).sort((a, b) => a.sortOrder - b.sortOrder);
    },
    async findVariantById(id) {
      const found = state.variants.find((v) => v._id === id);
      return found ? deepClone(found) : null;
    },
    async upsertVariant(doc) {
      return upsertById(state.variants, doc);
    },
    async listInventory(dateKey) {
      const list = dateKey
        ? state.inventory.filter((i) => i.dateKey === dateKey)
        : state.inventory;
      return deepClone(list);
    },
    async getOrInitInventory(params) {
      const key = `${params.productId}:${params.variantId}:${params.scope}:${params.dateKey}:${params.slotId}`;
      let found = state.inventory.find((i) => i.key === key);
      if (!found) {
        found = {
          _id: generateId("inv"),
          key,
          productId: params.productId,
          variantId: params.variantId,
          scope: params.scope,
          dateKey: params.dateKey,
          slotId: params.slotId,
          totalCapacity: params.defaultCapacity,
          reservedCount: 0,
          committedCount: 0,
          lowStockThreshold: 4,
          updatedAt: new Date().toISOString(),
        };
        state.inventory.push(found);
        flush();
      }
      return deepClone(found);
    },
    async upsertInventory(doc) {
      return upsertById(state.inventory, doc);
    },
    async atomicReserveInventory(key, quantity) {
      const inv = state.inventory.find((i) => i.key === key);
      if (!inv) return false;
      if (inv.totalCapacity !== null) {
        const available = inv.totalCapacity - inv.reservedCount - inv.committedCount;
        if (available < quantity) return false;
      }
      inv.reservedCount += quantity;
      inv.updatedAt = new Date().toISOString();
      flush();
      return true;
    },
    async atomicReleaseReservedInventory(key, quantity) {
      const inv = state.inventory.find((i) => i.key === key);
      if (!inv) return;
      inv.reservedCount = Math.max(0, inv.reservedCount - quantity);
      inv.updatedAt = new Date().toISOString();
      flush();
    },
    async atomicCommitReservedInventory(key, quantity) {
      const inv = state.inventory.find((i) => i.key === key);
      if (!inv) return;
      const move = Math.min(inv.reservedCount, quantity);
      inv.reservedCount -= move;
      inv.committedCount += move;
      inv.updatedAt = new Date().toISOString();
      flush();
    },
    async atomicCommitDirectInventory(key, quantity) {
      const inv = state.inventory.find((i) => i.key === key);
      if (!inv) return false;
      if (inv.totalCapacity !== null) {
        const available = inv.totalCapacity - inv.reservedCount - inv.committedCount;
        if (available < quantity) return false;
      }
      inv.committedCount += quantity;
      inv.updatedAt = new Date().toISOString();
      flush();
      return true;
    },
    async atomicReleaseCommittedInventory(key, quantity) {
      const inv = state.inventory.find((i) => i.key === key);
      if (!inv) return;
      inv.committedCount = Math.max(0, inv.committedCount - quantity);
      inv.updatedAt = new Date().toISOString();
      flush();
    },

    async listCoupons() {
      return deepClone(state.coupons);
    },
    async findCouponByCode(code) {
      const upper = code.trim().toUpperCase();
      const found = state.coupons.find((c) => c.code.toUpperCase() === upper);
      return found ? deepClone(found) : null;
    },
    async upsertCoupon(doc) {
      return upsertById(state.coupons, doc);
    },
    async countCustomerCouponRedemptions(couponId, normalizedPhone) {
      return state.couponRedemptions.filter(
        (r) =>
          r.couponId === couponId &&
          r.normalizedPhone === normalizedPhone &&
          !r.released
      ).length;
    },
    async atomicIncrementCouponUsed(couponId) {
      const c = state.coupons.find((x) => x._id === couponId);
      if (!c || !c.isActive) return false;
      if (c.usageLimit !== null && c.usedCount >= c.usageLimit) return false;
      c.usedCount += 1;
      c.updatedAt = new Date().toISOString();
      flush();
      return true;
    },
    async atomicDecrementCouponUsed(couponId) {
      const c = state.coupons.find((x) => x._id === couponId);
      if (!c) return;
      c.usedCount = Math.max(0, c.usedCount - 1);
      c.updatedAt = new Date().toISOString();
      flush();
    },
    async createCouponRedemption(doc) {
      state.couponRedemptions.push(deepClone(doc));
      flush();
    },
    async releaseCouponRedemptionByOrder(orderId) {
      const r = state.couponRedemptions.find((x) => x.orderId === orderId && !x.released);
      if (!r) return null;
      r.released = true;
      flush();
      return deepClone(r);
    },
    async listCouponRedemptions(couponId) {
      const list = couponId
        ? state.couponRedemptions.filter((r) => r.couponId === couponId)
        : state.couponRedemptions;
      return deepClone(list);
    },

    async createOrder(doc) {
      if (state.orders.some((o) => o.orderNumber === doc.orderNumber)) {
        throw new Error(`Duplicate orderNumber: ${doc.orderNumber}`);
      }
      if (doc.idempotencyKey && state.orders.some((o) => o.idempotencyKey === doc.idempotencyKey)) {
        throw new Error(`Duplicate idempotencyKey: ${doc.idempotencyKey}`);
      }
      const copy = deepClone(doc);
      state.orders.push(copy);
      flush();
      return deepClone(copy);
    },
    async findOrderById(id) {
      const found = state.orders.find((o) => o._id === id);
      return found ? deepClone(found) : null;
    },
    async findOrderByNumber(orderNumber) {
      const upper = orderNumber.trim().toUpperCase();
      const found = state.orders.find((o) => o.orderNumber.toUpperCase() === upper);
      return found ? deepClone(found) : null;
    },
    async findOrderByIdempotencyKey(key) {
      const found = state.orders.find((o) => o.idempotencyKey === key);
      return found ? deepClone(found) : null;
    },
    async updateOrder(doc) {
      return upsertById(state.orders, doc);
    },
    async listOrders(filters) {
      let list = deepClone(state.orders);
      if (filters?.orderStatus) {
        const statuses = filters.orderStatus.split(",");
        list = list.filter((o) => statuses.includes(o.orderStatus));
      }
      if (filters?.paymentStatus) {
        const pStatuses = filters.paymentStatus.split(",");
        list = list.filter((o) => pStatuses.includes(o.paymentStatus));
      }
      if (filters?.fulfillmentType) {
        list = list.filter((o) => o.fulfillmentType === filters.fulfillmentType);
      }
      if (filters?.dateFrom) {
        list = list.filter((o) => o.createdAt >= filters.dateFrom!);
      }
      if (filters?.dateTo) {
        list = list.filter((o) => o.createdAt <= filters.dateTo!);
      }
      if (filters?.search) {
        const q = filters.search.trim().toLowerCase();
        list = list.filter(
          (o) =>
            o.orderNumber.toLowerCase().includes(q) ||
            o.customerSnapshot.name.toLowerCase().includes(q) ||
            o.customerSnapshot.phone.toLowerCase().includes(q) ||
            (o.addressSnapshot?.locality ?? "").toLowerCase().includes(q) ||
            (o.latestUtrNumber ?? "").toLowerCase().includes(q)
        );
      }
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (filters?.limit) {
        list = list.slice(0, filters.limit);
      }
      return list;
    },
    async listOrdersByPhone(normalizedPhone) {
      return deepClone(
        state.orders.filter((o) => o.customerSnapshot.phone === normalizedPhone)
      ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    async createPaymentRecord(doc) {
      const copy = deepClone(doc);
      state.paymentRecords.push(copy);
      flush();
      return deepClone(copy);
    },
    async listPaymentRecords(orderId) {
      const list = orderId
        ? state.paymentRecords.filter((p) => p.orderId === orderId)
        : state.paymentRecords;
      return deepClone(list).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async createPaymentProof(doc) {
      const copy = deepClone(doc);
      state.paymentProofs.push(copy);
      flush();
      return deepClone(copy);
    },
    async findPaymentProofById(id) {
      const found = state.paymentProofs.find((p) => p._id === id);
      return found ? deepClone(found) : null;
    },
    async listPaymentProofsByOrder(orderId) {
      return deepClone(state.paymentProofs.filter((p) => p.orderId === orderId)).sort(
        (a, b) => b.uploadedAt.localeCompare(a.uploadedAt)
      );
    },

    async createOrderEvent(doc) {
      const copy = deepClone(doc);
      state.orderEvents.push(copy);
      flush();
      return deepClone(copy);
    },
    async listOrderEvents(orderId) {
      return deepClone(state.orderEvents.filter((e) => e.orderId === orderId)).sort(
        (a, b) => a.createdAt.localeCompare(b.createdAt)
      );
    },
    async createDeliveryAssignment(doc) {
      const copy = deepClone(doc);
      state.deliveryAssignments.push(copy);
      flush();
      return deepClone(copy);
    },
    async listDeliveryAssignments(orderId) {
      const list = orderId
        ? state.deliveryAssignments.filter((d) => d.orderId === orderId)
        : state.deliveryAssignments;
      return deepClone(list).sort((a, b) => b.assignedAt.localeCompare(a.assignedAt));
    },

    async createWhatsAppLog(doc) {
      const copy = deepClone(doc);
      state.whatsappLogs.push(copy);
      flush();
      return deepClone(copy);
    },
    async findWhatsAppLogByProviderId(providerMessageId) {
      const found = state.whatsappLogs.find((l) => l.providerMessageId === providerMessageId);
      return found ? deepClone(found) : null;
    },
    async findWhatsAppLogByWebhookEventId(webhookEventId) {
      const found = state.whatsappLogs.find((l) => l.webhookEventId === webhookEventId);
      return found ? deepClone(found) : null;
    },
    async updateWhatsAppLog(doc) {
      return upsertById(state.whatsappLogs, doc);
    },
    async listWhatsAppLogs(orderId, limit = 200) {
      const list = orderId
        ? state.whatsappLogs.filter((l) => l.orderId === orderId)
        : state.whatsappLogs;
      return deepClone(list)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    },

    async createAuditLog(doc) {
      const copy = deepClone(doc);
      state.auditLogs.push(copy);
      flush();
      return deepClone(copy);
    },
    async listAuditLogs(limit = 300) {
      return deepClone(state.auditLogs)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    },

    async createNotification(doc) {
      const copy = deepClone(doc);
      state.notifications.push(copy);
      flush();
      return deepClone(copy);
    },
    async listNotifications(limit = 50) {
      return deepClone(state.notifications)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    },
    async markNotificationRead(id) {
      const n = state.notifications.find((x) => x._id === id);
      if (n) {
        n.isRead = true;
        flush();
      }
    },

    async createSupportTicket(doc) {
      const copy = deepClone(doc);
      state.supportTickets.push(copy);
      flush();
      return deepClone(copy);
    },
    async listSupportTickets() {
      return deepClone(state.supportTickets).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    },

    async getDemoDataCounts() {
      return {
        demoOrders: state.orders.filter((o) =>
          (DEMO_ORDER_IDS as readonly string[]).includes(o._id)
        ).length,
        demoStaff: state.staffUsers.filter((s) =>
          (DEMO_STAFF_IDS as readonly string[]).includes(s._id)
        ).length,
        demoCatalogProducts: state.products.filter((p) =>
          (DEMO_PRODUCT_IDS as readonly string[]).includes(p._id)
        ).length,
        demoCoupons: state.coupons.filter((c) =>
          (DEMO_COUPON_IDS as readonly string[]).includes(c._id)
        ).length,
        totalOrders: state.orders.length,
        totalCustomers: state.customers.length,
        totalNotifications: state.notifications.length,
        totalWhatsAppLogs: state.whatsappLogs.length,
      };
    },

    async clearDemoData(options) {
      const result: ClearDemoDataResult = {
        deletedOrders: 0,
        deletedCustomers: 0,
        deletedPayments: 0,
        deletedNotifications: 0,
        deletedWhatsAppLogs: 0,
        deletedStaff: 0,
        deletedCategories: 0,
        deletedProducts: 0,
        deletedVariants: 0,
        deletedInventory: 0,
        deletedCoupons: 0,
      };

      if (options.clearAllOrders) {
        result.deletedOrders = state.orders.length;
        result.deletedCustomers = state.customers.length;
        result.deletedPayments = state.paymentRecords.length;
        result.deletedNotifications = state.notifications.length;
        result.deletedWhatsAppLogs = state.whatsappLogs.length;

        state.orders = [];
        state.customers = [];
        state.addresses = [];
        state.paymentRecords = [];
        state.paymentProofs = [];
        state.orderEvents = [];
        state.deliveryAssignments = [];
        state.whatsappLogs = [];
        state.couponRedemptions = [];
        state.notifications = [];
        state.supportTickets = [];
        for (const s of state.deliverySlots) s.bookedByDate = {};
        for (const c of state.coupons) c.usedCount = 0;
        for (const inv of state.inventory) {
          inv.reservedCount = 0;
          inv.committedCount = 0;
        }
      } else if (options.clearSampleOrders) {
        const orderIdSet = new Set<string>(DEMO_ORDER_IDS);
        const custIdSet = new Set<string>(DEMO_CUSTOMER_IDS);
        const payIdSet = new Set<string>(DEMO_PAYMENT_IDS);
        const evtIdSet = new Set<string>(DEMO_EVENT_IDS);
        const waIdSet = new Set<string>(DEMO_WA_IDS);
        const notifIdSet = new Set<string>(DEMO_NOTIFICATION_IDS);

        for (const ord of state.orders) {
          if (orderIdSet.has(ord._id)) {
            if (ord.inventoryState === "reserved") {
              for (const item of ord.itemsSnapshot) {
                const inv = state.inventory.find(
                  (i) =>
                    i.productId === item.productId &&
                    i.variantId === item.variantId &&
                    i.dateKey === ord.slotSnapshot.dateKey
                );
                if (inv) inv.reservedCount = Math.max(0, inv.reservedCount - item.quantity);
              }
            }
            if (ord.slotReserved && ord.slotSnapshot.slotId) {
              const slot = state.deliverySlots.find((s) => s._id === ord.slotSnapshot.slotId);
              if (slot && (slot.bookedByDate[ord.slotSnapshot.dateKey] ?? 0) > 0) {
                slot.bookedByDate[ord.slotSnapshot.dateKey] -= 1;
              }
            }
          }
        }

        const prevOrders = state.orders.length;
        state.orders = state.orders.filter((o) => !orderIdSet.has(o._id));
        result.deletedOrders = prevOrders - state.orders.length;

        const prevCust = state.customers.length;
        state.customers = state.customers.filter((c) => !custIdSet.has(c._id));
        result.deletedCustomers = prevCust - state.customers.length;
        state.addresses = state.addresses.filter((a) => !custIdSet.has(a.customerId));

        const prevPay = state.paymentRecords.length;
        state.paymentRecords = state.paymentRecords.filter(
          (p) => !payIdSet.has(p._id) && !orderIdSet.has(p.orderId)
        );
        result.deletedPayments = prevPay - state.paymentRecords.length;
        state.paymentProofs = state.paymentProofs.filter((p) => !orderIdSet.has(p.orderId));
        state.orderEvents = state.orderEvents.filter(
          (e) => !evtIdSet.has(e._id) && !orderIdSet.has(e.orderId)
        );
        state.deliveryAssignments = state.deliveryAssignments.filter(
          (d) => !orderIdSet.has(d.orderId)
        );
        state.couponRedemptions = state.couponRedemptions.filter(
          (r) => !orderIdSet.has(r.orderId)
        );

        const prevWa = state.whatsappLogs.length;
        state.whatsappLogs = state.whatsappLogs.filter(
          (w) => !waIdSet.has(w._id) && (!w.orderId || !orderIdSet.has(w.orderId))
        );
        result.deletedWhatsAppLogs = prevWa - state.whatsappLogs.length;

        const prevNotif = state.notifications.length;
        state.notifications = state.notifications.filter(
          (n) => !notifIdSet.has(n._id) && !(n.entityType === "order" && n.entityId && orderIdSet.has(n.entityId))
        );
        result.deletedNotifications = prevNotif - state.notifications.length;
      }

      if (options.clearDemoStaff) {
        const staffSet = new Set<string>(DEMO_STAFF_IDS);
        const prev = state.staffUsers.length;
        state.staffUsers = state.staffUsers.filter((s) => !staffSet.has(s._id));
        result.deletedStaff = prev - state.staffUsers.length;
      }

      if (options.clearDemoCatalog) {
        const catSet = new Set<string>(DEMO_CATEGORY_IDS);
        const prodSet = new Set<string>(DEMO_PRODUCT_IDS);
        const varSet = new Set<string>(DEMO_VARIANT_IDS);
        const cpnSet = new Set<string>(DEMO_COUPON_IDS);

        const prevCat = state.categories.length;
        state.categories = state.categories.filter((c) => !catSet.has(c._id));
        result.deletedCategories = prevCat - state.categories.length;

        const prevProd = state.products.length;
        state.products = state.products.filter((p) => !prodSet.has(p._id));
        result.deletedProducts = prevProd - state.products.length;

        const prevVar = state.variants.length;
        state.variants = state.variants.filter((v) => !varSet.has(v._id));
        result.deletedVariants = prevVar - state.variants.length;

        const prevInv = state.inventory.length;
        state.inventory = state.inventory.filter(
          (i) => !prodSet.has(i.productId) && !varSet.has(i.variantId)
        );
        result.deletedInventory = prevInv - state.inventory.length;

        const prevCpn = state.coupons.length;
        state.coupons = state.coupons.filter((c) => !cpnSet.has(c._id));
        result.deletedCoupons = prevCpn - state.coupons.length;
        state.couponRedemptions = state.couponRedemptions.filter((r) => !cpnSet.has(r.couponId));
      }

      flush();
      return result;
    },

    async resetAllDataForTests() {
      state = buildInitialState(false);
    },
  };
}
