"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  Send,
  Truck,
  CheckCircle2,
  Eye,
  RotateCcw,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  Select,
  Separator,
  Textarea,
} from "@/components/ui/primitives";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/brand/SognoBrand";
import { useAdminAuth } from "@/components/admin/AdminShell";
import { useToast } from "@/components/ui/toast";
import { formatINR, toPaise } from "@/lib/domain/money";
import { ORDER_STATUS_LABELS } from "@/lib/domain/state-machine";
import { formatISTTimestamp } from "@/lib/domain/time";
import type { OrderDoc, OrderStatus, WhatsAppTemplateKey } from "@/lib/domain/types";

interface DetailPayload {
  order: OrderDoc;
  events: Array<{ _id: string; actorName: string; publicMessage: string; internalNote?: string; createdAt: string }>;
  payments: Array<{ _id: string; type: string; method: string; amountPaise: number; status: string; utrNumber?: string; reason?: string; actorName?: string; createdAt: string }>;
  proofs: Array<{ _id: string; originalFileName: string; mimeType: string; utrNumber?: string; signedUrl: string | null }>;
  whatsappLogs: Array<{ _id: string; direction: string; templateKey?: string; bodyPreview: string; status: string; createdAt: string }>;
  auditLogs: Array<{ _id: string; actorName: string; action: string; reason?: string; createdAt: string }>;
  allowedNextStatuses: OrderStatus[];
}

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPerm } = useAdminAuth();
  const { toast } = useToast();
  const [data, setData] = React.useState<DetailPayload | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [reason, setReason] = React.useState("");
  const [collectCod, setCollectCod] = React.useState(true);
  const [noteText, setNoteText] = React.useState("");

  // Delivery assignment
  const [assigneeType, setAssigneeType] = React.useState<"unassigned" | "internal" | "third_party">("unassigned");
  const [riderName, setRiderName] = React.useState("");
  const [riderPhone, setRiderPhone] = React.useState("");
  const [externalRef, setExternalRef] = React.useState("");
  const [assignNotes, setAssignNotes] = React.useState("");

  // Manual WhatsApp
  const [waTemplate, setWaTemplate] = React.useState<WhatsAppTemplateKey>("staff_support_reply");
  const [waCustomMsg, setWaCustomMsg] = React.useState("");

  // Refund
  const [refundRupees, setRefundRupees] = React.useState("");
  const [refundReason, setRefundReason] = React.useState("");
  const [refundRef, setRefundRef] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as DetailPayload;
        setData(json);
        setAssigneeType(json.order.deliveryAssignment.assigneeType);
        setRiderName(json.order.deliveryAssignment.name ?? "");
        setRiderPhone(json.order.deliveryAssignment.phone ?? "");
        setExternalRef(json.order.deliveryAssignment.externalRef ?? "");
        setAssignNotes(json.order.deliveryAssignment.notes ?? "");
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(toStatus: OrderStatus) {
    const needsReason = toStatus === "cancelled" || toStatus === "failed_delivery";
    let finalReason = reason.trim();
    if (needsReason && finalReason.length < 3) {
      const promptVal = window.prompt(`Enter mandatory reason for "${ORDER_STATUS_LABELS[toStatus]}":`);
      if (!promptVal || promptVal.trim().length < 3) return;
      finalReason = promptVal.trim();
    }
    const res = await fetch(`/api/admin/orders/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toStatus,
        reason: finalReason || undefined,
        collectCodNow: collectCod,
        restockOnCancel: true,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      toast(j.error ?? "Status update failed", "error");
      return;
    }
    setReason("");
    toast(`Order moved to ${ORDER_STATUS_LABELS[toStatus]}`, "success");
    await load();
  }

  async function saveAssignment(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/admin/orders/${id}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assigneeType,
        name: riderName,
        phone: riderPhone,
        externalRef,
        notes: assignNotes,
      }),
    });
    const j = await res.json();
    if (!res.ok) toast(j.error ?? "Assignment failed", "error");
    else {
      toast("Delivery assignment updated", "success");
      await load();
    }
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    const res = await fetch(`/api/admin/orders/${id}/note`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: noteText }),
    });
    if (res.ok) {
      setNoteText("");
      toast("Internal note saved", "success");
      await load();
    }
  }

  async function sendWa(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/admin/orders/${id}/resend-whatsapp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateKey: waTemplate, customMessage: waCustomMsg }),
    });
    if (res.ok) {
      setWaCustomMsg("");
      toast("WhatsApp update queued/sent!", "success");
      await load();
    } else {
      const j = await res.json();
      toast(j.error ?? "Failed to send WhatsApp", "error");
    }
  }

  async function submitRefund(e: React.FormEvent) {
    e.preventDefault();
    const paise = toPaise(Number(refundRupees));
    if (paise <= 0) return toast("Enter valid refund amount in ₹", "error");
    const res = await fetch(`/api/admin/orders/${id}/refund`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "refund",
        amountPaise: paise,
        reason: refundReason,
        referenceId: refundRef,
      }),
    });
    const j = await res.json();
    if (!res.ok) toast(j.error ?? "Refund failed", "error");
    else {
      setRefundRupees("");
      setRefundReason("");
      setRefundRef("");
      toast("Manual refund recorded with audit log", "success");
      await load();
    }
  }

  if (loading || !data) {
    return <Card className="p-8 text-sm text-[#725A4E]">Loading order details...</Card>;
  }

  const { order } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#805B22] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Orders
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mono text-2xl sm:text-3xl font-bold text-[#2A1A12]">
              {order.orderNumber}
            </h1>
            <OrderStatusBadge status={order.orderStatus} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </div>
          <p className="text-xs text-[#725A4E]">
            Placed {formatISTTimestamp(order.createdAt)} · {order.fulfillmentType.toUpperCase()} ·{" "}
            {order.slotSnapshot.label}
          </p>
        </div>

        <Link href={`/admin/orders/${order._id}/print`} target="_blank">
          <Button variant="outline" size="sm">
            <Printer className="h-4 w-4" /> Print Slip / Invoice
          </Button>
        </Link>
      </div>

      {/* Status Transition Controls */}
      {data.allowedNextStatuses.length > 0 && hasPerm("orders:update_status") && (
        <Card className="p-4 sm:p-5 space-y-3 border-[#D8C5A5] bg-[#FAF2E1]/40">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#805B22]">
            Permitted Order Transitions
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            {data.allowedNextStatuses.map((st) => (
              <Button
                key={st}
                size="sm"
                variant={st === "cancelled" || st === "failed_delivery" ? "danger" : "primary"}
                onClick={() => void updateStatus(st)}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark {ORDER_STATUS_LABELS[st]}
              </Button>
            ))}
          </div>
          {order.paymentStatus === "cash_due" && (
            <label className="inline-flex items-center gap-2 text-xs text-[#4E3427] cursor-pointer">
              <input
                type="checkbox"
                checked={collectCod}
                onChange={(e) => setCollectCod(e.target.checked)}
                className="accent-[#3D2418]"
              />
              Also mark COD cash ({formatINR(order.totalsSnapshot.grandTotalPaise)}) as collected when completing delivery/pickup
            </label>
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 space-y-5">
          {/* Customer, Address & Item Snapshots */}
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-bold uppercase tracking-wider text-[#725A4E] mb-1">Customer</p>
                <p className="font-semibold text-sm text-[#2A1A12]">{order.customerSnapshot.name}</p>
                <p className="font-mono text-[#4E3427]">{order.customerSnapshot.phone}</p>
                {order.customerSnapshot.email && <p>{order.customerSnapshot.email}</p>}
              </div>
              <div>
                <p className="font-bold uppercase tracking-wider text-[#725A4E] mb-1">
                  {order.fulfillmentType === "pickup" ? "Pickup Store" : "Delivery Address"}
                </p>
                {order.fulfillmentType === "pickup" ? (
                  <p className="text-[#4E3427]">{order.pickupStoreSnapshot?.address}</p>
                ) : order.addressSnapshot ? (
                  <p className="text-[#4E3427]">
                    {order.addressSnapshot.line1}
                    {order.addressSnapshot.line2 ? `, ${order.addressSnapshot.line2}` : ""},{" "}
                    {order.addressSnapshot.locality}, {order.addressSnapshot.city} –{" "}
                    {order.addressSnapshot.pinCode}
                    <br />
                    <span className="text-[#805B22]">
                      {order.deliveryCalcSnapshot.distanceKm} km · {order.deliveryCalcSnapshot.zoneName || "GPS"}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>

            <Separator />

            <div className="space-y-2.5 text-xs">
              {order.itemsSnapshot.map((item, i) => (
                <div key={i} className="flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#2A1A12]">
                      {item.quantity} × {item.name} ({item.variantName})
                    </p>
                    <p className="text-[#725A4E]">SKU: {item.sku} · {item.servingSize}</p>
                    {item.addOns.length > 0 && (
                      <p className="text-[#805B22]">+ {item.addOns.map((a) => a.name).join(", ")}</p>
                    )}
                    {item.note && <p className="italic text-[#5C4437]">Note: {item.note}</p>}
                  </div>
                  <span className="font-bold">{formatINR(item.lineTotalPaise)}</span>
                </div>
              ))}
            </div>

            <Separator />

            <div className="space-y-1 text-xs text-[#4E3427]">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatINR(order.totalsSnapshot.itemsSubtotalPaise)}</span></div>
              {order.totalsSnapshot.discountPaise > 0 && (
                <div className="flex justify-between text-[#266044]">
                  <span>Discount ({order.totalsSnapshot.couponCode})</span>
                  <span>−{formatINR(order.totalsSnapshot.discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between"><span>Packaging</span><span>{formatINR(order.totalsSnapshot.packagingFeePaise)}</span></div>
              <div className="flex justify-between"><span>Delivery</span><span>{formatINR(order.totalsSnapshot.deliveryFeePaise)}</span></div>
              {order.totalsSnapshot.taxPaise > 0 && (
                <div className="flex justify-between"><span>GST ({order.totalsSnapshot.gstRatePercent}%)</span><span>{formatINR(order.totalsSnapshot.taxPaise)}</span></div>
              )}
              <div className="flex justify-between text-base font-bold text-[#2A1A12] pt-1">
                <span>Grand Total</span>
                <span>{formatINR(order.totalsSnapshot.grandTotalPaise)}</span>
              </div>
              {order.totalsSnapshot.refundedTotalPaise > 0 && (
                <div className="flex justify-between text-[#A63D2F] font-semibold">
                  <span>Refunded</span>
                  <span>−{formatINR(order.totalsSnapshot.refundedTotalPaise)}</span>
                </div>
              )}
            </div>
          </Card>

          {/* Delivery Assignment */}
          {order.fulfillmentType === "delivery" && hasPerm("orders:assign_delivery") && (
            <Card className="p-5 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#2A1A12] flex items-center gap-2">
                <Truck className="h-5 w-5 text-[#B68B4C]" /> Delivery Assignment
              </h2>
              <form onSubmit={saveAssignment} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Assignment Type</Label>
                  <Select
                    value={assigneeType}
                    onChange={(e) => setAssigneeType(e.target.value as typeof assigneeType)}
                  >
                    <option value="unassigned">Unassigned / Manual</option>
                    <option value="internal">Internal Sogno Staff</option>
                    <option value="third_party">Third-Party Rider / Service</option>
                  </Select>
                </div>
                <div>
                  <Label>Rider / Staff Name</Label>
                  <Input value={riderName} onChange={(e) => setRiderName(e.target.value)} />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input value={riderPhone} onChange={(e) => setRiderPhone(e.target.value)} />
                </div>
                <div>
                  <Label>External Tracking Ref</Label>
                  <Input value={externalRef} onChange={(e) => setExternalRef(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Handover Notes</Label>
                  <Input value={assignNotes} onChange={(e) => setAssignNotes(e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Button type="submit" size="sm">Save Assignment</Button>
                </div>
              </form>
            </Card>
          )}

          {/* Event Timeline & Internal Notes */}
          <Card className="p-5 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
              Order Events & Notes
            </h2>
            <ol className="space-y-3 border-l-2 border-[#E4D8C7] pl-4 text-xs">
              {data.events.map((e) => (
                <li key={e._id}>
                  <p className="font-semibold text-[#2A1A12]">{e.publicMessage}</p>
                  {e.internalNote && (
                    <p className="text-[#805B22]">Note: {e.internalNote}</p>
                  )}
                  <p className="text-[#725A4E]">
                    {e.actorName} · {formatISTTimestamp(e.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
            {hasPerm("orders:add_note") && (
              <form onSubmit={addNote} className="flex gap-2 pt-2">
                <Input
                  placeholder="Add internal team note..."
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <Button type="submit" variant="secondary" size="md">Save</Button>
              </form>
            )}
          </Card>
        </div>

        {/* Right Column: Proofs, Refunds, WhatsApp, Audit */}
        <div className="lg:col-span-5 space-y-5">
          {/* Payment Proofs */}
          <Card className="p-5 space-y-3">
            <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
              Payment Records & Proofs
            </h2>
            {order.latestUtrNumber && (
              <p className="font-mono text-xs font-semibold rounded-lg bg-[#FAF2E1] px-3 py-2 text-[#3D2418]">
                Latest UTR: {order.latestUtrNumber}
              </p>
            )}
            {data.proofs.map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#E4D8C7] p-3 text-xs"
              >
                <span className="truncate">{p.originalFileName}</span>
                {p.signedUrl && (
                  <a href={p.signedUrl} target="_blank" rel="noopener noreferrer">
                    <Button size="sm" variant="outline">
                      <Eye className="h-3.5 w-3.5" /> Open
                    </Button>
                  </a>
                )}
              </div>
            ))}
            <div className="space-y-2 text-[11px] text-[#5C4437]">
              {data.payments.map((p) => (
                <div key={p._id} className="flex justify-between border-b border-[#F2EAE0] pb-1.5">
                  <span className="capitalize">
                    {p.type} · {p.status} {p.utrNumber ? `(${p.utrNumber})` : ""}
                  </span>
                  <span className="font-bold">{formatINR(p.amountPaise)}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Refund / Adjustment */}
          {hasPerm("orders:refund") && (
            <Card className="p-5 space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#2A1A12] flex items-center gap-2">
                <RotateCcw className="h-4 w-4 text-[#A63D2F]" /> Manual Refund Record
              </h2>
              <form onSubmit={submitRefund} className="space-y-2.5">
                <Input
                  type="number"
                  step="0.01"
                  placeholder="Amount in ₹ INR"
                  value={refundRupees}
                  onChange={(e) => setRefundRupees(e.target.value)}
                />
                <Input
                  placeholder="Bank/UPI refund ref ID (optional)"
                  value={refundRef}
                  onChange={(e) => setRefundRef(e.target.value)}
                />
                <Textarea
                  placeholder="Mandatory reason for refund..."
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="min-h-[60px]"
                  required
                />
                <Button type="submit" variant="danger" size="sm">
                  Record Refund
                </Button>
              </form>
            </Card>
          )}

          {/* WhatsApp Shortcut & Log */}
          {hasPerm("whatsapp:send") && (
            <Card className="p-5 space-y-3">
              <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
                WhatsApp Updates
              </h2>
              <form onSubmit={sendWa} className="space-y-2.5">
                <Select
                  value={waTemplate}
                  onChange={(e) => setWaTemplate(e.target.value as WhatsAppTemplateKey)}
                >
                  <option value="staff_support_reply">Staff Support Reply</option>
                  <option value="upi_payment_instructions">Resend UPI Instructions</option>
                  <option value="payment_reminder">Payment Reminder</option>
                  <option value="payment_verified_confirmed">Order Confirmed</option>
                  <option value="order_preparing">Preparing</option>
                  <option value="ready_for_pickup">Ready for Pickup</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="feedback_request">Feedback Request</option>
                </Select>
                <Input
                  placeholder="Optional custom note / reason"
                  value={waCustomMsg}
                  onChange={(e) => setWaCustomMsg(e.target.value)}
                />
                <Button type="submit" size="sm" variant="secondary">
                  <Send className="h-3.5 w-3.5" /> Send WhatsApp Update
                </Button>
              </form>
              <div className="space-y-2 max-h-48 overflow-y-auto pt-2 border-t border-[#EFE5D7]">
                {data.whatsappLogs.map((l) => (
                  <div key={l._id} className="text-[11px] bg-[#FAF6F0] rounded-lg p-2">
                    <div className="flex justify-between font-semibold">
                      <span>{l.templateKey || l.direction}</span>
                      <Badge variant={l.status === "failed" ? "danger" : "success"}>
                        {l.status}
                      </Badge>
                    </div>
                    <p className="text-[#5C4437] mt-0.5">{l.bodyPreview}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Audit history */}
          <Card className="p-5 space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#2A1A12]">
              Immutable Audit Trail
            </h2>
            {data.auditLogs.length === 0 ? (
              <p className="text-xs text-[#725A4E]">No admin actions recorded yet.</p>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {data.auditLogs.map((a) => (
                  <div key={a._id} className="border-b border-[#EFE5D7] pb-1.5">
                    <p className="font-semibold text-[#2A1A12]">
                      {a.action} — {a.actorName}
                    </p>
                    {a.reason && <p className="text-[#805B22]">{a.reason}</p>}
                    <p className="text-[#725A4E]">{formatISTTimestamp(a.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
