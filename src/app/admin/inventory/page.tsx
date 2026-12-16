"use client";

import * as React from "react";
import { RefreshCw, Save } from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";

interface StockRow {
  productId: string;
  productName: string;
  variantId: string;
  variantName: string;
  sku: string;
  scope: string;
  dateKey: string;
  totalCapacity: number | null;
  reservedCount: number;
  committedCount: number;
  available: number | null;
}

export default function AdminInventoryPage() {
  const { toast } = useToast();
  const [dateKey, setDateKey] = React.useState("");
  const [rows, setRows] = React.useState<StockRow[]>([]);
  const [draftCaps, setDraftCaps] = React.useState<Record<string, string>>({});

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/inventory", { cache: "no-store" });
    if (res.ok) {
      const d = await res.json();
      setDateKey(d.dateKey);
      setRows(d.rows ?? []);
      const map: Record<string, string> = {};
      for (const r of d.rows ?? []) {
        map[r.variantId] = r.totalCapacity === null ? "" : String(r.totalCapacity);
      }
      setDraftCaps(map);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function saveRow(row: StockRow) {
    const raw = (draftCaps[row.variantId] ?? "").trim();
    const totalCapacity = raw === "" ? null : Math.max(0, Number(raw));
    const res = await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: row.productId,
        variantId: row.variantId,
        dateKey,
        totalCapacity,
      }),
    });
    if (res.ok) {
      toast(`Updated stock for ${row.productName} (${row.variantName})`, "success");
      await load();
    } else {
      toast("Failed to update inventory", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Daily Inventory
          </h1>
          <p className="text-xs text-[#725A4E]">
            IST Date: {dateKey} · Leave capacity blank for unlimited stock. Reserved counts are held by unpaid orders.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2EAE0] text-[#4E3427] uppercase text-[10px]">
              <tr>
                <th className="px-4 py-3">Product / Variant</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Reserved</th>
                <th className="px-4 py-3">Committed</th>
                <th className="px-4 py-3">Available</th>
                <th className="px-4 py-3">Daily Capacity</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D7]">
              {rows.map((r) => (
                <tr key={r.variantId}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#2A1A12]">{r.productName}</p>
                    <p className="text-[#725A4E]">{r.variantName}</p>
                  </td>
                  <td className="px-4 py-3 font-mono">{r.sku}</td>
                  <td className="px-4 py-3">{r.reservedCount}</td>
                  <td className="px-4 py-3">{r.committedCount}</td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        r.available === null
                          ? "neutral"
                          : r.available === 0
                          ? "danger"
                          : r.available <= 4
                          ? "warning"
                          : "success"
                      }
                    >
                      {r.available === null ? "Unlimited" : `${r.available} left`}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 w-36">
                    <Input
                      type="number"
                      min="0"
                      placeholder="Unlimited"
                      value={draftCaps[r.variantId] ?? ""}
                      onChange={(e) =>
                        setDraftCaps((prev) => ({ ...prev, [r.variantId]: e.target.value }))
                      }
                      className="h-9 text-xs"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="secondary" onClick={() => void saveRow(r)}>
                      <Save className="h-3.5 w-3.5" /> Save
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
