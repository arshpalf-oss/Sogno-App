"use client";

import * as React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Input } from "@/components/ui/primitives";
import { StorefrontShell } from "./StorefrontShell";
import { ServiceabilityChecker } from "./ServiceabilityChecker";
import { ProductCard } from "./ProductCard";
import { ProductDetailModal } from "./ProductDetailModal";
import { useCart } from "@/components/providers/CartContext";
import { useToast } from "@/components/ui/toast";
import type { CategoryDoc } from "@/lib/domain/types";
import type { EnrichedProduct } from "@/lib/services/catalog.service";

interface MenuData {
  settings: {
    businessName: string;
    tagline: string;
    announcementText: string;
    storeAddress: string;
    supportPhone: string;
    supportWhatsApp: string;
    supportEmail: string;
    instagramUrl: string;
    logoUrl: string;
    gstin: string;
    legalName: string;
    fssaiNumber: string;
    pickupEnabled: boolean;
    businessHours: Array<{ day: number; label: string; isOpen: boolean; openTime: string; closeTime: string }>;
  };
  openStatus: { notice: string };
  deliverySummary: {
    centerName: string;
    maxRadiusKm: number;
    zones: Array<{ code: string; name: string; pins: string[]; localities: string[]; estimatedDistanceKm: number }>;
  };
  categories: CategoryDoc[];
  products: EnrichedProduct[];
}

export function MenuClient({ data }: { data: MenuData }) {
  const { addItem } = useCart();
  const { toast } = useToast();
  const [search, setSearch] = React.useState("");
  const [categorySlug, setCategorySlug] = React.useState("all");
  const [onlyAvailable, setOnlyAvailable] = React.useState(false);
  const [activeProduct, setActiveProduct] = React.useState<EnrichedProduct | null>(null);

  const filtered = data.products.filter((p) => {
    if (categorySlug !== "all" && p.categorySlug !== categorySlug) return false;
    if (onlyAvailable && !p.orderable) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.ingredients.toLowerCase().includes(q) ||
        p.dietaryTags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  function handleQuickAdd(p: EnrichedProduct) {
    const v = p.variants.find((x) => x.isDefault && x.isAvailable) ?? p.variants[0];
    if (!v || !p.orderable) return;
    addItem({
      productId: p._id,
      variantId: v._id,
      productName: p.name,
      variantName: v.name,
      imageUrl: p.images[0] || "/images/products/classic-tiramisu.jpg",
      unitPricePaise: v.pricePaise,
      addOns: [],
      quantity: 1,
    });
    toast(`Added ${p.name} to cart`, "success");
  }

  return (
    <StorefrontShell settings={data.settings} openNotice={data.openStatus.notice}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 space-y-8">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#805B22]">
            100% Eggless · Pure Vegetarian
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#2A1A12]">
            Our Dessert Menu
          </h1>
          <p className="text-sm text-[#6B5346] max-w-2xl">
            Small-batch Italian Tiramisu whisked fresh in MDA Moradabad. Tap any dessert to
            choose size, add-ons, allergens, and storage instructions.
          </p>
        </div>

        <ServiceabilityChecker
          centerName={data.deliverySummary.centerName}
          maxRadiusKm={data.deliverySummary.maxRadiusKm}
          zones={data.deliverySummary.zones}
          pickupEnabled={data.settings.pickupEnabled}
          compact
        />

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#8E7A6E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              placeholder="Search Tiramisu, pistachio, caffeine-free..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
              aria-label="Search desserts"
            />
          </div>

          <button
            type="button"
            onClick={() => setOnlyAvailable((v) => !v)}
            className={`inline-flex items-center justify-center gap-2 rounded-full border px-4 h-11 text-xs font-semibold cursor-pointer transition-colors ${
              onlyAvailable
                ? "border-[#3D2418] bg-[#3D2418] text-[#FAF6F0]"
                : "border-[#D8CBB8] bg-[#FFFDF9] text-[#4E3427]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Available Only
          </button>
        </div>

        {/* Category Pills */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setCategorySlug("all")}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
              categorySlug === "all"
                ? "bg-[#3D2418] text-[#FAF6F0]"
                : "border border-[#D8CBB8] bg-[#FFFDF9] text-[#4E3427] hover:bg-[#F2EAE0]"
            }`}
          >
            All Desserts ({data.products.length})
          </button>
          {data.categories.map((cat) => (
            <button
              key={cat._id}
              type="button"
              onClick={() => setCategorySlug(cat.slug)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                categorySlug === cat.slug
                  ? "bg-[#3D2418] text-[#FAF6F0]"
                  : "border border-[#D8CBB8] bg-[#FFFDF9] text-[#4E3427] hover:bg-[#F2EAE0]"
              }`}
            >
              {cat.name}
              {cat.status !== "active" ? " (Paused)" : ""}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D8CBB8] bg-[#FFFDF9] p-12 text-center">
            <p className="font-display text-2xl text-[#2A1A12]">No desserts match your filter</p>
            <p className="text-xs text-[#725A4E] mt-1">
              Try clearing your search or selecting another category.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((product) => (
              <ProductCard
                key={product._id}
                product={product}
                onSelect={setActiveProduct}
                onQuickAdd={handleQuickAdd}
              />
            ))}
          </div>
        )}
      </div>

      <ProductDetailModal product={activeProduct} onClose={() => setActiveProduct(null)} />
    </StorefrontShell>
  );
}
