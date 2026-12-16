"use client";

import * as React from "react";
import { Plus, Clock, Sparkles } from "lucide-react";
import { Badge, Button } from "@/components/ui/primitives";
import { VegMark } from "@/components/brand/SognoBrand";
import { formatINR } from "@/lib/domain/money";
import type { EnrichedProduct } from "@/lib/services/catalog.service";

export function ProductCard({
  product,
  onSelect,
  onQuickAdd,
}: {
  product: EnrichedProduct;
  onSelect: (p: EnrichedProduct) => void;
  onQuickAdd: (p: EnrichedProduct) => void;
}) {
  const defaultVariant =
    product.variants.find((v) => v.isDefault && v.isAvailable) ?? product.variants[0];
  const hasDiscount =
    defaultVariant?.compareAtPricePaise &&
    defaultVariant.compareAtPricePaise > defaultVariant.pricePaise;

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border border-[#E4D8C7] bg-[#FFFDF9] shadow-warm transition-all hover:border-[#CFB898] hover:shadow-warm-lg ${
        !product.orderable ? "opacity-80" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#EFE6DA] text-left cursor-pointer"
      >
        <img
          src={product.images[0] || "/images/products/classic-tiramisu.jpg"}
          alt={product.name}
          className={`h-full w-full object-cover transition-transform duration-500 ${
            product.orderable ? "group-hover:scale-[1.04]" : "grayscale-[35%]"
          }`}
        />
        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          {product.isBestseller && product.orderable && (
            <Badge variant="espresso">
              <Sparkles className="h-3 w-3 text-[#DFC496]" /> Bestseller
            </Badge>
          )}
          {product.status === "pre_order" && (
            <Badge variant="gold">Pre-order</Badge>
          )}
          {!product.orderable && (
            <Badge variant="danger">{product.unavailableLabel || "Unavailable"}</Badge>
          )}
        </div>
        <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-full bg-[#FFFDF9]/92 px-2 py-1 text-[10px] font-semibold text-[#1F7A3E] shadow">
          <VegMark size={11} />
          <span>Eggless</span>
        </div>
      </button>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left cursor-pointer"
          >
            <h3 className="font-display text-xl font-semibold leading-snug text-[#2A1A12] group-hover:text-[#805B22] transition-colors">
              {product.name}
            </h3>
          </button>
        </div>

        <p className="mt-1 text-xs leading-relaxed text-[#6E5649] line-clamp-2 flex-1">
          {product.shortDescription}
        </p>

        <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[#7D6557]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> {product.prepTimeMinutes}m prep
          </span>
          <span>·</span>
          <span>{product.servingSize}</span>
          {!product.codAllowed && (
            <>
              <span>·</span>
              <span className="text-[#805B22] font-semibold">Prepaid only</span>
            </>
          )}
        </div>

        {defaultVariant?.lowStock && product.orderable && (
          <p className="mt-1.5 text-[11px] font-semibold text-[#9B6010]">
            Only {defaultVariant.availableStock} left today
          </p>
        )}

        <div className="mt-3.5 pt-3 border-t border-[#EFE5D7] flex items-center justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-base font-bold text-[#2A1A12]">
                {formatINR(product.startingPricePaise)}
              </span>
              {hasDiscount && defaultVariant?.compareAtPricePaise && (
                <span className="text-xs text-[#8E7A6E] line-through">
                  {formatINR(defaultVariant.compareAtPricePaise)}
                </span>
              )}
            </div>
            {product.variants.length > 1 && (
              <span className="text-[10px] text-[#7D6557]">
                {product.variants.length} sizes available
              </span>
            )}
          </div>

          {product.orderable ? (
            product.variants.length > 1 || product.addOns.length > 0 ? (
              <Button size="sm" variant="primary" onClick={() => onSelect(product)}>
                Customize
              </Button>
            ) : (
              <Button size="sm" variant="primary" onClick={() => onQuickAdd(product)}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            )
          ) : (
            <Button size="sm" variant="secondary" disabled>
              Unavailable
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
