"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  XCircle,
  MessageSquareWarning,
  Banknote,
  Eye,
  Clock,
  RefreshCw,
} from "lucide-react";
import { Button, Card, Input, Label, Modal, Textarea } from "@/components/ui/primitives";
import {
  CountdownTimer,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/components/brand/SognoBrand";
import { useAdminAuth } from "@/components/admin/AdminShell";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/domain/money";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/domain/types";

interface QueueOrder {
  _id: string;
  orderNumber: string;
  customerSnapshot: { name: string; phone: string };
  fulfillmentType: "delivery" | "pickup";
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentExpiresAt: string | null;
  latestUtrNumber?: string;
  totalsSnapshot: { grandTotalPaise: number };
  proofs: Array<{
    _id: string;
    mimeType: string;
    originalFileName: string;
    utrNumber?: string;
    uploadedAt: string;
    signedUrl: string | null;
  }>;
}

export default function PaymentQueuePage() {
  const { hasPerm } = useAdminAuth();
  const { toast } = useToast();
  const [queue, setQueue] = React.useState<QueueOrder[]>([]);
  const [serverNow, setServerNow] = React.useState<string>("");
  const [loading, setLoading] = React.useState(true);

  const [actionModal, setActionModal] = React.useState<{
    mode: "verify" | "reject" | "clarify";
    order: QueueOrder;
  } | null>(null);
  const [utrInput, setUtrInput] = React.useState("");
  const [reasonInput, setReasonInput] = React.useState("");
  const [confirmed, setConfirmed] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const [previewProof, setPreviewProof] = React.useState<{
    url: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  const loadQueue = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/payments/queue", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setQueue(data.queue ?? []);
        setServerNow(data.serverNow ?? "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  function openAction(mode: "verify" | "reject" | "clarify", order: QueueOrder) {
    setActionModal({ mode, order });
    setUtrInput(order.latestUtrNumber ?? "");
    setReasonInput("");
    setConfirmed(false);
  }

  async function submitAction(e: React.FormEvent) {
    e.preventDefault();
    if (!actionModal) return;
    setSubmitting(true);
    try {
      const endpoint =
        actionModal.mode === "verify"
          ? `/api/admin/payments/${actionModal.order._id}/verify`
          : actionModal.mode === "reject"
          ? `/api/admin/payments/${actionModal.order._id}/reject`
          : `/api/admin/payments/${actionModal.order._id}/clarify`;
      const body =
        actionModal.mode === "verify"
          ? { utrNumber: utrInput, note: reasonInput, confirmed }
          : actionModal.mode === "reject"
          ? { reason: reasonInput, confirmed }
          : { reason: reasonInput };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error ?? "Action failed.", "error");
        return;
      }
      toast(
        actionModal.mode === "verify"
          ? `Payment verified for ${actionModal.order.orderNumber}!`
          : `Updated ${actionModal.order.orderNumber}.`,
        "success"
      );
      setActionModal(null);
      await loadQueue();
    } finally {
      setSubmitting(false);
    }
  }

  async function markCodCollected(order: QueueOrder) {
    if (!window.confirm(`Confirm ${formatINR(order.totalsSnapshot.grandTotalPaise)} cash collected for ${order.orderNumber}?`)) {
      return;
    }
    const res = await fetch(`/api/admin/payments/${order._id}/cod-collected`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "Marked collected from Payment Queue" }),
    });
    if (res.ok) {
      toast(`Cash collected for ${order.orderNumber}`, "success");
      await loadQueue();
    } else {
      const j = await res.json();
      toast(j.error ?? "Failed", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Payment-Verification Queue
          </h1>
          <p className="text-xs text-[#725A4E]">
            Manually confirm bank/UPI credit before approving prepaid orders. All actions are audit-logged.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadQueue()}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {loading ? (
        <Card className="p-8 text-sm text-[#725A4E]">Loading verification queue...</Card>
      ) : queue.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <CheckCircle2 className="h-8 w-8 text-[#266044] mx-auto" />
          <p className="font-display text-2xl text-[#2A1A12]">All caught up!</p>
          <p className="text-xs text-[#725A4E]">No pending manual payments or COD dues right now.</p>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {queue.map((order) => {
            const isPriority =
              order.paymentStatus === "proof_submitted" || order.paymentStatus === "under_review";
            return (
              <Card
                key={order._id}
                className={`p-4 sm:p-5 space-y-4 ${
                  isPriority ? "border-[#B68B4C] bg-[#FFFDF9]" : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/orders/${order._id}`}
                        className="font-mono text-lg font-bold text-[#2A1A12] hover:text-[#805B22] underline-offset-4 hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                      <OrderStatusBadge status={order.orderStatus} />
                      <PaymentStatusBadge status={order.paymentStatus} />
                    </div>
                    <p className="text-xs text-[#6B5346]">
                      {order.customerSnapshot.name} · {order.customerSnapshot.phone} ·{" "}
                      {order.fulfillmentType.toUpperCase()} · {order.paymentMethod.toUpperCase()}
                    </p>
                  </div>

                  <div className="text-right space-y-1">
                    <p className="text-xl font-bold text-[#2A1A12]">
                      {formatINR(order.totalsSnapshot.grandTotalPaise)}
                    </p>
                    {order.paymentExpiresAt && order.paymentMethod !== "cod" && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-[#805B22]">
                        <Clock className="h-3 w-3" />
                        <CountdownTimer
                          expiresAtIso={order.paymentExpiresAt}
                          serverNowIso={serverNow}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE5D7]">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {order.latestUtrNumber ? (
                      <span className="rounded-lg bg-[#FAF2E1] border border-[#E6D0A7] px-2.5 py-1 font-mono font-semibold text-[#3D2418]">
                        UTR: {order.latestUtrNumber}
                      </span>
                    ) : (
                      <span className="text-[#8E7A6E]">No UTR submitted yet</span>
                    )}

                    {order.proofs.map((p) =>
                      p.signedUrl ? (
                        <Button
                          key={p._id}
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPreviewProof({
                              url: p.signedUrl!,
                              mimeType: p.mimeType,
                              fileName: p.originalFileName,
                            })
                          }
                        >
                          <Eye className="h-3.5 w-3.5" /> View Proof
                        </Button>
                      ) : null
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {order.paymentMethod === "cod" &&
                      order.paymentStatus === "cash_due" &&
                      hasPerm("payments:mark_cod_collected") && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => void markCodCollected(order)}
                        >
                          <Banknote className="h-3.5 w-3.5" /> Mark Cash Collected
                        </Button>
                      )}

                    {order.paymentMethod !== "cod" && hasPerm("payments:verify") && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => openAction("verify", order)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verify Payment
                      </Button>
                    )}

                    {order.paymentMethod !== "cod" &&
                      ["proof_submitted", "under_review", "pending_payment"].includes(
                        order.paymentStatus
                      ) &&
                      hasPerm("payments:reject") && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => openAction("clarify", order)}
                          >
                            <MessageSquareWarning className="h-3.5 w-3.5" /> Clarify
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => openAction("reject", order)}
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </>
                      )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal */}
      <Modal
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.mode === "verify"
            ? "Confirm Payment Verification"
            : actionModal?.mode === "reject"
            ? "Reject Payment Submission"
            : "Request Payment Clarification"
        }
        subtitle={
          actionModal
            ? `${actionModal.order.orderNumber} · ${formatINR(
                actionModal.order.totalsSnapshot.grandTotalPaise
              )}`
            : ""
        }
      >
        {actionModal && (
          <form onSubmit={submitAction} className="space-y-4">
            {actionModal.mode === "verify" && (
              <div>
                <Label htmlFor="ver-utr">Verified UTR / Bank Reference</Label>
                <Input
                  id="ver-utr"
                  value={utrInput}
                  onChange={(e) => setUtrInput(e.target.value.toUpperCase())}
                  className="font-mono uppercase"
                  placeholder="Optional if verified in bank statement"
                />
              </div>
            )}

            <div>
              <Label htmlFor="ver-reason">
                {actionModal.mode === "verify" ? "Internal Note (Optional)" : "Reason (Mandatory) *"}
              </Label>
              <Textarea
                id="ver-reason"
                required={actionModal.mode !== "verify"}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder={
                  actionModal.mode === "verify"
                    ? "Verified in HDFC/UPI app statement..."
                    : "e.g. UTR not found yet / amount mismatch / blurry screenshot"
                }
              />
            </div>

            {actionModal.mode !== "clarify" && (
              <label className="flex items-start gap-2.5 text-xs text-[#4E3427] cursor-pointer rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3">
                <input
                  type="checkbox"
                  required
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#3D2418]"
                />
                <span>
                  {actionModal.mode === "verify"
                    ? `I confirm ${formatINR(
                        actionModal.order.totalsSnapshot.grandTotalPaise
                      )} is actually credited in our bank/UPI statement.`
                    : "I confirm this payment submission should be rejected and the customer notified to resubmit."}
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setActionModal(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={actionModal.mode === "reject" ? "danger" : "primary"}
                disabled={submitting}
              >
                {submitting
                  ? "Saving..."
                  : actionModal.mode === "verify"
                  ? "Approve & Confirm Order"
                  : actionModal.mode === "reject"
                  ? "Confirm Rejection"
                  : "Send Clarification Request"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Signed Proof Viewer Modal */}
      <Modal
        open={Boolean(previewProof)}
        onClose={() => setPreviewProof(null)}
        title="Payment Proof (Private Signed Link)"
        subtitle={previewProof?.fileName}
        maxWidth="max-w-2xl"
      >
        {previewProof && (
          <div className="space-y-3">
            {previewProof.mimeType === "application/pdf" ? (
              <iframe
                src={previewProof.url}
                className="w-full h-[65vh] rounded-xl border border-[#E4D8C7]"
                title="Payment proof PDF"
              />
            ) : (
              <img
                src={previewProof.url}
                alt="Customer payment proof"
                className="w-full max-h-[65vh] object-contain rounded-xl border border-[#E4D8C7] bg-[#FAF6F0]"
              />
            )}
            <p className="text-[11px] text-[#725A4E]">
              This signed viewing URL automatically expires in 5 minutes and cannot be shared
              publicly.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
