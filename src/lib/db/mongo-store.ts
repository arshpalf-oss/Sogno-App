import { generateId } from "../utils";
import { connectMongo } from "./mongoose";
import {
  AddressModel,
  AdminAuditLogModel,
  AdminUserModel,
  CategoryModel,
  CouponModel,
  CouponRedemptionModel,
  CustomerModel,
  DeliveryAssignmentModel,
  DeliveryConfigurationModel,
  DeliverySlotModel,
  DeliveryZoneModel,
  InventoryModel,
  NotificationModel,
  OrderEventModel,
  OrderModel,
  PaymentProofModel,
  PaymentRecordModel,
  ProductModel,
  ProductVariantModel,
  StaffUserModel,
  StoreSettingsModel,
  SupportTicketModel,
  WhatsAppMessageLogModel,
} from "./models";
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

function plain<T>(doc: T): T {
  return JSON.parse(JSON.stringify(doc)) as T;
}

/**
 * Strips Mongoose-managed timestamp fields so $set / $setOnInsert never
 * conflict with `timestamps: true` (MongoServerError code 40).
 */
function stripTimestamps<T extends object>(doc: T): Record<string, unknown> {
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy.createdAt;
  delete copy.updatedAt;
  delete copy.__v;
  return copy;
}

function isDuplicateKeyError(err: unknown): boolean {
  return Boolean(
    err && typeof err === "object" && "code" in err && (err as { code?: number }).code === 11000
  );
}

