"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search, ShieldCheck } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { StorefrontShell, type PublicShellSettings } from "@/components/storefront/StorefrontShell";

const FALLBACK: PublicShellSettings = {
  businessName: "Sogno",
  tagline: "Handcrafted Eggless Tiramisu Atelier",
  announcementText: "",
  storeAddress: "MDA Colony, Moradabad",
  supportPhone: "+91 98765 00000",
  supportWhatsApp: "+919876500000",
  supportEmail: "",
  instagramUrl: "",
  logoUrl: "",
  gstin: "",
  legalName: "Sogno",
  fssaiNumber: "",
  businessHours: [],
};

export default function TrackOrderPage() {
  const router = useRouter();
  const [settings, setSettings] = React.useState<PublicShellSettings>(FALLBACK);
  const [orderNumber, setOrderNumber] = React.useState("");
  const [phoneLast4, setPhoneLast4] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/storefront")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings);
      })
      .catch(() => undefined);
  }, []);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: orderNumber.trim().toUpperCase(),
          phoneLast4: phoneLast4.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Order not found.");
        return;
      }
      router.push(data.redirectUrl);
    } catch {
      setError("Unable to look up order right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <StorefrontShell settings={settings}>
      <div className="mx-auto max-w-lg px-4 sm:px-6 py-14 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-display text-4xl font-semibold text-[#2A1A12]">
            Track Your Order
          </h1>
          <p className="text-sm text-[#6B5346]">
            Enter your Sogno order number and the last 4 digits of your mobile number to view
            status, payment QR, or delivery updates.
          </p>
        </div>

        <Card className="p-6 space-y-4">
          <form onSubmit={handleLookup} className="space-y-4">
            <div>
              <Label htmlFor="track-order-no">Order Number</Label>
              <Input
                id="track-order-no"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                placeholder="e.g. SOG-20261216-AB12"
                className="font-mono uppercase"
              />
            </div>
            <div>
              <Label htmlFor="track-last4">Last 4 Digits of Mobile Number</Label>
              <Input
                id="track-last4"
                required
                inputMode="numeric"
                maxLength={4}
                value={phoneLast4}
                onChange={(e) => setPhoneLast4(e.target.value.replace(/\D/g, ""))}
                placeholder="e.g. 2345"
                className="font-mono"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-[#FCECE9] px-3.5 py-2.5 text-xs font-semibold text-[#A63D2F]">
                {error}
              </p>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              <Search className="h-4 w-4" />
              {loading ? "Looking up..." : "Track Order"}
            </Button>
          </form>

          <p className="text-[11px] text-[#725A4E] flex items-center justify-center gap-1.5 pt-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#805B22]" />
            Or tap the secure tracking link sent to your WhatsApp.
          </p>
        </Card>
      </div>
    </StorefrontShell>
  );
}
