"use client";

import * as React from "react";
import { Badge, Card } from "@/components/ui/primitives";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { WhatsAppMessageLogDoc } from "@/lib/domain/types";

export default function AdminWhatsAppPage() {
  const [logs, setLogs] = React.useState<WhatsAppMessageLogDoc[]>([]);
  const [templates, setTemplates] = React.useState<Array<{ key: string; label: string; metaTemplateName: string; description: string }>>([]);

  React.useEffect(() => {
    fetch("/api/admin/whatsapp", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setLogs(d.logs ?? []);
          setTemplates(d.templates ?? []);
        }
      });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
          WhatsApp Logs & Templates
        </h1>
        <p className="text-xs text-[#725A4E]">
          13 approved Meta Cloud API template slots with idempotent webhook status tracking.
        </p>
      </div>

      <Card className="p-5 space-y-3">
        <h2 className="font-display text-2xl font-semibold">Message Log</h2>
        {logs.length === 0 ? (
          <p className="text-xs text-[#725A4E]">No messages dispatched yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F2EAE0] text-[10px] uppercase">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Order</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Template</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Preview</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE5D7]">
                {logs.map((l) => (
                  <tr key={l._id}>
                    <td className="px-3 py-2 whitespace-nowrap text-[#725A4E]">{formatISTTimestamp(l.createdAt)}</td>
                    <td className="px-3 py-2 font-mono">{l.orderNumber || "—"}</td>
                    <td className="px-3 py-2 font-mono">{l.normalizedPhone}</td>
                    <td className="px-3 py-2">{l.templateKey || l.direction}</td>
                    <td className="px-3 py-2">
                      <Badge variant={l.status === "failed" ? "danger" : "success"}>{l.status}</Badge>
                    </td>
                    <td className="px-3 py-2 max-w-xs truncate">{l.bodyPreview}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {templates.map((t) => (
          <Card key={t.key} className="p-4 space-y-1">
            <p className="font-semibold text-xs text-[#2A1A12]">{t.label}</p>
            <p className="font-mono text-[10px] text-[#805B22]">{t.metaTemplateName}</p>
            <p className="text-[11px] text-[#6B5346]">{t.description}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
