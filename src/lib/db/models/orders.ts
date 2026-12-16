import mongoose, { Schema, type Model } from "mongoose";
import type {
  CartDoc,
  OrderDoc,
  OrderEventDoc,
  PaymentProofDoc,
  PaymentRecordDoc,
} from "@/lib/domain/types";

const CartSchema = new Schema<CartDoc>(
  {
    _id: { type: String, required: true },
    sessionId: { type: String, required: true, unique: true },
    items: { type: Schema.Types.Mixed, default: [] },
    fulfillmentType: {
      type: String,
      enum: ["delivery", "pickup"],
      default: "delivery",
    },
    couponCode: { type: String },
    giftMessage: { type: String },
    expiresAt: { type: String, required: true, index: true },
  },
  { timestamps: true, versionKey: false, collection: "carts" }
);

const OrderSchema = new Schema<OrderDoc>(
  {
    _id: { type: String, required: true },
    orderNumber: { type: String, required: true, unique: true, trim: true },
    customerId: { type: String, required: true, index: true },
    customerSnapshot: {
      name: { type: String, required: true },
      phone: { type: String, required: true },
      email: { type: String },
      whatsappTransactionalConsent: { type: Boolean, required: true },
      marketingConsent: { type: Boolean, default: false },
    },
    fulfillmentType: {
      type: String,
      required: true,
      enum: ["delivery", "pickup"],
    },
    addressSnapshot: { type: Schema.Types.Mixed, default: null },
    pickupStoreSnapshot: { type: Schema.Types.Mixed, default: null },
    deliveryCalcSnapshot: { type: Schema.Types.Mixed, required: true },
    slotSnapshot: { type: Schema.Types.Mixed, required: true },
    itemsSnapshot: { type: Schema.Types.Mixed, required: true },
    totalsSnapshot: { type: Schema.Types.Mixed, required: true },
    policySnapshot: { type: Schema.Types.Mixed, required: true },
    giftMessage: { type: String },
    customerNotes: { type: String },
    internalNotes: { type: Schema.Types.Mixed, default: [] },
    paymentMethod: {
      type: String,
      required: true,
      enum: ["upi", "cod", "bank_transfer"],
    },
    paymentStatus: {
      type: String,
      required: true,
      enum: [
        "pending_payment",
        "proof_submitted",
        "under_review",
        "verified",
        "rejected",
        "expired",
        "cash_due",
        "cash_collected",
        "refunded",
        "partially_refunded",
      ],
    },
    orderStatus: {
      type: String,
      required: true,
      enum: [
        "draft",
        "awaiting_payment",
        "payment_review",
        "confirmed",
        "preparing",
        "ready_for_pickup",
        "out_for_delivery",
        "delivered",
        "picked_up",
        "cancelled",
        "expired",
        "failed_delivery",
      ],
    },
    inventoryState: {
      type: String,
      enum: ["none", "reserved", "committed", "released"],
      default: "none",
    },
    slotReserved: { type: Boolean, default: false },
    paymentExpiresAt: { type: String, default: null },
    paymentReminderSentAt: { type: String, default: null },
    slotReminderSentAt: { type: String, default: null },
    latestUtrNumber: { type: String },
    latestProofId: { type: String },
    latestProofSubmittedAt: { type: String },
    verifiedAt: { type: String },
    verifiedBy: { type: String },
    rejectionReason: { type: String },
    cancellationReason: { type: String },
    failureReason: { type: String },
    deliveryAssignment: { type: Schema.Types.Mixed, required: true },
    trackingTokenHash: { type: String, required: true },
    idempotencyKey: { type: String, sparse: true, unique: true },
  },
  { timestamps: true, versionKey: false, collection: "orders" }
);

OrderSchema.index({ "customerSnapshot.phone": 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, paymentStatus: 1, createdAt: -1 });
OrderSchema.index({ paymentStatus: 1, paymentExpiresAt: 1 });
OrderSchema.index({ "slotSnapshot.dateKey": 1, "slotSnapshot.slotId": 1 });
OrderSchema.index({ fulfillmentType: 1, createdAt: -1 });

const PaymentRecordSchema = new Schema<PaymentRecordDoc>(
  {
    _id: { type: String, required: true },
    orderId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    type: {
      type: String,
      required: true,
      enum: ["payment", "refund", "adjustment"],
    },
    method: {
      type: String,
      required: true,
      enum: ["upi", "cod", "bank_transfer"],
    },
    amountPaise: { type: Number, required: true, min: 0 },
    status: { type: String, required: true },
    utrNumber: { type: String },
    referenceId: { type: String },
    gatewayProvider: {
      type: String,
      enum: ["manual", "razorpay", "cashfree"],
      default: "manual",
    },
    actorId: { type: String },
    actorName: { type: String },
    reason: { type: String },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, versionKey: false, collection: "payment_records" }
);
PaymentRecordSchema.index({ orderId: 1, createdAt: -1 });

const PaymentProofSchema = new Schema<PaymentProofDoc>(
  {
    _id: { type: String, required: true },
    orderId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    paymentRecordId: { type: String },
    storageProvider: {
      type: String,
      required: true,
      enum: ["local", "vercel-blob", "cloudinary"],
    },
    storageKey: { type: String, required: true },
    originalFileName: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    utrNumber: { type: String },
    customerNote: { type: String },
    submittedBy: { type: String, enum: ["customer", "staff"], default: "customer" },
    uploadedAt: { type: String, required: true },
  },
  { versionKey: false, collection: "payment_proofs" }
);

const OrderEventSchema = new Schema<OrderEventDoc>(
  {
    _id: { type: String, required: true },
    orderId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    eventType: { type: String, required: true },
    fromOrderStatus: { type: String },
    toOrderStatus: { type: String },
    fromPaymentStatus: { type: String },
    toPaymentStatus: { type: String },
    actorType: {
      type: String,
      required: true,
      enum: ["customer", "admin", "staff", "system"],
    },
    actorId: { type: String },
    actorName: { type: String, required: true },
    publicMessage: { type: String, required: true },
    internalNote: { type: String },
    createdAt: { type: String, required: true },
  },
  { versionKey: false, collection: "order_events" }
);
OrderEventSchema.index({ orderId: 1, createdAt: 1 });

export const CartModel: Model<CartDoc> =
  mongoose.models.Cart || mongoose.model<CartDoc>("Cart", CartSchema);

export const OrderModel: Model<OrderDoc> =
  mongoose.models.Order || mongoose.model<OrderDoc>("Order", OrderSchema);

export const PaymentRecordModel: Model<PaymentRecordDoc> =
  mongoose.models.PaymentRecord ||
  mongoose.model<PaymentRecordDoc>("PaymentRecord", PaymentRecordSchema);

export const PaymentProofModel: Model<PaymentProofDoc> =
  mongoose.models.PaymentProof ||
  mongoose.model<PaymentProofDoc>("PaymentProof", PaymentProofSchema);

export const OrderEventModel: Model<OrderEventDoc> =
  mongoose.models.OrderEvent ||
  mongoose.model<OrderEventDoc>("OrderEvent", OrderEventSchema);
