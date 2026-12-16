"use client";

import * as React from "react";
import { Save, QrCode } from "lucide-react";
import { Button, Card, Input, Label, Separator, Switch, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { fromPaise, toPaise } from "@/lib/domain/money";
import type { PaymentSettings } from "@/lib/domain/types";

export default function AdminPaymentSettingsPage() {
  const { toast } = useToast();
  const [form, setForm] = React.useState<PaymentSettings | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    fetch("/api/admin/settings/payments", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.paymentSettings) setForm(d.paymentSettings);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const r = await fetch("/api/admin/settings/payments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await r.json();
      if (!r.ok) toast(j.error ?? "Failed to save payment settings", "error");
      else {
        setForm(j.paymentSettings);
        toast("Payment settings saved & audit-logged!", "success");
      }
    } finally {
      setSaving(false);
    }
  }

  async function uploadStaticQr(file: File) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("prefix", "static-qr");
    const r = await fetch("/api/admin/uploads", { method: "POST", body: fd });
    const j = await r.json();
    if (r.ok && j.url && form) {
      setForm({ ...form, staticQrImageUrl: j.url });
      toast("Static QR uploaded!", "success");
    } else {
      toast(j.error ?? "QR upload failed", "error");
    }
  }

  if (!form) return <Card className="p-8 text-sm text-[#725A4E]">Loading payment settings...</Card>;

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Payment Settings (Manual Verification)
          </h1>
          <p className="text-xs text-[#725A4E]">
            Configure UPI ID, dynamic QR, static fallback QR, bank transfer, COD rules, and payment expiry window.
          </p>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Payment Settings"}
        </Button>
      </div>

      {/* UPI Section */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold flex items-center gap-2">
              <QrCode className="h-5 w-5 text-[#B68B4C]" /> Manual UPI Payment
            </h2>
            <p className="text-xs text-[#725A4E]">
              Auto-generates dynamic NPCI deep links & scannable QR codes with exact order amounts.
            </p>
          </div>
          <Switch checked={form.upiEnabled} onChange={(v) => setForm({ ...form, upiEnabled: v })} label="Enable UPI" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div><Label>UPI ID (VPA)</Label><Input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="yourbusiness@upi" className="font-mono" /></div>
          <div><Label>Legal / Payee Display Name</Label><Input value={form.upiPayeeName} onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })} /></div>
          <div><Label>Payment Deadline (Minutes)</Label><Input type="number" min="5" max="180" value={form.paymentDeadlineMinutes} onChange={(e) => setForm({ ...form, paymentDeadlineMinutes: Number(e.target.value) })} /></div>
          <div><Label>Proof Review Grace Period (Mins)</Label><Input type="number" min="0" max="240" value={form.proofReviewGraceMinutes} onChange={(e) => setForm({ ...form, proofReviewGraceMinutes: Number(e.target.value) })} /></div>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3.5 text-xs">
          <div>
            <p className="font-bold text-[#2A1A12]">Enable Dynamic UPI QR Generation</p>
            <p className="text-[#725A4E]">Embeds exact paise amount & unique order reference inside the QR code.</p>
          </div>
          <Switch checked={form.dynamicUpiQrEnabled} onChange={(v) => setForm({ ...form, dynamicUpiQrEnabled: v })} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div><Label>Static Fallback QR Image URL</Label><Input value={form.staticQrImageUrl} onChange={(e) => setForm({ ...form, staticQrImageUrl: e.target.value })} /></div>
          <div><Label>Upload Static QR Image</Label><Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadStaticQr(f); }} className="pt-2.5 text-xs" /></div>
        </div>

        <div><Label>Customer UPI Instructions</Label><Textarea value={form.upiInstructions} onChange={(e) => setForm({ ...form, upiInstructions: e.target.value })} /></div>
      </Card>

      {/* Proof Rules */}
      <Card className="p-5 space-y-4">
        <h2 className="font-display text-2xl font-semibold">Payment Proof & UTR Rules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div><Label>UTR Regex Format</Label><Input value={form.utrRegex} onChange={(e) => setForm({ ...form, utrRegex: e.target.value })} className="font-mono text-xs" /></div>
          <div><Label>Max Upload Size (MB)</Label><Input type="number" step="0.5" min="0.5" max="10" value={(form.maxProofSizeBytes / 1048576).toFixed(1)} onChange={(e) => setForm({ ...form, maxProofSizeBytes: Math.round(Number(e.target.value) * 1048576) })} /></div>
        </div>
        <div><Label>UTR Hint Shown to Customers</Label><Input value={form.utrFormatHint} onChange={(e) => setForm({ ...form, utrFormatHint: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={form.requireProofScreenshot} onChange={(e) => setForm({ ...form, requireProofScreenshot: e.target.checked })} className="accent-[#3D2418]" /> Require screenshot upload (not just UTR number)</label>
      </Card>

      {/* COD Section */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold">Cash on Delivery (COD)</h2>
            <p className="text-xs text-[#725A4E]">Global kill-switch and eligibility caps.</p>
          </div>
          <Switch checked={form.codEnabled} onChange={(v) => setForm({ ...form, codEnabled: v })} label="Enable COD" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div><Label>COD Min Order (₹)</Label><Input type="number" min="0" value={fromPaise(form.codMinOrderPaise)} onChange={(e) => setForm({ ...form, codMinOrderPaise: toPaise(Number(e.target.value)) })} /></div>
          <div><Label>COD Max Order (₹)</Label><Input type="number" min="0" value={fromPaise(form.codMaxOrderPaise)} onChange={(e) => setForm({ ...form, codMaxOrderPaise: toPaise(Number(e.target.value)) })} /></div>
        </div>
        <div className="flex flex-wrap gap-6 text-xs">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.codAllowedForPickup} onChange={(e) => setForm({ ...form, codAllowedForPickup: e.target.checked })} className="accent-[#3D2418]" /> Allow cash at self-pickup</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.codAutoConfirm} onChange={(e) => setForm({ ...form, codAutoConfirm: e.target.checked })} className="accent-[#3D2418]" /> Auto-confirm eligible COD orders</label>
        </div>
        <div><Label>COD Instructions</Label><Textarea value={form.codInstructions} onChange={(e) => setForm({ ...form, codInstructions: e.target.value })} className="min-h-[60px]" /></div>
      </Card>

      {/* Bank Transfer */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold">Manual Bank Transfer (Optional)</h2>
            <p className="text-xs text-[#725A4E]">Disabled by default; enable later for large corporate or celebration orders.</p>
          </div>
          <Switch checked={form.bankTransferEnabled} onChange={(v) => setForm({ ...form, bankTransferEnabled: v })} label="Enable Bank Transfer" />
        </div>
        <Separator />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div><Label>Account Name</Label><Input value={form.bankAccountName} onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })} /></div>
          <div><Label>Bank Name</Label><Input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} /></div>
          <div><Label>Account Number</Label><Input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} className="font-mono" /></div>
          <div><Label>IFSC Code</Label><Input value={form.bankIfsc} onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })} className="font-mono uppercase" /></div>
          <div><Label>Branch</Label><Input value={form.bankBranch} onChange={(e) => setForm({ ...form, bankBranch: e.target.value })} /></div>
        </div>
        <div><Label>Bank Transfer Instructions</Label><Textarea value={form.bankInstructions} onChange={(e) => setForm({ ...form, bankInstructions: e.target.value })} className="min-h-[60px]" /></div>
      </Card>
    </form>
  );
}
