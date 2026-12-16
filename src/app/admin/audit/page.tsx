"use client";

import * as React from "react";
import { Badge, Card } from "@/components/ui/primitives";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { AdminAuditLogDoc } from "@/lib/domain/types";

export default function AdminAuditPage() {
  const [logs, setLogs] = React.useState<AdminAuditLogDoc[]>([]);

  React.useEffect(() => {
    fetch("/api/admin/audit", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setLogs(d?.logs ?? []));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
          Immutable Audit Log
        </h1>
        <p className="text-xs text-[#725A4E]">
          Tracks every administrative, financial, payment verification, settings, and RBAC event.
        </p>
      </div>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F2EAE0] text-[10px] uppercase">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D7]">
              {logs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-[#725A4E]">No audit entries yet.</td></tr>
              ) : (
                logs.map((l) => (
                  <tr key={l._id}>
                    <td className="px-4 py-3 whitespace-nowrap text-[#725A4E]">{formatISTTimestamp(l.createdAt)}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{l.actorName}</p>
                      <Badge variant="gold">{l.actorRole}</Badge>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-[#2A1A12]">{l.action}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">{l.entityType} / {l.entityId}</td>
                    <td className="px-4 py-3 text-[#5C4437]">{l.reason || "—"}</td>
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
