"use client";

import * as React from "react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { CustomerDoc } from "@/lib/domain/types";

export default function AdminCustomersPage() {
  const { toast } = useToast();
  const [customers, setCustomers] = React.useState<CustomerDoc[]>([]);

  const load = React.useCallback(async () => {
    const r = await fetch("/api/admin/customers", { cache: "no-store" });
    if (r.ok) setCustomers((await r.json()).customers ?? []);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function toggleCodBlock(c: CustomerDoc) {
    const r = await fetch("/api/admin/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        normalizedPhone: c.normalizedPhone,
        isCodBlocked: !c.isCodBlocked,
      }),
    });
    if (r.ok) {
      toast(`COD ${!c.isCodBlocked ? "blocked" : "allowed"} for ${c.name}`, "success");
      await load();
    } else {
      toast("Permission denied or update failed", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
          Customers
        </h1>
        <p className="text-xs text-[#725A4E]">
          Guest profiles indexed internally by normalized Indian E.164 phone number.
        </p>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2EAE0] uppercase text-[10px] text-[#4E3427]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Consents</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Spent</th>
                <th className="px-4 py-3">Last Order</th>
                <th className="px-4 py-3 text-right">COD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D7]">
              {customers.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-[#725A4E]">No customers yet.</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c._id}>
                    <td className="px-4 py-3 font-semibold text-[#2A1A12]">{c.name}</td>
                    <td className="px-4 py-3 font-mono">{c.normalizedPhone}</td>
                    <td className="px-4 py-3 space-x-1">
                      {c.whatsappTransactionalConsent && <Badge variant="success">WA Txn</Badge>}
                      {c.marketingConsent && <Badge variant="gold">Mktg</Badge>}
                    </td>
                    <td className="px-4 py-3">{c.totalOrders} ({c.completedOrders} done)</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(c.totalSpentPaise)}</td>
                    <td className="px-4 py-3 text-[#725A4E]">{c.lastOrderAt ? formatISTTimestamp(c.lastOrderAt) : "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant={c.isCodBlocked ? "danger" : "outline"} onClick={() => void toggleCodBlock(c)}>
                        {c.isCodBlocked ? "Blocked" : "Allowed"}
                      </Button>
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
