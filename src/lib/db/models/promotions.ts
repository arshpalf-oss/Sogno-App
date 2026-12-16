import mongoose, { Schema, type Model } from "mongoose";
import type { CouponDoc, CouponRedemptionDoc } from "@/lib/domain/types";

const CouponSchema = new Schema<CouponDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    discountType: { type: String, required: true, enum: ["fixed", "percentage"] },
    discountValue: { type: Number, required: true, min: 1 },
    minCartPaise: { type: Number, default: 0, min: 0 },
    maxDiscountPaise: { type: Number, default: null },
    usageLimit: { type: Number, default: null },
    usedCount: { type: Number, default: 0, min: 0 },
    perCustomerLimit: { type: Number, default: 1, min: 1 },
    validFrom: { type: String, required: true },
    validUntil: { type: String, required: true },
    validZoneCodes: { type: [String], default: [] },
    validProductIds: { type: [String], default: [] },
    validCategoryIds: { type: [String], default: [] },
    excludedProductIds: { type: [String], default: [] },
    isPublicBanner: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false, collection: "coupons" }
);
CouponSchema.index({ isActive: 1, validFrom: 1, validUntil: 1 });

const CouponRedemptionSchema = new Schema<CouponRedemptionDoc>(
  {
    _id: { type: String, required: true },
    couponId: { type: String, required: true, index: true },
    couponCode: { type: String, required: true, index: true },
    orderId: { type: String, required: true, unique: true },
    orderNumber: { type: String, required: true },
    normalizedPhone: { type: String, required: true, index: true },
    discountPaise: { type: Number, required: true, min: 0 },
    released: { type: Boolean, default: false },
    createdAt: { type: String, required: true },
  },
  { versionKey: false, collection: "coupon_redemptions" }
);
CouponRedemptionSchema.index({ couponId: 1, normalizedPhone: 1, released: 1 });

export const CouponModel: Model<CouponDoc> =
  mongoose.models.Coupon || mongoose.model<CouponDoc>("Coupon", CouponSchema);

export const CouponRedemptionModel: Model<CouponRedemptionDoc> =
  mongoose.models.CouponRedemption ||
  mongoose.model<CouponRedemptionDoc>("CouponRedemption", CouponRedemptionSchema);