export async function createMongoRepository(): Promise<Repository> {
  await connectMongo();

  return {
    driver: "mongo",

    async getStoreSettings() {
      const found = await StoreSettingsModel.findOne({ key: "default" }).lean();
      if (found) return plain(found);
      const seed = buildSeedData();
      try {
        await StoreSettingsModel.updateOne(
          { key: "default" },
          { $setOnInsert: stripTimestamps(seed.storeSettings) },
          { upsert: true }
        );
      } catch (err) {
        if (!isDuplicateKeyError(err)) throw err;
      }
      const after = await StoreSettingsModel.findOne({ key: "default" }).lean();
      return plain(after ?? seed.storeSettings);
    },
    async saveStoreSettings(doc) {
      await StoreSettingsModel.updateOne(
        { _id: doc._id },
        { $set: stripTimestamps(doc) },
        { upsert: true }
      );
      return plain(doc);
    },
    async getDeliveryConfig() {
      const found = await DeliveryConfigurationModel.findOne({ key: "default" }).lean();
      if (found) return plain(found);
      const seed = buildSeedData();
      try {
        await DeliveryConfigurationModel.updateOne(
          { key: "default" },
          { $setOnInsert: stripTimestamps(seed.deliveryConfig) },
          { upsert: true }
        );
      } catch (err) {
        if (!isDuplicateKeyError(err)) throw err;
      }
      const after = await DeliveryConfigurationModel.findOne({ key: "default" }).lean();
      return plain(after ?? seed.deliveryConfig);
    },
    async saveDeliveryConfig(doc) {
      await DeliveryConfigurationModel.updateOne(
        { _id: doc._id },
        { $set: stripTimestamps(doc) },
        { upsert: true }
      );
      return plain(doc);
    },
    async listDeliveryZones() {
      return plain(await DeliveryZoneModel.find().lean());
    },
    async upsertDeliveryZone(doc) {
      await DeliveryZoneModel.updateOne(
        { _id: doc._id },
        { $set: stripTimestamps(doc) },
        { upsert: true }
      );
      return plain(doc);
    },
    async deleteDeliveryZone(id) {
      await DeliveryZoneModel.deleteOne({ _id: id });
    },
    async listDeliverySlots() {
      return plain(await DeliverySlotModel.find().sort({ sortOrder: 1 }).lean());
    },
    async upsertDeliverySlot(doc) {
      await DeliverySlotModel.updateOne(
        { _id: doc._id },
        { $set: stripTimestamps(doc) },
        { upsert: true }
      );
      return plain(doc);
    },
    async deleteDeliverySlot(id) {
      await DeliverySlotModel.deleteOne({ _id: id });
    },
    async atomicReserveSlot(slotId, dateKey) {
      const field = `bookedByDate.${dateKey}`;
      const res = await DeliverySlotModel.findOneAndUpdate(
        {
          _id: slotId,
          isActive: true,
          blackoutDates: { $ne: dateKey },
          $expr: {
            $lt: [{ $ifNull: [`$bookedByDate.${dateKey}`, 0] }, "$maxOrders"],
          },
        },
        { $inc: { [field]: 1 } },
        { new: true }
      ).lean();
      return Boolean(res);
    },
    async atomicReleaseSlot(slotId, dateKey) {
      const field = `bookedByDate.${dateKey}`;
      await DeliverySlotModel.updateOne(
        { _id: slotId, [field]: { $gt: 0 } },
        { $inc: { [field]: -1 } }
      );
    },

    async findAdminByEmail(email) {
      const found = await AdminUserModel.findOne({ email: email.toLowerCase() }).lean();
      return found ? plain(found) : null;
    },
    async findAdminById(id) {
      const found = await AdminUserModel.findById(id).lean();
      return found ? plain(found) : null;
    },
    async listAdminUsers() {
      return plain(await AdminUserModel.find().lean());
    },
    async upsertAdminUser(doc) {
      await AdminUserModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async findStaffByEmail(email) {
      const found = await StaffUserModel.findOne({ email: email.toLowerCase() }).lean();
      return found ? plain(found) : null;
    },
    async findStaffById(id) {
      const found = await StaffUserModel.findById(id).lean();
      return found ? plain(found) : null;
    },
    async listStaffUsers() {
      return plain(await StaffUserModel.find().lean());
    },
    async upsertStaffUser(doc) {
      await StaffUserModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },

    async findCustomerByPhone(normalizedPhone) {
      const found = await CustomerModel.findOne({ normalizedPhone }).lean();
      return found ? plain(found) : null;
    },
    async upsertCustomer(doc) {
      await CustomerModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async listCustomers() {
      return plain(await CustomerModel.find().sort({ lastOrderAt: -1 }).lean());
    },
    async upsertAddress(doc) {
      await AddressModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },

    async listCategories() {
      return plain(await CategoryModel.find().sort({ sortOrder: 1 }).lean());
    },
    async upsertCategory(doc) {
      await CategoryModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async deleteCategory(id) {
      await CategoryModel.deleteOne({ _id: id });
    },
    async listProducts() {
      return plain(await ProductModel.find().sort({ sortOrder: 1 }).lean());
    },
    async findProductById(id) {
      const found = await ProductModel.findById(id).lean();
      return found ? plain(found) : null;
    },
    async upsertProduct(doc) {
      await ProductModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async listVariants(productId) {
      const filter = productId ? { productId } : {};
      return plain(await ProductVariantModel.find(filter).sort({ sortOrder: 1 }).lean());
    },
    async findVariantById(id) {
      const found = await ProductVariantModel.findById(id).lean();
      return found ? plain(found) : null;
    },
    async upsertVariant(doc) {
      await ProductVariantModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async listInventory(dateKey) {
      const filter = dateKey ? { dateKey } : {};
      return plain(await InventoryModel.find(filter).lean());
    },
    async getOrInitInventory(params) {
      const key = `${params.productId}:${params.variantId}:${params.scope}:${params.dateKey}:${params.slotId}`;
      const doc = {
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
      };
      const found = await InventoryModel.findOneAndUpdate(
        { key },
        { $setOnInsert: doc },
        { upsert: true, new: true }
      ).lean();
      return plain(found);
    },
    async upsertInventory(doc) {
      await InventoryModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async atomicReserveInventory(key, quantity) {
      const res = await InventoryModel.findOneAndUpdate(
        {
          key,
          $or: [
            { totalCapacity: null },
            {
              $expr: {
                $gte: [
                  { $subtract: ["$totalCapacity", { $add: ["$reservedCount", "$committedCount"] }] },
                  quantity,
                ],
              },
            },
          ],
        },
        { $inc: { reservedCount: quantity } },
        { new: true }
      ).lean();
      return Boolean(res);
    },
    async atomicReleaseReservedInventory(key, quantity) {
      await InventoryModel.updateOne(
        { key, reservedCount: { $gte: quantity } },
        { $inc: { reservedCount: -quantity } }
      );
    },
    async atomicCommitReservedInventory(key, quantity) {
      await InventoryModel.updateOne(
        { key, reservedCount: { $gte: quantity } },
        { $inc: { reservedCount: -quantity, committedCount: quantity } }
      );
    },
    async atomicCommitDirectInventory(key, quantity) {
      const res = await InventoryModel.findOneAndUpdate(
        {
          key,
          $or: [
            { totalCapacity: null },
            {
              $expr: {
                $gte: [
                  { $subtract: ["$totalCapacity", { $add: ["$reservedCount", "$committedCount"] }] },
                  quantity,
                ],
              },
            },
          ],
        },
        { $inc: { committedCount: quantity } },
        { new: true }
      ).lean();
      return Boolean(res);
    },
    async atomicReleaseCommittedInventory(key, quantity) {
      await InventoryModel.updateOne(
        { key, committedCount: { $gte: quantity } },
        { $inc: { committedCount: -quantity } }
      );
    },

    async listCoupons() {
      return plain(await CouponModel.find().lean());
    },
    async findCouponByCode(code) {
      const found = await CouponModel.findOne({ code: code.trim().toUpperCase() }).lean();
      return found ? plain(found) : null;
    },
    async upsertCoupon(doc) {
      await CouponModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) }, { upsert: true });
      return plain(doc);
    },
    async countCustomerCouponRedemptions(couponId, normalizedPhone) {
      return CouponRedemptionModel.countDocuments({
        couponId,
        normalizedPhone,
        released: false,
      });
    },
    async atomicIncrementCouponUsed(couponId) {
      const res = await CouponModel.findOneAndUpdate(
        {
          _id: couponId,
          isActive: true,
          $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }],
        },
        { $inc: { usedCount: 1 } },
        { new: true }
      ).lean();
      return Boolean(res);
    },
    async atomicDecrementCouponUsed(couponId) {
      await CouponModel.updateOne(
        { _id: couponId, usedCount: { $gt: 0 } },
        { $inc: { usedCount: -1 } }
      );
    },
    async createCouponRedemption(doc) {
      await CouponRedemptionModel.create(doc);
    },
    async releaseCouponRedemptionByOrder(orderId) {
      const res = await CouponRedemptionModel.findOneAndUpdate(
        { orderId, released: false },
        { $set: { released: true } },
        { new: true }
      ).lean();
      return res ? plain(res) : null;
    },
    async listCouponRedemptions(couponId) {
      const filter = couponId ? { couponId } : {};
      return plain(await CouponRedemptionModel.find(filter).lean());
    },

    async createOrder(doc) {
      const created = await OrderModel.create(doc);
      return plain(created.toObject());
    },
    async findOrderById(id) {
      const found = await OrderModel.findById(id).lean();
      return found ? plain(found) : null;
    },
    async findOrderByNumber(orderNumber) {
      const found = await OrderModel.findOne({ orderNumber: orderNumber.trim().toUpperCase() }).lean();
      return found ? plain(found) : null;
    },
    async findOrderByIdempotencyKey(key) {
      const found = await OrderModel.findOne({ idempotencyKey: key }).lean();
      return found ? plain(found) : null;
    },
    async updateOrder(doc) {
      await OrderModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) });
      return plain(doc);
    },
    async listOrders(filters) {
      const q: Record<string, unknown> = {};
      if (filters?.orderStatus) q.orderStatus = { $in: filters.orderStatus.split(",") };
      if (filters?.paymentStatus) q.paymentStatus = { $in: filters.paymentStatus.split(",") };
      if (filters?.fulfillmentType) q.fulfillmentType = filters.fulfillmentType;
      if (filters?.dateFrom || filters?.dateTo) {
        const range: Record<string, Date> = {};
        if (filters.dateFrom) range.$gte = new Date(filters.dateFrom);
        if (filters.dateTo) range.$lte = new Date(filters.dateTo);
        q.createdAt = range;
      }
      if (filters?.search) {
        const rx = new RegExp(filters.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
        q.$or = [
          { orderNumber: rx },
          { "customerSnapshot.name": rx },
          { "customerSnapshot.phone": rx },
          { "addressSnapshot.locality": rx },
          { latestUtrNumber: rx },
        ];
      }
      const query = OrderModel.find(q).sort({ createdAt: -1 });
      if (filters?.limit) query.limit(filters.limit);
      return plain(await query.lean());
    },
    async listOrdersByPhone(normalizedPhone) {
      return plain(
        await OrderModel.find({ "customerSnapshot.phone": normalizedPhone })
          .sort({ createdAt: -1 })
          .lean()
      );
    },

    async createPaymentRecord(doc) {
      await PaymentRecordModel.create(doc);
      return plain(doc);
    },
    async listPaymentRecords(orderId) {
      const filter = orderId ? { orderId } : {};
      return plain(await PaymentRecordModel.find(filter).sort({ createdAt: -1 }).lean());
    },
    async createPaymentProof(doc) {
      await PaymentProofModel.create(doc);
      return plain(doc);
    },
    async findPaymentProofById(id) {
      const found = await PaymentProofModel.findById(id).lean();
      return found ? plain(found) : null;
    },
    async listPaymentProofsByOrder(orderId) {
      return plain(
        await PaymentProofModel.find({ orderId }).sort({ uploadedAt: -1 }).lean()
      );
    },

    async createOrderEvent(doc) {
      await OrderEventModel.create(doc);
      return plain(doc);
    },
    async listOrderEvents(orderId) {
      return plain(await OrderEventModel.find({ orderId }).sort({ createdAt: 1 }).lean());
    },
    async createDeliveryAssignment(doc) {
      await DeliveryAssignmentModel.create(doc);
      return plain(doc);
    },
    async listDeliveryAssignments(orderId) {
      const filter = orderId ? { orderId } : {};
      return plain(
        await DeliveryAssignmentModel.find(filter).sort({ assignedAt: -1 }).lean()
      );
    },

    async createWhatsAppLog(doc) {
      await WhatsAppMessageLogModel.create(doc);
      return plain(doc);
    },
    async findWhatsAppLogByProviderId(providerMessageId) {
      const found = await WhatsAppMessageLogModel.findOne({ providerMessageId }).lean();
      return found ? plain(found) : null;
    },
    async findWhatsAppLogByWebhookEventId(webhookEventId) {
      const found = await WhatsAppMessageLogModel.findOne({ webhookEventId }).lean();
      return found ? plain(found) : null;
    },
    async updateWhatsAppLog(doc) {
      await WhatsAppMessageLogModel.updateOne({ _id: doc._id }, { $set: stripTimestamps(doc) });
      return plain(doc);
    },
    async listWhatsAppLogs(orderId, limit = 200) {
      const filter = orderId ? { orderId } : {};
      return plain(
        await WhatsAppMessageLogModel.find(filter)
          .sort({ createdAt: -1 })
          .limit(limit)
          .lean()
      );
    },

    async createAuditLog(doc) {
      await AdminAuditLogModel.create(doc);
      return plain(doc);
    },
    async listAuditLogs(limit = 300) {
      return plain(await AdminAuditLogModel.find().sort({ createdAt: -1 }).limit(limit).lean());
    },

    async createNotification(doc) {
      await NotificationModel.create(doc);
      return plain(doc);
    },
    async listNotifications(limit = 50) {
      return plain(await NotificationModel.find().sort({ createdAt: -1 }).limit(limit).lean());
    },
    async markNotificationRead(id) {
      await NotificationModel.updateOne({ _id: id }, { $set: { isRead: true } });
    },

    async createSupportTicket(doc) {
      await SupportTicketModel.create(doc);
      return plain(doc);
    },
    async listSupportTickets() {
      return plain(await SupportTicketModel.find().sort({ createdAt: -1 }).lean());
    },

    async getDemoDataCounts() {
      const [
        demoOrders,
        demoStaff,
        demoCatalogProducts,
        demoCoupons,
        totalOrders,
        totalCustomers,
        totalNotifications,
        totalWhatsAppLogs,
      ] = await Promise.all([
        OrderModel.countDocuments({ _id: { $in: [...DEMO_ORDER_IDS] } }),
        StaffUserModel.countDocuments({ _id: { $in: [...DEMO_STAFF_IDS] } }),
        ProductModel.countDocuments({ _id: { $in: [...DEMO_PRODUCT_IDS] } }),
        CouponModel.countDocuments({ _id: { $in: [...DEMO_COUPON_IDS] } }),
        OrderModel.countDocuments({}),
        CustomerModel.countDocuments({}),
        NotificationModel.countDocuments({}),
        WhatsAppMessageLogModel.countDocuments({}),
      ]);
      return {
        demoOrders,
        demoStaff,
        demoCatalogProducts,
        demoCoupons,
        totalOrders,
        totalCustomers,
        totalNotifications,
        totalWhatsAppLogs,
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
        const [ord, cust, pay, notif, wa] = await Promise.all([
          OrderModel.deleteMany({}),
          CustomerModel.deleteMany({}),
          PaymentRecordModel.deleteMany({}),
          NotificationModel.deleteMany({}),
          WhatsAppMessageLogModel.deleteMany({}),
          AddressModel.deleteMany({}),
          PaymentProofModel.deleteMany({}),
          OrderEventModel.deleteMany({}),
          DeliveryAssignmentModel.deleteMany({}),
          CouponRedemptionModel.deleteMany({}),
          SupportTicketModel.deleteMany({}),
          DeliverySlotModel.updateMany({}, { $set: { bookedByDate: {} } }),
          CouponModel.updateMany({}, { $set: { usedCount: 0 } }),
          InventoryModel.updateMany({}, { $set: { reservedCount: 0, committedCount: 0 } }),
        ]);
        result.deletedOrders = ord.deletedCount ?? 0;
        result.deletedCustomers = cust.deletedCount ?? 0;
        result.deletedPayments = pay.deletedCount ?? 0;
        result.deletedNotifications = notif.deletedCount ?? 0;
        result.deletedWhatsAppLogs = wa.deletedCount ?? 0;
      } else if (options.clearSampleOrders) {
        const demoOrders = await OrderModel.find({ _id: { $in: [...DEMO_ORDER_IDS] } }).lean();
        for (const ord of demoOrders) {
          if (ord.inventoryState === "reserved") {
            for (const item of ord.itemsSnapshot) {
              const inv = await InventoryModel.findOne({
                productId: item.productId,
                variantId: item.variantId,
                dateKey: ord.slotSnapshot.dateKey,
              }).lean();
              if (inv) {
                await InventoryModel.updateOne(
                  { _id: inv._id },
                  { $set: { reservedCount: Math.max(0, (inv.reservedCount ?? 0) - item.quantity) } }
                );
              }
            }
          }
          if (ord.slotReserved && ord.slotSnapshot.slotId) {
            const slot = await DeliverySlotModel.findById(ord.slotSnapshot.slotId).lean();
            const currentBooked = slot?.bookedByDate?.[ord.slotSnapshot.dateKey] ?? 0;
            if (currentBooked > 0) {
              await DeliverySlotModel.updateOne(
                { _id: ord.slotSnapshot.slotId },
                { $set: { [`bookedByDate.${ord.slotSnapshot.dateKey}`]: currentBooked - 1 } }
              );
            }
          }
        }

        const [ordRes, custRes, payRes, waRes, notifRes] = await Promise.all([
          OrderModel.deleteMany({ _id: { $in: [...DEMO_ORDER_IDS] } }),
          CustomerModel.deleteMany({ _id: { $in: [...DEMO_CUSTOMER_IDS] } }),
          PaymentRecordModel.deleteMany({
            $or: [{ _id: { $in: [...DEMO_PAYMENT_IDS] } }, { orderId: { $in: [...DEMO_ORDER_IDS] } }],
          }),
          WhatsAppMessageLogModel.deleteMany({
            $or: [{ _id: { $in: [...DEMO_WA_IDS] } }, { orderId: { $in: [...DEMO_ORDER_IDS] } }],
          }),
          NotificationModel.deleteMany({
            $or: [
              { _id: { $in: [...DEMO_NOTIFICATION_IDS] } },
              { entityType: "order", entityId: { $in: [...DEMO_ORDER_IDS] } },
            ],
          }),
          AddressModel.deleteMany({ customerId: { $in: [...DEMO_CUSTOMER_IDS] } }),
          PaymentProofModel.deleteMany({ orderId: { $in: [...DEMO_ORDER_IDS] } }),
          OrderEventModel.deleteMany({
            $or: [{ _id: { $in: [...DEMO_EVENT_IDS] } }, { orderId: { $in: [...DEMO_ORDER_IDS] } }],
          }),
          DeliveryAssignmentModel.deleteMany({ orderId: { $in: [...DEMO_ORDER_IDS] } }),
          CouponRedemptionModel.deleteMany({ orderId: { $in: [...DEMO_ORDER_IDS] } }),
        ]);
        result.deletedOrders = ordRes.deletedCount ?? 0;
        result.deletedCustomers = custRes.deletedCount ?? 0;
        result.deletedPayments = payRes.deletedCount ?? 0;
        result.deletedWhatsAppLogs = waRes.deletedCount ?? 0;
        result.deletedNotifications = notifRes.deletedCount ?? 0;
      }

      if (options.clearDemoStaff) {
        const staffRes = await StaffUserModel.deleteMany({ _id: { $in: [...DEMO_STAFF_IDS] } });
        result.deletedStaff = staffRes.deletedCount ?? 0;
      }

      if (options.clearDemoCatalog) {
        const [catRes, prodRes, varRes, invRes, cpnRes] = await Promise.all([
          CategoryModel.deleteMany({ _id: { $in: [...DEMO_CATEGORY_IDS] } }),
          ProductModel.deleteMany({ _id: { $in: [...DEMO_PRODUCT_IDS] } }),
          ProductVariantModel.deleteMany({ _id: { $in: [...DEMO_VARIANT_IDS] } }),
          InventoryModel.deleteMany({
            $or: [
              { productId: { $in: [...DEMO_PRODUCT_IDS] } },
              { variantId: { $in: [...DEMO_VARIANT_IDS] } },
            ],
          }),
          CouponModel.deleteMany({ _id: { $in: [...DEMO_COUPON_IDS] } }),
          CouponRedemptionModel.deleteMany({ couponId: { $in: [...DEMO_COUPON_IDS] } }),
        ]);
        result.deletedCategories = catRes.deletedCount ?? 0;
        result.deletedProducts = prodRes.deletedCount ?? 0;
        result.deletedVariants = varRes.deletedCount ?? 0;
        result.deletedInventory = invRes.deletedCount ?? 0;
        result.deletedCoupons = cpnRes.deletedCount ?? 0;
      }

      return result;
    },
  };
}
