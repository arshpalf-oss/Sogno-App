"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Truck,
  Store,
  Sparkles,
  Coffee,
  Snowflake,
  ShieldCheck,
  Tag,
  Clock,
  Check,
  Copy,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { VegMark } from "@/components/brand/SognoBrand";
import { StorefrontShell } from "./StorefrontShell";
import { ServiceabilityChecker } from "./ServiceabilityChecker";
import { ProductCard } from "./ProductCard";
import { ProductDetailModal } from "./ProductDetailModal";
import { FaqAccordion } from "./FaqAccordion";
import { useCart } from "@/components/providers/CartContext";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";
import type { EnrichedProduct } from "@/lib/services/catalog.service";

interface StorefrontPayload {
  settings: {
    businessName: string;
    tagline: string;
    heroHeadline: string;
    heroSubheadline: string;
    announcementText: string;
    city: string;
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
    deliveryEnabled: boolean;
    sameDayCutoffTime: string;
    businessHours: Array<{ day: number; label: string; isOpen: boolean; openTime: string; closeTime: string }>;
    faqs: Array<{ id: string; question: string; answer: string }>;
    banners: Array<{ id: string; title: string; subtitle: string; ctaLabel: string; ctaHref: string; badge?: string }>;
  };
  openStatus: {
    isOpenNow: boolean;
    notice: string;
  };
  deliverySummary: {
    centerName: string;
    maxRadiusKm: number;
    feeMode: string;
    fixedFeePaise: number;
    bands: Array<{ id: string; label: string; minKm: number; maxKm: number; feePaise: number; minOrderPaise: number }>;
    minOrderPaise: number;
    freeDeliveryThresholdPaise: number;
    zones: Array<{ code: string; name: string; pins: string[]; localities: string[]; estimatedDistanceKm: number }>;
  };
  products: EnrichedProduct[];
  offers: Array<{
    _id: string;
    code: string;
    title: string;
    description: string;
    minCartPaise: number;
  }>;
}

