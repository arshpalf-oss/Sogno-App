"use client";

import * as React from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  ShoppingBag,
  IndianRupee,
  BadgeAlert,
  Clock,
  Truck,
  Store,
  AlertTriangle,
  MessageSquareWarning,
  ArrowRight,
} from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { formatINR } from "@/lib/domain/money";

interface DashboardData {
  todayDateKey: string;
  kpis: {
    todayOrdersCount: number;
    totalOrdersCount: number;
    todaySalesPaise: number;
    totalSalesPaise: number;
    pendingVerificationCount: number;
    pendingPaymentTotalPaise: number;
    expiredOrdersCount: number;
    expiredTotalPaise: number;
    deliveryCount: number;
    pickupCount: number;
    preparingCount: number;
    scheduledCount: number;
    whatsappFailuresCount: number;
  };
  revenueSeries: Array<{ dateKey: string; orders: number; revenuePaise: number }>;
  lowStockItems: Array<{ productName: string; variantName: string; remaining: number | null; status: string }>;
  upcomingSlots: Array<{ slotId: string; label: string; booked: number; maxOrders: number }>;
  recentNotifications: Array<{ _id: string; severity: string; title: string; message: string; createdAt: string }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = React.useState<DashboardData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/dashboard", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error("Unable to load dashboard.");
        setData((await r.json()) as DashboardData);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return <Card className="p-6 text-sm text-[#A63D2F]">{error}</Card>;
  }
  if (!data) {
    return <Card className="p-8 text-sm text-[#725A4E]">Loading dashboard metrics...</Card>;
  }

  const { kpis } = data;
  const chartData = data.revenueSeries.map((d) => ({
    day: d.dateKey.slice(5),
    revenue: Math.round(d.revenuePaise / 100),
    orders: d.orders,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#805B22]">
            IST Operations · {data.todayDateKey}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Store Dashboard
          </h1>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/payments">
            <Button variant={kpis.pendingVerificationCount > 0 ? "gold" : "secondary"} size="sm">
              <BadgeAlert className="h-4 w-4" />
              Payment Queue ({kpis.pendingVerificationCount})
            </Button>
          </Link>
          <Link href="/admin/orders">
            <Button size="sm">
              All Orders <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#725A4E] flex items-center gap-1.5">
            <ShoppingBag className="h-3.5 w-3.5 text-[#805B22]" /> Today’s Orders
          </p>
          <p className="text-2xl sm:text-3xl font-bold text-[#2A1A12]">
            {kpis.todayOrdersCount}
          </p>
          <p className="text-[11px] text-[#725A4E]">{kpis.totalOrdersCount} total</p>
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#725A4E] flex items-center gap-1.5">
            <IndianRupee className="h-3.5 w-3.5 text-[#266044]" /> Total Sales
          </p>
          <p className="text-2xl sm:text-3xl font-bold text-[#2A1A12]">
            {formatINR(kpis.totalSalesPaise)}
          </p>
          <p className="text-[11px] text-[#266044]">
            Today: {formatINR(kpis.todaySalesPaise)}
          </p>
        </Card>

        <Card className={`p-4 space-y-1 ${kpis.pendingVerificationCount > 0 ? "border-[#B68B4C] bg-[#FAF2E1]/60" : ""}`}>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#805B22] flex items-center gap-1.5">
            <BadgeAlert className="h-3.5 w-3.5" /> Verify Queue
          </p>
          <p className="text-2xl sm:text-3xl font-bold text-[#2A1A12]">
            {kpis.pendingVerificationCount}
          </p>
          <p className="text-[11px] text-[#6B5346]">
            Pending total: {formatINR(kpis.pendingPaymentTotalPaise)}
          </p>
        </Card>

        <Card className="p-4 space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#725A4E] flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#A63D2F]" /> Expired Unpaid
          </p>
          <p className="text-2xl sm:text-3xl font-bold text-[#2A1A12]">
            {kpis.expiredOrdersCount}
          </p>
          <p className="text-[11px] text-[#725A4E]">
            {formatINR(kpis.expiredTotalPaise)} released
          </p>
        </Card>
      </div>

      {/* Secondary operational metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-3.5 flex items-center gap-3">
          <Truck className="h-5 w-5 text-[#805B22]" />
          <div>
            <p className="text-lg font-bold">{kpis.deliveryCount}</p>
            <p className="text-[11px] text-[#725A4E]">Delivery orders</p>
          </div>
        </Card>
        <Card className="p-3.5 flex items-center gap-3">
          <Store className="h-5 w-5 text-[#805B22]" />
          <div>
            <p className="text-lg font-bold">{kpis.pickupCount}</p>
            <p className="text-[11px] text-[#725A4E]">Self-pickup</p>
          </div>
        </Card>
        <Card className="p-3.5 flex items-center gap-3">
          <ShoppingBag className="h-5 w-5 text-[#266044]" />
          <div>
            <p className="text-lg font-bold">{kpis.preparingCount}</p>
            <p className="text-[11px] text-[#725A4E]">Preparing · {kpis.scheduledCount} sched.</p>
          </div>
        </Card>
        <Card className="p-3.5 flex items-center gap-3">
          <MessageSquareWarning className="h-5 w-5 text-[#A63D2F]" />
          <div>
            <p className="text-lg font-bold">{kpis.whatsappFailuresCount}</p>
            <p className="text-[11px] text-[#725A4E]">WA failures</p>
          </div>
        </Card>
      </div>

      {/* Revenue Chart + Slots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
            Revenue Trend (₹ INR)
          </h2>
          {chartData.length === 0 ? (
            <p className="text-xs text-[#725A4E] py-12 text-center">
              Confirmed sales will plot here as orders come in.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="sognoGold" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B68B4C" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#B68B4C" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EDE2D3" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#725A4E" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#725A4E" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Sales (₹)"
                    stroke="#3D2418"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#sognoGold)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-4 p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
            Today’s Slots
          </h2>
          <div className="space-y-2.5 text-xs">
            {data.upcomingSlots.map((s) => (
              <div
                key={s.slotId}
                className="flex items-center justify-between rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] px-3 py-2.5"
              >
                <span className="font-medium text-[#2A1A12]">{s.label}</span>
                <Badge variant={s.booked >= s.maxOrders ? "danger" : "neutral"}>
                  {s.booked} / {s.maxOrders}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Low Stock + Recent Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#2A1A12] flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-[#9B6010]" />
            Low / Out-of-Stock Items
          </h2>
          {data.lowStockItems.length === 0 ? (
            <p className="text-xs text-[#266044]">All menu items have healthy daily stock.</p>
          ) : (
            <div className="divide-y divide-[#EFE5D7] text-xs">
              {data.lowStockItems.map((item, i) => (
                <div key={i} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[#2A1A12]">{item.productName}</p>
                    <p className="text-[#725A4E]">{item.variantName}</p>
                  </div>
                  <Badge variant={item.remaining === 0 ? "danger" : "warning"}>
                    {item.remaining === 0 ? "Out of stock" : `${item.remaining} left`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
            Recent Operations Activity
          </h2>
          {data.recentNotifications.length === 0 ? (
            <p className="text-xs text-[#725A4E]">No recent alerts.</p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {data.recentNotifications.slice(0, 8).map((n) => (
                <div
                  key={n._id}
                  className="rounded-xl border border-[#EFE5D7] bg-[#FAF6F0] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-[#2A1A12]">{n.title}</p>
                    <Badge
                      variant={
                        n.severity === "urgent"
                          ? "danger"
                          : n.severity === "warning"
                          ? "warning"
                          : "neutral"
                      }
                    >
                      {n.severity}
                    </Badge>
                  </div>
                  <p className="text-[#6B5346] mt-0.5">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
