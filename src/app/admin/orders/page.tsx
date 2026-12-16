"use client";

import * as React from "react";
import Link from "next/link";
import { Search, RefreshCw, ArrowRight } from "lucide-react";
import { Button, Card, Input, Select } from "@/components/ui/primitives";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/brand/SognoBrand";
import { formatINR } from "@/lib/domain/money";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { OrderStatus, PaymentStatus } from "@/lib/domain/types";

interface OrderRow {
  _id: string;
  orderNumber: string;
  createdAt: string;
  customerSnapshot: { name: string; phone: string };
  fulfillmentType: "delivery" | "pickup";
  addressSnapshot: { locality?: string } | null;
  deliveryCalcSnapshot: { zoneName?: string; distanceKm: number };
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: string;
  totalsSnapshot: { grandTotalPaise: number };
  slotSnapshot: { label: string };
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = React.useState<OrderRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [orderStatus, setOrderStatus] = React.useState("");
  const [paymentStatus, setPaymentStatus] = React.useState("");
  const [fulfillmentType, setFulfillmentType] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (orderStatus) qs.set("orderStatus", orderStatus);
    if (paymentStatus) qs.set("paymentStatus", paymentStatus);
    if (fulfillmentType) qs.set("fulfillmentType", fulfillmentType);

    try {
      const res = await fetch(`/api/admin/orders?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setOrders(d.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, orderStatus, paymentStatus, fulfillmentType]);

  React.useEffect(() => {
    const t = setTimeout(() => void load(), 180);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Orders
          </h1>
          <p className="text-xs text-[#725A4E]">
            Search by order number, customer, phone, locality, or UTR reference.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#8E7A6E] absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search SOG-..., name, phone, UTR..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)}>
          <option value="">All Order Statuses</option>
          <option value="awaiting_payment">Awaiting payment</option>
          <option value="payment_review">Payment review</option>
          <option value="confirmed">Confirmed</option>
          <option value="preparing">Preparing</option>
          <option value="ready_for_pickup">Ready for pickup</option>
          <option value="out_for_delivery">Out for delivery</option>
          <option value="delivered">Delivered</option>
          <option value="picked_up">Picked up</option>
          <option value="cancelled">Cancelled</option>
          <option value="expired">Expired</option>
          <option value="failed_delivery">Failed delivery</option>
        </Select>
        <Select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
          <option value="">All Payment Statuses</option>
          <option value="pending_payment">Pending payment</option>
          <option value="proof_submitted">Proof submitted</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="expired">Expired</option>
          <option value="cash_due">Cash due</option>
          <option value="cash_collected">Cash collected</option>
          <option value="partially_refunded">Partially refunded</option>
          <option value="refunded">Refunded</option>
        </Select>
        <Select value={fulfillmentType} onChange={(e) => setFulfillmentType(e.target.value)}>
          <option value="">Delivery & Pickup</option>
          <option value="delivery">Delivery only</option>
          <option value="pickup">Self-Pickup only</option>
        </Select>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2EAE0] text-[#4E3427] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Fulfillment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D7]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#725A4E]">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#725A4E]">
                    No orders match your filters.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o._id} className="hover:bg-[#FAF6F0]/70">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-[#2A1A12]">{o.orderNumber}</p>
                      <p className="text-[11px] text-[#725A4E]">{formatISTTimestamp(o.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#2A1A12]">{o.customerSnapshot.name}</p>
                      <p className="text-[11px] text-[#725A4E]">{o.customerSnapshot.phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold capitalize">{o.fulfillmentType}</p>
                      <p className="text-[11px] text-[#725A4E]">
                        {o.fulfillmentType === "pickup"
                          ? "MDA Kitchen"
                          : o.deliveryCalcSnapshot.zoneName || o.addressSnapshot?.locality}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={o.orderStatus} />
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <PaymentStatusBadge status={o.paymentStatus} />
                      <p className="text-[10px] uppercase text-[#725A4E]">{o.paymentMethod}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#2A1A12]">
                      {formatINR(o.totalsSnapshot.grandTotalPaise)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/orders/${o._id}`}>
                        <Button size="sm" variant="secondary">
                          Manage <ArrowRight className="h-3 w-3" />
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
