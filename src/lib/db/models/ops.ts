import mongoose, { Schema, type Model } from "mongoose";
import type {
  AdminAuditLogDoc,
  NotificationDoc,
  StoreSettingsDoc,
  SupportTicketDoc,
  WhatsAppMessageLogDoc,
} from "@/lib/domain/types";

const WhatsAppMessageLogSchema = new Schema<WhatsAppMessageLogDoc>(
  {
    _id: { type: String, required: true },
    orderId: { type: String, index: true },
    orderNumber: { type: String, index: true },
    normalizedPhone: { type: String, required: true, index: true },
    direction: { type: String, required: true, enum: ["outbound", "inbound"] },
    templateKey: { type: String },
    bodyPreview: { type: String, required: true },
    provider: {
      type: String,
      required: true,
      enum: ["meta_cloud", "bsp", "mock"],
    },
    providerMessageId: { type: String, required: true, unique: true },
    webhookEventId: { type: String, sparse: true, unique: true },
    status: {
      type: String,
      required: true,
      enum: ["queued", "sent", "delivered", "read", "failed", "received"],
    },
    retryCount: { type: Number, default: 0, min: 0 },
    lastErrorSafe: { type: String },
  },
  { timestamps: true, versionKey: false, collection: "whatsapp_message_logs" }
);
WhatsAppMessageLogSchema.index({ status: 1, createdAt: -1 });

const AdminAuditLogSchema = new Schema<AdminAuditLogDoc>(
  {
    _id: { type: String, required: true },
    actorId: { type: String, required: true, index: true },
    actorName: { type: String, required: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    reason: { type: String },
    ipAddress: { type: String },
    createdAt: { type: String, required: true, index: true },
  },
  { versionKey: false, collection: "admin_audit_logs" }
);

const StoreSettingsSchema = new Schema<StoreSettingsDoc>(
  {
    _id: { type: String, required: true },
    key: { type: String, required: true, unique: true, default: "default" },
    businessName: { type: String, required: true },
    tagline: { type: String, required: true },
    heroHeadline: { type: String, required: true },
    heroSubheadline: { type: String, required: true },
    announcementText: { type: String, default: "" },
    city: { type: String, required: true, default: "Moradabad" },
    state: { type: String, required: true, default: "Uttar Pradesh" },
    storeAddress: { type: String, required: true },
    storeLandmark: { type: String, default: "" },
    storeCoordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    supportPhone: { type: String, required: true },
    supportWhatsApp: { type: String, required: true },
    supportEmail: { type: String, default: "" },
    instagramUrl: { type: String, default: "" },
    logoUrl: { type: String, default: "" },
    brandColors: { type: Schema.Types.Mixed, required: true },
    gstEnabled: { type: Boolean, default: false },
    gstRatePercent: { type: Number, default: 5 },
    gstPriceInclusive: { type: Boolean, default: true },
    gstin: { type: String, default: "" },
    legalName: { type: String, default: "" },
    fssaiNumber: { type: String, default: "" },
    packagingFeePaise: { type: Number, default: 0, min: 0 },
    immediateOrderingEnabled: { type: Boolean, default: true },
    scheduledOrderingEnabled: { type: Boolean, default: true },
    pickupEnabled: { type: Boolean, default: true },
    deliveryEnabled: { type: Boolean, default: true },
    defaultPrepTimeMinutes: { type: Number, default: 35, min: 5 },
    sameDayCutoffTime: { type: String, default: "19:30" },
    cancellationWindowMinutes: { type: Number, default: 15, min: 0 },
    cancellationPolicySummary: { type: String, default: "" },
    refundPolicySummary: { type: String, default: "" },
    pickupInstructions: { type: String, default: "" },
    businessHours: { type: Schema.Types.Mixed, default: [] },
    holidayClosures: { type: Schema.Types.Mixed, default: [] },
    faqs: { type: Schema.Types.Mixed, default: [] },
    banners: { type: Schema.Types.Mixed, default: [] },
    policies: { type: Schema.Types.Mixed, default: [] },
    whatsappEnabled: { type: Boolean, default: true },
    whatsappTemplateOverrides: { type: Schema.Types.Mixed, default: {} },
    paymentSettings: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false, collection: "store_settings" }
);

const NotificationSchema = new Schema<NotificationDoc>(
  {
    _id: { type: String, required: true },
    type: { type: String, required: true, index: true },
    severity: { type: String, enum: ["info", "warning", "urgent"], default: "info" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    entityType: { type: String },
    entityId: { type: String },
    isRead: { type: Boolean, default: false, index: true },
    createdAt: { type: String, required: true, index: true },
  },
  { versionKey: false, collection: "notifications" }
);

const SupportTicketSchema = new Schema<SupportTicketDoc>(
  {
    _id: { type: String, required: true },
    ticketNumber: { type: String, required: true, unique: true },
    orderNumber: { type: String, index: true },
    customerPhone: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    subject: { type: String, required: true },
    message: { type: String, required: true },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved"],
      default: "open",
      index: true,
    },
    assignedTo: { type: String },
  },
  { timestamps: true, versionKey: false, collection: "support_tickets" }
);

export const WhatsAppMessageLogModel: Model<WhatsAppMessageLogDoc> =
  mongoose.models.WhatsAppMessageLog ||
  mongoose.model<WhatsAppMessageLogDoc>("WhatsAppMessageLog", WhatsAppMessageLogSchema);

export const AdminAuditLogModel: Model<AdminAuditLogDoc> =
  mongoose.models.AdminAuditLog ||
  mongoose.model<AdminAuditLogDoc>("AdminAuditLog", AdminAuditLogSchema);

export const StoreSettingsModel: Model<StoreSettingsDoc> =
  mongoose.models.StoreSettings ||
  mongoose.model<StoreSettingsDoc>("StoreSettings", StoreSettingsSchema);

export const NotificationModel: Model<NotificationDoc> =
  mongoose.models.Notification ||
  mongoose.model<NotificationDoc>("Notification", NotificationSchema);

export const SupportTicketModel: Model<SupportTicketDoc> =
  mongoose.models.SupportTicket ||
  mongoose.model<SupportTicketDoc>("SupportTicket", SupportTicketSchema);
