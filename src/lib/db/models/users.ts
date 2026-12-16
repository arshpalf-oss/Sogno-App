import mongoose, { Schema, type Model } from "mongoose";
import type {
  AddressDoc,
  AdminUserDoc,
  CustomerDoc,
  StaffUserDoc,
} from "@/lib/domain/types";

const AdminUserSchema = new Schema<AdminUserDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String },
    role: { type: String, required: true, enum: ["owner", "admin"] },
    passwordHash: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 1 },
    totpEnabled: { type: Boolean, default: false },
    totpSecretEncrypted: { type: String },
    lastLoginAt: { type: String },
  },
  { timestamps: true, versionKey: false, collection: "admin_users" }
);

const StaffUserSchema = new Schema<StaffUserDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String },
    role: {
      type: String,
      required: true,
      enum: ["payment_verifier", "kitchen_staff", "dispatcher", "support"],
    },
    passwordHash: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    sessionVersion: { type: Number, default: 1 },
    totpEnabled: { type: Boolean, default: false },
    totpSecretEncrypted: { type: String },
    lastLoginAt: { type: String },
  },
  { timestamps: true, versionKey: false, collection: "staff_users" }
);

const CustomerSchema = new Schema<CustomerDoc>(
  {
    _id: { type: String, required: true },
    normalizedPhone: {
      type: String,
      required: true,
      unique: true,
      match: /^\+91[6-9]\d{9}$/,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    whatsappTransactionalConsent: { type: Boolean, default: false },
    marketingConsent: { type: Boolean, default: false },
    consentUpdatedAt: { type: String },
    totalOrders: { type: Number, default: 0, min: 0 },
    completedOrders: { type: Number, default: 0, min: 0 },
    totalSpentPaise: { type: Number, default: 0, min: 0 },
    lastOrderAt: { type: String },
    notes: { type: String },
    isCodBlocked: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false, collection: "customers" }
);
CustomerSchema.index({ lastOrderAt: -1 });

const AddressSchema = new Schema<AddressDoc>(
  {
    _id: { type: String, required: true },
    customerId: { type: String, required: true, index: true },
    normalizedPhone: { type: String, required: true, index: true },
    label: { type: String, default: "Home" },
    line1: { type: String, required: true },
    line2: { type: String },
    landmark: { type: String },
    locality: { type: String, required: true },
    pinCode: { type: String, required: true, match: /^\d{6}$/ },
    city: { type: String, required: true, default: "Moradabad" },
    coordinates: {
      lat: { type: Number },
      lng: { type: Number },
    },
    isVerified: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false, collection: "addresses" }
);
AddressSchema.index({ customerId: 1, isVerified: 1 });

export const AdminUserModel: Model<AdminUserDoc> =
  mongoose.models.AdminUser || mongoose.model<AdminUserDoc>("AdminUser", AdminUserSchema);

export const StaffUserModel: Model<StaffUserDoc> =
  mongoose.models.StaffUser || mongoose.model<StaffUserDoc>("StaffUser", StaffUserSchema);

export const CustomerModel: Model<CustomerDoc> =
  mongoose.models.Customer || mongoose.model<CustomerDoc>("Customer", CustomerSchema);

export const AddressModel: Model<AddressDoc> =
  mongoose.models.Address || mongoose.model<AddressDoc>("Address", AddressSchema);
