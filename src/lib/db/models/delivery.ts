import mongoose, { Schema, type Model } from "mongoose";
import type {
  DeliveryAssignmentDoc,
  DeliveryConfigurationDoc,
  DeliverySlotDoc,
  DeliveryZoneDoc,
} from "@/lib/domain/types";

interface DeliveryAssignmentPersisted extends DeliveryAssignmentDoc {
  _id: string;
}

const DeliveryBandSchema = new Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    minKm: { type: Number, required: true, min: 0 },
    maxKm: { type: Number, required: true, min: 0 },
    feePaise: { type: Number, required: true, min: 0 },
    minOrderPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const DeliveryConfigurationSchema = new Schema<DeliveryConfigurationDoc>(
  {
    _id: { type: String, required: true },
    key: { type: String, required: true, unique: true, default: "default" },
    centerName: { type: String, required: true },
    centerAddress: { type: String, required: true },
    centerCoordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    maxRadiusKm: { type: Number, required: true, default: 15, min: 1 },
    roadDistanceMultiplier: { type: Number, required: true, default: 1.15, min: 1 },
    feeMode: {
      type: String,
      required: true,
      enum: ["distance_band", "fixed", "per_km"],
      default: "distance_band",
    },
    fixedFeePaise: { type: Number, default: 6000, min: 0 },
    perKmFeePaise: { type: Number, default: 1000, min: 0 },
    perKmBaseFeePaise: { type: Number, default: 2500, min: 0 },
    bands: { type: [DeliveryBandSchema], default: [] },
    minOrderPaise: { type: Number, default: 29900, min: 0 },
    freeDeliveryThresholdPaise: { type: Number, default: 120000, min: 0 },
    peakSurchargeEnabled: { type: Boolean, default: false },
    peakSurchargePaise: { type: Number, default: 2500, min: 0 },
    peakSurchargeLabel: { type: String, default: "Peak-hour surcharge" },
    fallbackRequiresZoneMatch: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false, collection: "delivery_configurations" }
);

const DeliveryZoneSchema = new Schema<DeliveryZoneDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true },
    pins: { type: [String], default: [], index: true },
    localities: { type: [String], default: [] },
    estimatedDistanceKm: { type: Number, required: true, min: 0 },
    feeOverridePaise: { type: Number, default: null },
    minOrderOverridePaise: { type: Number, default: null },
    codAllowed: { type: Boolean, default: true },
    isBlocked: { type: Boolean, default: false },
    blockReason: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false, collection: "delivery_zones" }
);

const DeliverySlotSchema = new Schema<DeliverySlotDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    label: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    fulfillmentType: {
      type: String,
      required: true,
      enum: ["delivery", "pickup", "both"],
      default: "both",
    },
    maxOrders: { type: Number, required: true, min: 1 },
    leadTimeMinutes: { type: Number, required: true, min: 0 },
    codAllowed: { type: Boolean, default: true },
    blackoutDates: { type: [String], default: [] },
    bookedByDate: { type: Schema.Types.Mixed, default: {} },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false, collection: "delivery_slots" }
);
DeliverySlotSchema.index({ isActive: 1, fulfillmentType: 1, sortOrder: 1 });

export interface DeliveryAssignmentRecord {
  _id: string;
  orderId: string;
  orderNumber: string;
  assigneeType: "unassigned" | "internal" | "third_party";
  name?: string;
  phone?: string;
  externalRef?: string;
  notes?: string;
  assignedBy?: string;
  assignedAt: string;
  createdAt: string;
  updatedAt: string;
}

const DeliveryAssignmentSchema = new Schema<DeliveryAssignmentRecord>(
  {
    _id: { type: String, required: true },
    orderId: { type: String, required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    assigneeType: {
      type: String,
      required: true,
      enum: ["unassigned", "internal", "third_party"],
    },
    name: { type: String },
    phone: { type: String },
    externalRef: { type: String },
    notes: { type: String },
    assignedBy: { type: String },
    assignedAt: { type: String, required: true },
  },
  { timestamps: true, versionKey: false, collection: "delivery_assignments" }
);
DeliveryAssignmentSchema.index({ assigneeType: 1, assignedAt: -1 });

export const DeliveryConfigurationModel: Model<DeliveryConfigurationDoc> =
  mongoose.models.DeliveryConfiguration ||
  mongoose.model<DeliveryConfigurationDoc>(
    "DeliveryConfiguration",
    DeliveryConfigurationSchema
  );

export const DeliveryZoneModel: Model<DeliveryZoneDoc> =
  mongoose.models.DeliveryZone ||
  mongoose.model<DeliveryZoneDoc>("DeliveryZone", DeliveryZoneSchema);

export const DeliverySlotModel: Model<DeliverySlotDoc> =
  mongoose.models.DeliverySlot ||
  mongoose.model<DeliverySlotDoc>("DeliverySlot", DeliverySlotSchema);

export const DeliveryAssignmentModel: Model<DeliveryAssignmentRecord> =
  mongoose.models.DeliveryAssignment ||
  mongoose.model<DeliveryAssignmentRecord>(
    "DeliveryAssignment",
    DeliveryAssignmentSchema
  );

void (0 as unknown as DeliveryAssignmentPersisted);
