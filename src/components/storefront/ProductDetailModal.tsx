"use client";

import * as React from "react";
import { Minus, Plus, Clock, Snowflake, Info, AlertCircle } from "lucide-react";
import { Badge, Button, Modal, Textarea } from "@/components/ui/primitives";
import { VegMark } from "@/components/brand/SognoBrand";
import { useCart } from "@/components/providers/CartContext";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";
import type { EnrichedProduct } from "@/lib/services/catalog.service";

export function ProductDetailModal({
  product,
  onClose,
}: {
  product: EnrichedProduct | null;
  onClose: () => void;
}) {
  const { addItem } = useCart();
  const { toast } = useToast();

  const [imgIdx, setImgIdx] = React.useState(0);
  const [selectedVariantId, setSelectedVariantId] = React.useState("");
  const [selectedAddOns, setSelectedAddOns] = React.useState<string[]>([]);
  const [quantity, setQuantity] = React.useState(1);
  const [note, setNote] = React.useState("");

  React.useEffect(() => {
    if (!product) return;
    setImgIdx(0);
    const preferred =
      product.variants.find(
        (v) => v.isDefault && v.isAvailable && (v.availableStock === null || v.availableStock > 0)
      ) ??
      product.variants.find(
        (v) => v.isAvailable && (v.availableStock === null || v.availableStock > 0)
      ) ??
      product.variants[0];
    setSelectedVariantId(preferred?._id ?? "");
    setSelectedAddOns([]);
    setQuantity(1);
    setNote("");
  }, [product]);

  if (!product) return null;

  const variant =
    product.variants.find((v) => v._id === selectedVariantId) ?? product.variants[0];
  const variantOrderable =
    product.orderable &&
    variant &&
    variant.isAvailable &&
    (variant.availableStock === null || variant.availableStock > 0);
  const maxQty =
    variant?.availableStock === null
      ? 20
      : Math.max(0, Math.min(20, variant?.availableStock ?? 0));

  const addOnObjects = product.addOns.filter((a) => selectedAddOns.includes(a.id));
  const addOnSum = addOnObjects.reduce((s, a) => s + a.pricePaise, 0);
  const lineTotal = ((variant?.pricePaise ?? product.basePricePaise) + addOnSum) * quantity;

  function handleAdd() {
    if (!product || !variant || !variantOrderable) return;
    addItem({
      productId: product._id,
      variantId: variant._id,
      productName: product.name,
      variantName: variant.name,
      imageUrl: product.images[0] || "/images/products/classic-tiramisu.jpg",
      unitPricePaise: variant.pricePaise,
      addOns: addOnObjects.map((a) => ({
        id: a.id,
        name: a.name,
        pricePaise: a.pricePaise,
      })),
      quantity,
      note: note.trim() || undefined,
    });
    toast(`Added ${quantity} × ${product.name} to your cart`, "success");
    onClose();
  }

  return (
    <Modal open={Boolean(product)} onClose={onClose} title={product.name} maxWidth="max-w-2xl">
      <div className="space-y-5">
        {/* Image gallery */}
        <div>
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#EFE6DA]">
            <img
              src={product.images[imgIdx] || product.images[0]}
              alt={product.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-[#FFFDF9]/95 px-3 py-1 text-xs font-semibold text-[#1F7A3E] shadow">
              <VegMark size={13} />
              <span>Eggless · Pure Vegetarian</span>
            </div>
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2 mt-2.5 overflow-x-auto">
              {product.images.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setImgIdx(idx)}
                  className={`h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 cursor-pointer ${
                    idx === imgIdx ? "border-[#B68B4C]" : "border-transparent opacity-70"
                  }`}
                >
                  <img src={src} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1.5">
          {product.dietaryTags.map((tag) => (
            <Badge key={tag} variant="veg">
              {tag}
            </Badge>
          ))}
          <Badge variant="neutral">
            <Clock className="h-3 w-3" /> {product.prepTimeMinutes} min prep
          </Badge>
          {!product.codAllowed && <Badge variant="gold">Prepaid Only (No COD)</Badge>}
        </div>

        <p className="text-sm leading-relaxed text-[#4E3427]">{product.description}</p>

        {/* Variants */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C4437] mb-2">
            Choose Size / Box
          </h4>
          <div className="space-y-2">
            {product.variants.map((v) => {
              const disabled =
                !v.isAvailable || (v.availableStock !== null && v.availableStock <= 0);
              const active = v._id === variant?._id;
              return (
                <label
                  key={v._id}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
                    disabled
                      ? "opacity-55 bg-[#F2EAE0] border-[#E4D8C7] cursor-not-allowed"
                      : active
                      ? "border-[#3D2418] bg-[#F2EAE0]/65"
                      : "border-[#E4D8C7] bg-[#FFFDF9] hover:border-[#CFB898]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="variant"
                      disabled={disabled}
                      checked={active}
                      onChange={() => {
                        setSelectedVariantId(v._id);
                        setQuantity(1);
                      }}
                      className="accent-[#3D2418]"
                    />
                    <div>
                      <p className="text-sm font-semibold text-[#2A1A12]">{v.name}</p>
                      <p className="text-xs text-[#725A4E]">
                        {v.servingSize}
                        {v.availableStock !== null
                          ? v.availableStock === 0
                            ? " · Sold out today"
                            : v.lowStock
                            ? ` · Only ${v.availableStock} left`
                            : ` · ${v.availableStock} in stock`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-[#2A1A12]">
                      {formatINR(v.pricePaise)}
                    </span>
                    {v.compareAtPricePaise && v.compareAtPricePaise > v.pricePaise && (
                      <p className="text-[11px] line-through text-[#8E7A6E]">
                        {formatINR(v.compareAtPricePaise)}
                      </p>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* Add-ons */}
        {product.addOns.filter((a) => a.isAvailable).length > 0 && (
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C4437] mb-2">
              Optional Add-Ons
            </h4>
            <div className="space-y-2">
              {product.addOns
                .filter((a) => a.isAvailable)
                .map((addon) => {
                  const checked = selectedAddOns.includes(addon.id);
                  return (
                    <label
                      key={addon.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E4D8C7] bg-[#FFFDF9] px-3.5 py-2.5 text-sm cursor-pointer hover:border-[#CFB898]"
                    >
                      <span className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedAddOns((prev) =>
                              checked
                                ? prev.filter((id) => id !== addon.id)
                                : [...prev, addon.id]
                            )
                          }
                          className="accent-[#3D2418] h-4 w-4"
                        />
                        <span className="font-medium text-[#2A1A12]">{addon.name}</span>
                      </span>
                      <span className="text-xs font-semibold text-[#5C4437]">
                        +{formatINR(addon.pricePaise)}
                      </span>
                    </label>
                  );
                })}
            </div>
          </div>
        )}

        {/* Item note */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#5C4437] mb-1.5">
            Item Note (Optional)
          </h4>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={250}
            placeholder="e.g. Light cocoa dusting, write 'Happy Anniversary' on lid card..."
            className="min-h-[68px]"
          />
        </div>

        {/* Ingredients, allergens & storage */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-[#E4D8C7] bg-[#FAF6F0] p-4 text-xs text-[#4E3427]">
          <div className="space-y-1">
            <p className="font-bold text-[#2A1A12] flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-[#805B22]" /> Ingredients & Allergens
            </p>
            <p className="leading-relaxed">{product.ingredients}</p>
            {product.allergens.length > 0 && (
              <p className="font-semibold text-[#9B6010] pt-1">
                Contains: {product.allergens.join(", ")}
              </p>
            )}
          </div>
          <div className="space-y-1">
            <p className="font-bold text-[#2A1A12] flex items-center gap-1.5">
              <Snowflake className="h-3.5 w-3.5 text-[#805B22]" /> Storage & Serving
            </p>
            <p>{product.storageInstructions}</p>
            <p>{product.consumptionInstructions}</p>
            <p className="text-[#725A4E]">Serving size: {product.servingSize}</p>
          </div>
        </div>

        {/* Sticky action bar */}
        <div className="pt-2 border-t border-[#EFE5D7] flex flex-wrap items-center justify-between gap-3">
          {variantOrderable ? (
            <>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#D8CBB8] bg-[#FAF6F0] p-1">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9] text-[#2A1A12] hover:bg-[#E4D8C7] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-sm font-bold">{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(maxQty || 1, q + 1))}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9] text-[#2A1A12] hover:bg-[#E4D8C7] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <Button size="lg" className="flex-1 sm:flex-none sm:min-w-[220px]" onClick={handleAdd}>
                Add to Cart · {formatINR(lineTotal)}
              </Button>
            </>
          ) : (
            <div className="flex w-full items-center gap-2 rounded-xl bg-[#FCECE9] px-4 py-3 text-xs font-semibold text-[#A63D2F]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {product.unavailableLabel || "This item is currently unavailable and cannot be added to cart."}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
