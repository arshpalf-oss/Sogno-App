"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { Badge, Button, Card, Input, Label, Modal, Select, Switch } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatINR, toPaise } from "@/lib/domain/money";
import type { CouponDoc } from "@/lib/domain/types";

export default function AdminCouponsPage() {
  const { toast } = useToast();
  const [coupons, setCoupons] = React.useState<CouponDoc[]>([]);
  const [open, setOpen] = React.useState(false);

  const [code, setCode] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [discountType, setDiscountType] = React.useState<"fixed" | "percentage">("fixed");
  const [discountVal, setDiscountVal] = React.useState("75");
  const [minCart, setMinCart] = React.useState("499");
  const [maxDisc, setMaxDisc] = React.useState("");
  const [usageLimit, setUsageLimit] = React.useState("200");
  const [perCust, setPerCust] = React.useState("1");
  const [validUntilDays, setValidUntilDays] = React.useState("60");
  const [isPublicBanner, setIsPublicBanner] = React.useState(true);

  const load = React.useCallback(async () => {
    const r = await fetch("/api/admin/coupons", { cache: "no-store" });
    if (r.ok) setCoupons((await r.json()).coupons ?? []);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    const now = new Date();
    const until = new Date(now.getTime() + (Number(validUntilDays) || 30) * 86400_000);
    const body = {
      code: code.trim().toUpperCase(),
      title,
      description,
      discountType,
      discountValue: discountType === "fixed" ? toPaise(Number(discountVal)) : Number(discountVal),
      minCartPaise: toPaise(Number(minCart) || 0),
      maxDiscountPaise: maxDisc ? toPaise(Number(maxDisc)) : null,
      usageLimit: usageLimit ? Number(usageLimit) : null,
      perCustomerLimit: Number(perCust) || 1,
      validFrom: now.toISOString(),
      validUntil: until.toISOString(),
      isPublicBanner,
      isActive: true,
    };
    const r = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const j = await r.json();
    if (!r.ok) toast(j.error ?? "Failed to create coupon", "error");
    else {
      toast(`Coupon ${body.code} created!`, "success");
      setOpen(false);
      setCode("");
      setTitle("");
      await load();
    }
  }

  async function toggleActive(c: CouponDoc) {
    const r = await fetch(`/api/admin/coupons/${c._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    if (r.ok) {
      toast(`Coupon ${c.code} ${!c.isActive ? "activated" : "paused"}`, "success");
      await load();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Coupons & Offers
          </h1>
          <p className="text-xs text-[#725A4E]">
            Fixed or percentage discounts with usage caps, min cart & zone/product scopes.
          </p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" /> New Coupon
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {coupons.map((c) => (
          <Card key={c._id} className="p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-lg font-bold text-[#2A1A12] bg-[#FAF2E1] border border-dashed border-[#B68B4C] px-2.5 py-0.5 rounded-lg">
                  {c.code}
                </span>
                <h3 className="font-semibold text-sm text-[#2A1A12] mt-2">{c.title}</h3>
                <p className="text-xs text-[#725A4E]">{c.description}</p>
              </div>
              <Switch checked={c.isActive} onChange={() => void toggleActive(c)} label={`Toggle ${c.code}`} />
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <Badge variant="gold">
                {c.discountType === "fixed"
                  ? `${formatINR(c.discountValue)} OFF`
                  : `${c.discountValue}% OFF${c.maxDiscountPaise ? ` (max ${formatINR(c.maxDiscountPaise)})` : ""}`}
              </Badge>
              <Badge variant="neutral">Min {formatINR(c.minCartPaise)}</Badge>
              <Badge variant="neutral">
                Used {c.usedCount}/{c.usageLimit ?? "∞"}
              </Badge>
              {c.isPublicBanner && <Badge variant="success">Featured on Home</Badge>}
            </div>
          </Card>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Create Coupon">
        <form onSubmit={createCoupon} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Code *</Label><Input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono uppercase" placeholder="FESTIVE15" /></div>
            <div><Label>Type</Label><Select value={discountType} onChange={(e) => setDiscountType(e.target.value as "fixed" | "percentage")}><option value="fixed">Fixed (₹)</option><option value="percentage">Percentage (%)</option></Select></div>
            <div><Label>{discountType === "fixed" ? "Amount (₹)" : "Percent (%)"}</Label><Input required type="number" min="1" value={discountVal} onChange={(e) => setDiscountVal(e.target.value)} /></div>
            <div><Label>Min Cart (₹)</Label><Input type="number" min="0" value={minCart} onChange={(e) => setMinCart(e.target.value)} /></div>
            <div><Label>Max Discount (₹, optional)</Label><Input type="number" min="1" value={maxDisc} onChange={(e) => setMaxDisc(e.target.value)} /></div>
            <div><Label>Total Usage Limit</Label><Input type="number" min="1" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} /></div>
            <div><Label>Per Customer Limit</Label><Input type="number" min="1" value={perCust} onChange={(e) => setPerCust(e.target.value)} /></div>
            <div><Label>Valid For (Days)</Label><Input type="number" min="1" value={validUntilDays} onChange={(e) => setValidUntilDays(e.target.value)} /></div>
          </div>
          <div><Label>Title *</Label><Input required value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><Label>Description</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={isPublicBanner} onChange={(e) => setIsPublicBanner(e.target.checked)} className="accent-[#3D2418]" /> Show on storefront offers banner</label>
          <Button type="submit">Create Coupon</Button>
        </form>
      </Modal>
    </div>
  );
}
