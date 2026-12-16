import mongoose, { Schema, type Model } from "mongoose";
import type {
  CategoryDoc,
  InventoryDoc,
  ProductDoc,
  ProductVariantDoc,
} from "@/lib/domain/types";

const CategorySchema = new Schema<CategoryDoc>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: "" },
    imageUrl: { type: String },
    status: {
      type: String,
      required: true,
      enum: ["active", "hidden", "temporarily_unavailable"],
      default: "active",
    },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false, collection: "categories" }
);
CategorySchema.index({ status: 1, sortOrder: 1 });

const ProductAddOnSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    pricePaise: { type: Number, required: true, min: 0 },
    isAvailable: { type: Boolean, default: true },
  },
  { _id: false }
);

const ProductSchema = new Schema<ProductDoc>(
  {
    _id: { type: String, required: true },
    categoryId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    shortDescription: { type: String, required: true },
    description: { type: String, required: true },
    basePricePaise: { type: Number, required: true, min: 0 },
    images: { type: [String], required: true, default: [] },
    isEggless: { type: Boolean, required: true, default: true },
    isPureVeg: { type: Boolean, required: true, default: true },
    dietaryTags: { type: [String], default: ["Eggless", "Pure Vegetarian"] },
    allergens: { type: [String], default: [] },
    ingredients: { type: String, default: "" },
    servingSize: { type: String, required: true },
    storageInstructions: { type: String, required: true },
    consumptionInstructions: { type: String, required: true },
    prepTimeMinutes: { type: Number, required: true, min: 5 },
    status: {
      type: String,
      required: true,
      enum: [
        "available",
        "out_of_stock",
        "hidden",
        "pre_order",
        "available_later",
        "temporarily_unavailable",
      ],
      default: "available",
    },
    availableFrom: { type: String },
    isFeatured: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    addOns: { type: [ProductAddOnSchema], default: [] },
    sortOrder: { type: Number, default: 0 },
    codAllowed: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false, collection: "products" }
);
ProductSchema.index({ status: 1, categoryId: 1, sortOrder: 1 });
ProductSchema.index({ isFeatured: 1, isBestseller: 1 });

const ProductVariantSchema = new Schema<ProductVariantDoc>(
  {
    _id: { type: String, required: true },
    productId: { type: String, required: true, index: true },
    sku: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true },
    servingSize: { type: String, required: true },
    pricePaise: { type: Number, required: true, min: 0 },
    compareAtPricePaise: { type: Number, min: 0 },
    stockScope: {
      type: String,
      required: true,
      enum: ["unlimited", "daily", "slot"],
      default: "daily",
    },
    defaultDailyStock: { type: Number, default: null },
    isDefault: { type: Boolean, default: false },
    isAvailable: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false, collection: "product_variants" }
);
ProductVariantSchema.index({ productId: 1, isAvailable: 1, sortOrder: 1 });

const InventorySchema = new Schema<InventoryDoc>(
  {
    _id: { type: String, required: true },
    key: { type: String, required: true, unique: true },
    productId: { type: String, required: true, index: true },
    variantId: { type: String, required: true, index: true },
    scope: {
      type: String,
      required: true,
      enum: ["unlimited", "daily", "slot"],
    },
    dateKey: { type: String, required: true, index: true },
    slotId: { type: String, required: true, default: "all" },
    totalCapacity: { type: Number, default: null },
    reservedCount: { type: Number, required: true, default: 0, min: 0 },
    committedCount: { type: Number, required: true, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 3, min: 0 },
    returnToStockAt: { type: String },
  },
  { timestamps: true, versionKey: false, collection: "inventory" }
);
InventorySchema.index({ productId: 1, dateKey: 1, slotId: 1 });

export const CategoryModel: Model<CategoryDoc> =
  mongoose.models.Category || mongoose.model<CategoryDoc>("Category", CategorySchema);

export const ProductModel: Model<ProductDoc> =
  mongoose.models.Product || mongoose.model<ProductDoc>("Product", ProductSchema);

export const ProductVariantModel: Model<ProductVariantDoc> =
  mongoose.models.ProductVariant ||
  mongoose.model<ProductVariantDoc>("ProductVariant", ProductVariantSchema);

export const InventoryModel: Model<InventoryDoc> =
  mongoose.models.Inventory || mongoose.model<InventoryDoc>("Inventory", InventorySchema);
