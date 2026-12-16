"use client";

import * as React from "react";
import { Download } from "lucide-react";
import { Button, Card } from "@/components/ui/primitives";
import { useAdminAuth } from "@/components/admin/AdminShell";
import { formatINR } from "@/lib/domain/money";

interface ReportPayload {
  summary: {
    totalOrders: number;
    validOrders: number;
    cancelledOrders: number;
    expiredOrders: number;
    totalRevenuePaise: number;
    avgOrderValuePaise: number;
    avgVerificationTurnaroundMins: number;
    verifiedCount: number;
  };
  productSales: Array<{ name: string; category: string; qty: number; revenuePaise: number }>;
  categorySales: Array<{ name: string; qty: number; revenuePaise: number }>;
  deliveryAreas: Array<{ area: string; orders: number; revenuePaise: number }>;
  couponUsage: Array<{ code: string; redemptions: number; discountPaise: number }>;
}

export default function AdminReportsPage() {
  const { hasPerm } = useAdminAuth();
  const [data, setData] = React.useState<ReportPayload | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/reports", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, []);

  if (!data) return <Card className="p-8 text-sm text-[#725A4E]">Loading reports...</Card>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Sales & Operations Reports
          </h1>
          <p className="text-xs text-[#725A4E]">
            Product, category, Moradabad delivery area, coupon, and verification SLA metrics.
          </p>
        </div>
        {hasPerm("reports:export_csv") && (
          <a href="/api/admin/reports/export">
            <Button size="sm">
              <Download className="h-4 w-4" /> Export Orders CSV
            </Button>
          </a>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4"><p className="text-[11px] uppercase text-[#725A4E] font-semibold">Net Revenue</p><p className="text-2xl font-bold mt-1">{formatINR(data.summary.totalRevenuePaise)}</p></Card>
        <Card className="p-4"><p className="text-[11px] uppercase text-[#725A4E] font-semibold">Avg Order Value</p><p className="text-2xl font-bold mt-1">{formatINR(data.summary.avgOrderValuePaise)}</p></Card>
        <Card className="p-4"><p className="text-[11px] uppercase text-[#725A4E] font-semibold">Valid / Cancelled / Expired</p><p className="text-lg font-bold mt-1">{data.summary.validOrders} / {data.summary.cancelledOrders} / {data.summary.expiredOrders}</p></Card>
        <Card className="p-4"><p className="text-[11px] uppercase text-[#725A4E] font-semibold">UPI Verify SLA</p><p className="text-2xl font-bold mt-1">{data.summary.avgVerificationTurnaroundMins}m</p><p className="text-[10px] text-[#725A4E]">{data.summary.verifiedCount} verified</p></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Product Sales</h2>
          {data.productSales.length === 0 ? <p className="text-xs text-[#725A4E]">No sales data yet.</p> : (
            <div className="divide-y divide-[#EFE5D7] text-xs">
              {data.productSales.map((p) => (
                <div key={p.name} className="flex justify-between py-2">
                  <div><p className="font-semibold">{p.name}</p><p className="text-[#725A4E]">{p.category} · {p.qty} units</p></div>
                  <span className="font-bold">{formatINR(p.revenuePaise)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Delivery Areas (Moradabad)</h2>
          {data.deliveryAreas.length === 0 ? <p className="text-xs text-[#725A4E]">No delivery data yet.</p> : (
            <div className="divide-y divide-[#EFE5D7] text-xs">
              {data.deliveryAreas.map((a) => (
                <div key={a.area} className="flex justify-between py-2">
                  <div><p className="font-semibold">{a.area}</p><p className="text-[#725A4E]">{a.orders} orders</p></div>
                  <span className="font-bold">{formatINR(a.revenuePaise)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Category Sales</h2>
          {data.categorySales.length === 0 ? <p className="text-xs text-[#725A4E]">No data yet.</p> : (
            <div className="divide-y divide-[#EFE5D7] text-xs">
              {data.categorySales.map((c) => (
                <div key={c.name} className="flex justify-between py-2">
                  <span>{c.name} ({c.qty})</span>
                  <span className="font-bold">{formatINR(c.revenuePaise)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold">Coupon Usage</h2>
          {data.couponUsage.length === 0 ? <p className="text-xs text-[#725A4E]">No coupon redemptions yet.</p> : (
            <div className="divide-y divide-[#EFE5D7] text-xs">
              {data.couponUsage.map((c) => (
                <div key={c.code} className="flex justify-between py-2">
                  <span className="font-mono font-bold">{c.code} ({c.redemptions}×)</span>
                  <span className="font-bold text-[#266044]">−{formatINR(c.discountPaise)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
