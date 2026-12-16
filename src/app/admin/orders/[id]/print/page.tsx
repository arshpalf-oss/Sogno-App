"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { formatINR } from "@/lib/domain/money";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { OrderDoc } from "@/lib/domain/types";

interface PrintData {
  order: OrderDoc;
  storeInfo: {
    businessName: string;
    legalName: string;
    storeAddress: string;
    gstin: string;
    fssaiNumber: string;
    supportPhone: string;
  };
}

export default function OrderPrintPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = React.useState<PrintData | null>(null);

  React.useEffect(() => {
    fetch(`/api/admin/orders/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d));
  }, [id]);

  if (!data) {
    return <div className="p-10 text-sm">Loading printable invoice...</div>;
  }

  const { order, storeInfo } = data;

  return (
    <div className="min-h-screen bg-white text-black p-6 sm:p-10 max-w-3xl mx-auto">
      <div className="no-print flex justify-end mb-6">
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print Packing Slip / Receipt
        </Button>
      </div>

      <div className="border border-neutral-300 rounded-xl p-6 space-y-6">
        <div className="flex justify-between items-start border-b border-neutral-300 pb-4">
          <div>
            <h1 className="font-display text-4xl font-bold">{storeInfo.businessName}</h1>
            <p className="text-xs text-neutral-600">{storeInfo.legalName}</p>
            <p className="text-xs text-neutral-600">{storeInfo.storeAddress}</p>
            <p className="text-xs text-neutral-600">
              GSTIN: {storeInfo.gstin} · FSSAI: {storeInfo.fssaiNumber}
            </p>
          </div>
          <div className="text-right text-xs">
            <p className="font-bold uppercase tracking-wider text-neutral-500">
              Packing Slip & Receipt
            </p>
            <p className="font-mono text-lg font-bold mt-1">{order.orderNumber}</p>
            <p>{formatISTTimestamp(order.createdAt)}</p>
            <p className="font-semibold uppercase mt-1">{order.fulfillmentType}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <p className="font-bold uppercase text-neutral-500 mb-1">Recipient</p>
            <p className="font-semibold">{order.customerSnapshot.name}</p>
            <p>{order.customerSnapshot.phone}</p>
          </div>
          <div>
            <p className="font-bold uppercase text-neutral-500 mb-1">
              {order.fulfillmentType === "pickup" ? "Pickup Window" : "Deliver To"}
            </p>
            {order.fulfillmentType === "pickup" ? (
              <p>{order.slotSnapshot.label}</p>
            ) : order.addressSnapshot ? (
              <p>
                {order.addressSnapshot.line1}, {order.addressSnapshot.locality},{" "}
                {order.addressSnapshot.city} – {order.addressSnapshot.pinCode}
                <br />
                {order.slotSnapshot.label}
              </p>
            ) : null}
          </div>
        </div>

        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-y border-neutral-300 text-left">
              <th className="py-2">Item (Eggless · Pure Veg)</th>
              <th className="py-2 text-center">Qty</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {order.itemsSnapshot.map((item, i) => (
              <tr key={i}>
                <td className="py-2.5">
                  <p className="font-semibold">
                    {item.name} — {item.variantName}
                  </p>
                  {item.addOns.length > 0 && (
                    <p className="text-[11px] text-neutral-600">
                      + {item.addOns.map((a) => a.name).join(", ")}
                    </p>
                  )}
                  {item.note && (
                    <p className="text-[11px] italic text-neutral-600">Note: {item.note}</p>
                  )}
                </td>
                <td className="py-2.5 text-center">{item.quantity}</td>
                <td className="py-2.5 text-right">{formatINR(item.lineTotalPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end">
          <div className="w-64 space-y-1 text-xs">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(order.totalsSnapshot.itemsSubtotalPaise)}</span></div>
            {order.totalsSnapshot.discountPaise > 0 && (
              <div className="flex justify-between"><span>Discount</span><span>−{formatINR(order.totalsSnapshot.discountPaise)}</span></div>
            )}
            <div className="flex justify-between"><span>Packaging</span><span>{formatINR(order.totalsSnapshot.packagingFeePaise)}</span></div>
            <div className="flex justify-between"><span>Delivery</span><span>{formatINR(order.totalsSnapshot.deliveryFeePaise)}</span></div>
            {order.totalsSnapshot.taxPaise > 0 && (
              <div className="flex justify-between"><span>GST ({order.totalsSnapshot.gstRatePercent}%)</span><span>{formatINR(order.totalsSnapshot.taxPaise)}</span></div>
            )}
            <div className="flex justify-between font-bold text-sm border-t border-neutral-300 pt-1.5">
              <span>Total ({order.paymentMethod.toUpperCase()})</span>
              <span>{formatINR(order.totalsSnapshot.grandTotalPaise)}</span>
            </div>
            <p className="text-[11px] text-neutral-600 text-right">
              Payment Status: {order.paymentStatus}
            </p>
          </div>
        </div>

        {order.giftMessage && (
          <div className="border border-dashed border-neutral-400 rounded-lg p-3 text-xs">
            <strong>Gift Message:</strong> {order.giftMessage}
          </div>
        )}

        <p className="text-[11px] text-neutral-600 border-t border-neutral-200 pt-3 text-center">
          Keep refrigerated at 2–5°C. Best enjoyed chilled within 48 hours. 100% Eggless • Pure Vegetarian.
          Support: {storeInfo.supportPhone}
        </p>
      </div>
    </div>
  );
}
