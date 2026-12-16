"use client";

import * as React from "react";
import Link from "next/link";
import { Save, CreditCard, Plus, Trash2 } from "lucide-react";
import { Button, Card, Input, Label, Select, Switch, Textarea } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/toast";
import { fromPaise, toPaise } from "@/lib/domain/money";
import type {
  DeliveryConfigurationDoc,
  DeliverySlotDoc,
  DeliveryZoneDoc,
  StoreSettingsDoc,
} from "@/lib/domain/types";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [tab, setTab] = React.useState<"store" | "delivery" | "hours" | "zones" | "slots">("store");
  const [store, setStore] = React.useState<StoreSettingsDoc | null>(null);
  const [delivery, setDelivery] = React.useState<DeliveryConfigurationDoc | null>(null);
  const [zones, setZones] = React.useState<DeliveryZoneDoc[]>([]);
  const [slots, setSlots] = React.useState<DeliverySlotDoc[]>([]);
  const [saving, setSaving] = React.useState(false);

  // New zone quick form
  const [newZoneCode, setNewZoneCode] = React.useState("");
  const [newZoneName, setNewZoneName] = React.useState("");
  const [newZonePins, setNewZonePins] = React.useState("");
  const [newZoneLocalities, setNewZoneLocalities] = React.useState("");
  const [newZoneKm, setNewZoneKm] = React.useState("5");

  const load = React.useCallback(async () => {
    const r = await fetch("/api/admin/settings", { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      setStore(d.settings);
      setDelivery(d.deliveryConfig);
      setZones(d.zones ?? []);
      setSlots(d.slots ?? []);
    }
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  async function saveStore(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    setSaving(true);
    try {
      const r = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(store),
      });
      if (r.ok) toast("Store settings saved!", "success");
      else toast("Failed to save store settings", "error");
    } finally {
      setSaving(false);
    }
  }

  async function saveDelivery(e: React.FormEvent) {
    e.preventDefault();
    if (!delivery) return;
    setSaving(true);
    try {
      const r = await fetch("/api/admin/settings/delivery", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(delivery),
      });
      if (r.ok) toast("Delivery configuration saved!", "success");
      else {
        const j = await r.json();
        toast(j.error ?? "Save failed", "error");
      }
    } finally {
      setSaving(false);
    }
  }

  async function addZone(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/admin/settings/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: newZoneCode,
        name: newZoneName,
        pins: newZonePins.split(",").map((s) => s.trim()).filter((s) => /^\d{6}$/.test(s)),
        localities: newZoneLocalities.split(",").map((s) => s.trim()).filter(Boolean),
        estimatedDistanceKm: Number(newZoneKm) || 5,
        codAllowed: true,
        isBlocked: false,
        isActive: true,
      }),
    });
    if (r.ok) {
      setNewZoneCode("");
      setNewZoneName("");
      setNewZonePins("");
      setNewZoneLocalities("");
      toast("Delivery zone saved", "success");
      await load();
    } else toast("Check zone details (PINs must be 6 digits)", "error");
  }

  async function toggleZoneBlocked(z: DeliveryZoneDoc) {
    const r = await fetch("/api/admin/settings/zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...z, isBlocked: !z.isBlocked }),
    });
    if (r.ok) {
      toast(`${z.name} ${!z.isBlocked ? "blocked" : "unblocked"}`, "success");
      await load();
    }
  }

  async function deleteZone(id: string) {
    await fetch(`/api/admin/settings/zones?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  async function toggleSlotActive(s: DeliverySlotDoc) {
    const r = await fetch("/api/admin/settings/slots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...s, isActive: !s.isActive }),
    });
    if (r.ok) {
      toast(`Slot ${s.label} updated`, "success");
      await load();
    }
  }

  if (!store || !delivery) return <Card className="p-8 text-sm text-[#725A4E]">Loading settings...</Card>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#2A1A12]">
            Store Operations Settings
          </h1>
          <p className="text-xs text-[#725A4E]">
            Control brand, GST/FSSAI placeholders, MDA Moradabad radius, fees, zones, hours & slots.
          </p>
        </div>
        <Link href="/admin/settings/payments">
          <Button variant="gold" size="sm">
            <CreditCard className="h-4 w-4" /> Payment Settings
          </Button>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["store", "Brand, Contact & Compliance"],
            ["delivery", "MDA Radius & Fee Bands"],
            ["hours", "Hours, Cutoff & Toggles"],
            ["zones", "PIN / Locality Zones"],
            ["slots", "Delivery / Pickup Slots"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
              tab === key
                ? "bg-[#3D2418] text-[#FAF6F0]"
                : "border border-[#D8CBB8] bg-[#FFFDF9] text-[#4E3427]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "store" && (
        <form onSubmit={saveStore} className="space-y-5">
          <Card className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div><Label>Business Name</Label><Input value={store.businessName} onChange={(e) => setStore({ ...store, businessName: e.target.value })} /></div>
            <div><Label>Tagline</Label><Input value={store.tagline} onChange={(e) => setStore({ ...store, tagline: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Hero Headline</Label><Input value={store.heroHeadline} onChange={(e) => setStore({ ...store, heroHeadline: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Announcement Strip</Label><Input value={store.announcementText} onChange={(e) => setStore({ ...store, announcementText: e.target.value })} /></div>
            <div><Label>Support Phone</Label><Input value={store.supportPhone} onChange={(e) => setStore({ ...store, supportPhone: e.target.value })} /></div>
            <div><Label>WhatsApp Number (E.164)</Label><Input value={store.supportWhatsApp} onChange={(e) => setStore({ ...store, supportWhatsApp: e.target.value })} /></div>
            <div><Label>Support Email</Label><Input value={store.supportEmail} onChange={(e) => setStore({ ...store, supportEmail: e.target.value })} /></div>
            <div><Label>Instagram URL</Label><Input value={store.instagramUrl} onChange={(e) => setStore({ ...store, instagramUrl: e.target.value })} /></div>
            <div className="sm:col-span-2"><Label>Store / Pickup Address</Label><Input value={store.storeAddress} onChange={(e) => setStore({ ...store, storeAddress: e.target.value })} /></div>
            <div><Label>Legal Entity Name</Label><Input value={store.legalName} onChange={(e) => setStore({ ...store, legalName: e.target.value })} /></div>
            <div><Label>GSTIN Placeholder</Label><Input value={store.gstin} onChange={(e) => setStore({ ...store, gstin: e.target.value })} /></div>
            <div><Label>FSSAI Placeholder</Label><Input value={store.fssaiNumber} onChange={(e) => setStore({ ...store, fssaiNumber: e.target.value })} /></div>
            <div><Label>Packaging Fee (₹)</Label><Input type="number" step="1" min="0" value={fromPaise(store.packagingFeePaise)} onChange={(e) => setStore({ ...store, packagingFeePaise: toPaise(Number(e.target.value)) })} /></div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-6 pt-2 text-xs">
              <label className="flex items-center gap-2"><Switch checked={store.gstEnabled} onChange={(v) => setStore({ ...store, gstEnabled: v })} /> Enable GST Tax</label>
              <div className="flex items-center gap-2"><span>Rate %</span><Input type="number" className="w-20 h-9" value={store.gstRatePercent} onChange={(e) => setStore({ ...store, gstRatePercent: Number(e.target.value) })} /></div>
              <label className="flex items-center gap-2"><input type="checkbox" checked={store.gstPriceInclusive} onChange={(e) => setStore({ ...store, gstPriceInclusive: e.target.checked })} className="accent-[#3D2418]" /> Prices inclusive of GST</label>
            </div>
            <div className="sm:col-span-2"><Label>Cancellation Policy Summary</Label><Textarea value={store.cancellationPolicySummary} onChange={(e) => setStore({ ...store, cancellationPolicySummary: e.target.value })} /></div>
          </Card>
          <Button type="submit" disabled={saving}><Save className="h-4 w-4" /> Save Brand & Compliance</Button>
        </form>
      )}

      {tab === "delivery" && (
        <form onSubmit={saveDelivery} className="space-y-5">
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div><Label>Reference Center Name</Label><Input value={delivery.centerName} onChange={(e) => setDelivery({ ...delivery, centerName: e.target.value })} /></div>
              <div><Label>Max Service Radius (km)</Label><Input type="number" step="0.5" min="1" max="50" value={delivery.maxRadiusKm} onChange={(e) => setDelivery({ ...delivery, maxRadiusKm: Number(e.target.value) })} /></div>
              <div><Label>Center Latitude (MDA Moradabad)</Label><Input type="number" step="0.0001" value={delivery.centerCoordinates.lat} onChange={(e) => setDelivery({ ...delivery, centerCoordinates: { ...delivery.centerCoordinates, lat: Number(e.target.value) } })} /></div>
              <div><Label>Center Longitude (MDA Moradabad)</Label><Input type="number" step="0.0001" value={delivery.centerCoordinates.lng} onChange={(e) => setDelivery({ ...delivery, centerCoordinates: { ...delivery.centerCoordinates, lng: Number(e.target.value) } })} /></div>
              <div><Label>Fee Mode</Label><Select value={delivery.feeMode} onChange={(e) => setDelivery({ ...delivery, feeMode: e.target.value as DeliveryConfigurationDoc["feeMode"] })}><option value="distance_band">Distance Bands</option><option value="fixed">Fixed Fee</option><option value="per_km">Per km</option></Select></div>
              <div><Label>Road Distance Factor</Label><Input type="number" step="0.05" min="1" max="2" value={delivery.roadDistanceMultiplier} onChange={(e) => setDelivery({ ...delivery, roadDistanceMultiplier: Number(e.target.value) })} /></div>
              <div><Label>Global Min Order (₹)</Label><Input type="number" min="0" value={fromPaise(delivery.minOrderPaise)} onChange={(e) => setDelivery({ ...delivery, minOrderPaise: toPaise(Number(e.target.value)) })} /></div>
              <div><Label>Free Delivery Above (₹, 0=off)</Label><Input type="number" min="0" value={fromPaise(delivery.freeDeliveryThresholdPaise)} onChange={(e) => setDelivery({ ...delivery, freeDeliveryThresholdPaise: toPaise(Number(e.target.value)) })} /></div>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3 text-xs">
              <label className="flex items-center gap-2 font-semibold"><Switch checked={delivery.peakSurchargeEnabled} onChange={(v) => setDelivery({ ...delivery, peakSurchargeEnabled: v })} /> Peak Surcharge</label>
              <Input type="number" min="0" className="w-24 h-9" value={fromPaise(delivery.peakSurchargePaise)} onChange={(e) => setDelivery({ ...delivery, peakSurchargePaise: toPaise(Number(e.target.value)) })} />
              <Input className="flex-1 h-9 min-w-[160px]" value={delivery.peakSurchargeLabel} onChange={(e) => setDelivery({ ...delivery, peakSurchargeLabel: e.target.value })} />
            </div>

            <div className="space-y-2">
              <Label>Distance Fee Bands (₹)</Label>
              {delivery.bands.map((b, idx) => (
                <div key={b.id} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center rounded-xl border border-[#EFE5D7] p-2.5 text-xs">
                  <Input value={b.label} onChange={(e) => { const next = [...delivery.bands]; next[idx] = { ...b, label: e.target.value }; setDelivery({ ...delivery, bands: next }); }} />
                  <Input type="number" step="0.1" value={b.minKm} onChange={(e) => { const next = [...delivery.bands]; next[idx] = { ...b, minKm: Number(e.target.value) }; setDelivery({ ...delivery, bands: next }); }} placeholder="Min km" />
                  <Input type="number" step="0.1" value={b.maxKm} onChange={(e) => { const next = [...delivery.bands]; next[idx] = { ...b, maxKm: Number(e.target.value) }; setDelivery({ ...delivery, bands: next }); }} placeholder="Max km" />
                  <Input type="number" min="0" value={fromPaise(b.feePaise)} onChange={(e) => { const next = [...delivery.bands]; next[idx] = { ...b, feePaise: toPaise(Number(e.target.value)) }; setDelivery({ ...delivery, bands: next }); }} placeholder="Fee ₹" />
                  <Input type="number" min="0" value={fromPaise(b.minOrderPaise)} onChange={(e) => { const next = [...delivery.bands]; next[idx] = { ...b, minOrderPaise: toPaise(Number(e.target.value)) }; setDelivery({ ...delivery, bands: next }); }} placeholder="Min ₹" />
                </div>
              ))}
            </div>
          </Card>
          <Button type="submit" disabled={saving}><Save className="h-4 w-4" /> Save Delivery Rules</Button>
        </form>
      )}

      {tab === "hours" && (
        <form onSubmit={saveStore} className="space-y-5">
          <Card className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="flex items-center gap-2"><Switch checked={store.deliveryEnabled} onChange={(v) => setStore({ ...store, deliveryEnabled: v })} /> Delivery</label>
              <label className="flex items-center gap-2"><Switch checked={store.pickupEnabled} onChange={(v) => setStore({ ...store, pickupEnabled: v })} /> Self-Pickup</label>
              <label className="flex items-center gap-2"><Switch checked={store.immediateOrderingEnabled} onChange={(v) => setStore({ ...store, immediateOrderingEnabled: v })} /> Immediate</label>
              <label className="flex items-center gap-2"><Switch checked={store.scheduledOrderingEnabled} onChange={(v) => setStore({ ...store, scheduledOrderingEnabled: v })} /> Scheduled</label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div><Label>Same-Day Cutoff (IST HH:mm)</Label><Input value={store.sameDayCutoffTime} onChange={(e) => setStore({ ...store, sameDayCutoffTime: e.target.value })} /></div>
              <div><Label>Default Prep Time (mins)</Label><Input type="number" value={store.defaultPrepTimeMinutes} onChange={(e) => setStore({ ...store, defaultPrepTimeMinutes: Number(e.target.value) })} /></div>
              <div><Label>Cancel Window (mins)</Label><Input type="number" value={store.cancellationWindowMinutes} onChange={(e) => setStore({ ...store, cancellationWindowMinutes: Number(e.target.value) })} /></div>
            </div>
            <div className="space-y-2">
              <Label>Weekly Business Hours (IST)</Label>
              {store.businessHours.map((h, idx) => (
                <div key={h.day} className="flex flex-wrap items-center gap-3 text-xs border-b border-[#EFE5D7] pb-2">
                  <span className="w-24 font-semibold">{h.label}</span>
                  <Switch checked={h.isOpen} onChange={(v) => { const next = [...store.businessHours]; next[idx] = { ...h, isOpen: v }; setStore({ ...store, businessHours: next }); }} />
                  <Input className="w-28 h-9" value={h.openTime} onChange={(e) => { const next = [...store.businessHours]; next[idx] = { ...h, openTime: e.target.value }; setStore({ ...store, businessHours: next }); }} />
                  <span>to</span>
                  <Input className="w-28 h-9" value={h.closeTime} onChange={(e) => { const next = [...store.businessHours]; next[idx] = { ...h, closeTime: e.target.value }; setStore({ ...store, businessHours: next }); }} />
                </div>
              ))}
            </div>
          </Card>
          <Button type="submit" disabled={saving}><Save className="h-4 w-4" /> Save Hours & Toggles</Button>
        </form>
      )}

      {tab === "zones" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {zones.map((z) => (
              <Card key={z._id} className="p-4 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-[#805B22]">{z.code}</p>
                    <p className="font-semibold text-sm text-[#2A1A12]">{z.name}</p>
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant={z.isBlocked ? "danger" : "secondary"} onClick={() => void toggleZoneBlocked(z)}>
                      {z.isBlocked ? "Blocked" : "Active"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void deleteZone(z._id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <p>PINs: {z.pins.join(", ")} · Est. {z.estimatedDistanceKm} km · COD: {z.codAllowed ? "Yes" : "No"}</p>
                <p className="text-[#725A4E]">{z.localities.join(", ")}</p>
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <h3 className="font-display text-2xl font-semibold mb-3">Add Delivery Zone</h3>
            <form onSubmit={addZone} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input required placeholder="Code (e.g. MBD-EAST)" value={newZoneCode} onChange={(e) => setNewZoneCode(e.target.value.toUpperCase())} />
              <Input required placeholder="Zone Name" value={newZoneName} onChange={(e) => setNewZoneName(e.target.value)} />
              <Input placeholder="PINs (comma separated)" value={newZonePins} onChange={(e) => setNewZonePins(e.target.value)} />
              <Input placeholder="Localities (comma separated)" value={newZoneLocalities} onChange={(e) => setNewZoneLocalities(e.target.value)} />
              <Input type="number" step="0.1" placeholder="Est. km from MDA" value={newZoneKm} onChange={(e) => setNewZoneKm(e.target.value)} />
              <Button type="submit"><Plus className="h-4 w-4" /> Add Zone</Button>
            </form>
          </Card>
        </div>
      )}

      {tab === "slots" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {slots.map((s) => (
            <Card key={s._id} className="p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-semibold text-sm text-[#2A1A12]">{s.label}</p>
                <p className="text-[#725A4E]">
                  {s.fulfillmentType} · Max {s.maxOrders}/day · Lead {s.leadTimeMinutes}m · COD: {s.codAllowed ? "Yes" : "No"}
                </p>
              </div>
              <Switch checked={s.isActive} onChange={() => void toggleSlotActive(s)} label={`Toggle ${s.label}`} />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