export function HomeClient({ data }: { data: StorefrontPayload }) {
  const { addItem, setCouponCode } = useCart();
  const { toast } = useToast();
  const [activeProduct, setActiveProduct] = React.useState<EnrichedProduct | null>(null);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const featured = data.products.filter((p) => p.isFeatured || p.isBestseller).slice(0, 6);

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

  function handleApplyCoupon(code: string) {
    setCouponCode(code);
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setCopiedCode(code);
    toast(`Coupon ${code} copied & saved for checkout!`, "success");
    setTimeout(() => setCopiedCode(null), 2500);
  }

  return (
    <StorefrontShell settings={data.settings} openNotice={data.openStatus.notice}>
      {/* Hero section */}
      <section className="relative overflow-hidden border-b border-[#E4D8C7] bg-gradient-to-b from-[#FAF6F0] to-[#F3EBE0]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#D8C5A5] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-semibold text-[#1F7A3E] shadow-sm">
              <VegMark size={13} />
              <span>Eggless • Pure Vegetarian • {data.settings.city}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-semibold tracking-tight text-[#2A1A12] leading-[1.06]">
              {data.settings.heroHeadline}
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-[#5C4437] max-w-xl">
              {data.settings.heroSubheadline}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/menu">
                <Button size="lg">
                  Explore Menu <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#serviceability">
                <Button size="lg" variant="outline">
                  Check Delivery Area
                </Button>
              </a>
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs text-[#6B5346]">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-3.5 w-3.5 text-[#805B22]" />
                Up to {data.deliverySummary.maxRadiusKm} km from MDA Moradabad
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Store className="h-3.5 w-3.5 text-[#805B22]" />
                Self-pickup available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#805B22]" />
                UPI QR & eligible COD
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-xl">
              <div className="overflow-hidden rounded-[2rem] border border-[#DFD1BC] bg-[#FFFDF9] p-2 shadow-warm-lg">
                <img
                  src="/images/products/hero-tiramisu.jpg"
                  alt="Handcrafted Eggless Classic Tiramisu at Sogno Moradabad"
                  className="aspect-[16/11] w-full rounded-[1.5rem] object-cover"
                />
              </div>
              <div className="absolute -bottom-4 left-4 sm:left-6 rounded-2xl border border-[#E4D8C7] bg-[#FFFDF9]/96 backdrop-blur px-4 py-3 shadow-warm-lg">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#805B22]">
                  Small-Batch Fresh
                </p>
                <p className="font-display text-lg font-semibold text-[#2A1A12]">
                  Alcohol-Free · Chilled at 2–5°C
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Serviceability checker */}
      <section className="mx-auto max-w-5xl px-4 sm:px-6 -mt-2 sm:-mt-5 relative z-10">
        <ServiceabilityChecker
          centerName={data.deliverySummary.centerName}
          maxRadiusKm={data.deliverySummary.maxRadiusKm}
          zones={data.deliverySummary.zones}
          pickupEnabled={data.settings.pickupEnabled}
        />
      </section>

      {/* Offers & Coupons strip */}
      {data.offers.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-12">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2A1A12] flex items-center gap-2">
              <Tag className="h-5 w-5 text-[#B68B4C]" />
              Current Offers
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.offers.map((offer) => (
              <Card
                key={offer._id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-gradient-to-br from-[#FFFDF9] to-[#F5EDE1] border-[#DFCFBA]"
              >
                <div className="space-y-1">
                  <Badge variant="gold">
                    <Sparkles className="h-3 w-3" /> Save at Checkout
                  </Badge>
                  <h3 className="font-display text-2xl font-semibold text-[#2A1A12]">
                    {offer.title}
                  </h3>
                  <p className="text-xs text-[#6B5346]">{offer.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyCoupon(offer.code)}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-[#B68B4C] bg-[#FFFDF9] px-4 py-2.5 font-mono text-sm font-bold text-[#3D2418] hover:bg-[#FAF2E1] cursor-pointer"
                >
                  {copiedCode === offer.code ? (
                    <>
                      <Check className="h-4 w-4 text-[#266044]" /> Applied
                    </>
                  ) : (
                    <>
                      {offer.code} <Copy className="h-3.5 w-3.5 text-[#805B22]" />
                    </>
                  )}
                </button>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Featured & Bestsellers */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#805B22]">
              Handcrafted Daily
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12] mt-1">
              Signature Eggless Tiramisu
            </h2>
          </div>
          <Link href="/menu">
            <Button variant="outline" size="sm">
              View Full Menu <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {featured.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              onSelect={setActiveProduct}
              onQuickAdd={handleQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* Delivery & Self-Pickup explanation */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6 space-y-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2EAE0] text-[#3D2418]">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#2A1A12]">
                Chilled Home Delivery in Moradabad
              </h3>
              <p className="text-sm text-[#5C4437] mt-1 leading-relaxed">
                Distance-based delivery up to {data.deliverySummary.maxRadiusKm} km from{" "}
                {data.deliverySummary.centerName}.{" "}
                {data.deliverySummary.freeDeliveryThresholdPaise > 0
                  ? `Free delivery on orders above ${formatINR(
                      data.deliverySummary.freeDeliveryThresholdPaise
                    )}!`
                  : ""}
              </p>
            </div>
            {data.deliverySummary.feeMode === "distance_band" && (
              <div className="rounded-xl border border-[#E4D8C7] bg-[#FAF6F0] divide-y divide-[#E4D8C7] text-xs">
                {data.deliverySummary.bands.map((b) => (
                  <div key={b.id} className="flex items-center justify-between px-3.5 py-2">
                    <span className="font-medium text-[#4E3427]">{b.label}</span>
                    <span className="font-bold text-[#2A1A12]">{formatINR(b.feePaise)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-6 space-y-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F2EAE0] text-[#3D2418]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#2A1A12]">
                Self-Pickup from Our Atelier
              </h3>
              <p className="text-sm text-[#5C4437] mt-1 leading-relaxed">
                Live outside 15 km or passing by MDA Colony? Choose Self-Pickup at checkout
                with zero delivery fee and pick up chilled at your preferred window.
              </p>
            </div>
            <div className="rounded-xl border border-[#E4D8C7] bg-[#FAF6F0] p-4 text-xs text-[#4E3427] space-y-1.5">
              <p className="font-bold text-[#2A1A12]">Pickup Location</p>
              <p>{data.settings.storeAddress}</p>
              <p className="text-[#805B22] font-semibold inline-flex items-center gap-1.5 pt-1">
                <Clock className="h-3.5 w-3.5" />
                Same-day order cutoff: {data.settings.sameDayCutoffTime} IST
              </p>
            </div>
          </Card>
        </div>
      </section>

      {/* Quality & Ingredient Highlights */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-16">
        <div className="overflow-hidden rounded-3xl border border-[#E4D8C7] bg-[#FFFDF9] shadow-warm grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src="/images/products/ingredients-flatlay.jpg"
              alt="Arabica espresso, Dutch cocoa, mascarpone and vanilla beans"
              className="h-full min-h-[260px] w-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-5">
            <p className="text-[11px] uppercase tracking-[0.22em] font-bold text-[#805B22]">
              Craft & Purity
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
              Zero eggs. Zero alcohol. Uncompromising Italian craft.
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1">
                <Coffee className="h-5 w-5 text-[#B68B4C]" />
                <h4 className="font-semibold text-sm text-[#2A1A12]">Fresh Espresso</h4>
                <p className="text-xs text-[#6B5346] leading-relaxed">
                  Pulled from roasted Arabica beans — never instant syrup.
                </p>
              </div>
              <div className="space-y-1">
                <VegMark size={19} />
                <h4 className="font-semibold text-sm text-[#2A1A12]">100% Pure Veg</h4>
                <p className="text-xs text-[#6B5346] leading-relaxed">
                  Dedicated eggless kitchen free of gelatin or animal rennet.
                </p>
              </div>
              <div className="space-y-1">
                <Snowflake className="h-5 w-5 text-[#B68B4C]" />
                <h4 className="font-semibold text-sm text-[#2A1A12]">Chilled Dispatch</h4>
                <p className="text-xs text-[#6B5346] leading-relaxed">
                  Packed insulated to preserve silky mascarpone texture.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs & Business Hours */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Frequently Asked Questions
          </h2>
          <FaqAccordion faqs={data.settings.faqs} />
        </div>
        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-3xl font-semibold text-[#2A1A12]">
            Store Hours
          </h2>
          <Card className="p-5 space-y-2.5 text-sm">
            {data.settings.businessHours.map((h) => (
              <div
                key={h.day}
                className="flex items-center justify-between border-b border-[#F2EAE0] last:border-0 pb-2 last:pb-0"
              >
                <span className="font-medium text-[#4E3427]">{h.label}</span>
                <span className={h.isOpen ? "text-xs font-semibold text-[#2A1A12]" : "text-xs font-semibold text-[#A63D2F]"}>
                  {h.isOpen ? `${h.openTime} – ${h.closeTime}` : "Closed"}
                </span>
              </div>
            ))}
            <p className="text-[11px] text-[#725A4E] pt-2">
              All timings are in Indian Standard Time (IST). Same-day orders close at{" "}
              <strong>{data.settings.sameDayCutoffTime}</strong>.
            </p>
          </Card>
        </div>
      </section>

      <ProductDetailModal product={activeProduct} onClose={() => setActiveProduct(null)} />
    </StorefrontShell>
  );
}
