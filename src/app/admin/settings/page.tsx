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
import type { DemoDataCounts } from "@/lib/db/demo-ids";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [tab, setTab] = React.useState<"store" | "delivery" | "hours" | "zones" | "slots" | "data">("store");
  const [store, setStore] = React.useState<StoreSettingsDoc | null>(null);
  const [delivery, setDelivery] = React.useState<DeliveryConfigurationDoc | null>(null);
  const [zones, setZones] = React.useState<DeliveryZoneDoc[]>([]);
  const [slots, setSlots] = React.useState<DeliverySlotDoc[]>([]);
  const [saving, setSaving] = React.useState(false);

  // Demo / test data cleanup state (owner-only)
  const [dataCounts, setDataCounts] = React.useState<DemoDataCounts | null>(null);
  const [dataDriver, setDataDriver] = React.useState<"mongo" | "memory" | null>(null);
  const [dataDenied, setDataDenied] = React.useState(false);
  const [dataLoading, setDataLoading] = React.useState(false);
  const [clearSampleOrders, setClearSampleOrders] = React.useState(true);
  const [clearAllOrders, setClearAllOrders] = React.useState(false);
  const [clearDemoStaff, setClearDemoStaff] = React.useState(false);
  const [clearDemoCatalog, setClearDemoCatalog] = React.useState(false);
  const [confirmClearText, setConfirmClearText] = React.useState("");
  const [clearingData, setClearingData] = React.useState(false);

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

  const loadDataCounts = React.useCallback(async () => {
    setDataLoading(true);
    setDataDenied(false);
    try {
      const r = await fetch("/api/admin/settings/reset-demo", { cache: "no-store" });
      if (r.status === 403) {
        setDataDenied(true);
        return;
      }
      if (r.ok) {
        const d = await r.json();
        setDataCounts(d.counts as DemoDataCounts);
        setDataDriver(d.driver);
      }
    } finally {
      setDataLoading(false);
    }
  }, []);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("tab");
    if (
      requested === "store" ||
      requested === "delivery" ||
      requested === "hours" ||
      requested === "zones" ||
      requested === "slots" ||
      requested === "data"
    ) {
      setTab(requested);
    }
    void load();
  }, [load]);

  React.useEffect(() => {
    if (tab === "data") {
      void loadDataCounts();
    }
  }, [tab, loadDataCounts]);

  async function handleClearDemoData(e: React.FormEvent) {
    e.preventDefault();
    if (!clearSampleOrders && !clearAllOrders && !clearDemoStaff && !clearDemoCatalog) {
      toast("Select at least one data group to clear.", "error");
      return;
    }
    if (confirmClearText.trim() !== "CLEAR") {
      toast("Type CLEAR in all caps to confirm.", "error");
      return;
    }
    setClearingData(true);
    try {
      const r = await fetch("/api/admin/settings/reset-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clearSampleOrders,
          clearAllOrders,
          clearDemoStaff,
          clearDemoCatalog,
          confirmText: confirmClearText.trim(),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(j.error ?? "Failed to clear data.", "error");
        return;
      }
      setDataCounts(j.counts as DemoDataCounts);
      setConfirmClearText("");
      const del = j.deleted as Record<string, number> | undefined;
      const summary = [
        del?.deletedOrders ? `${del.deletedOrders} orders` : "",
        del?.deletedCustomers ? `${del.deletedCustomers} customers` : "",
        del?.deletedNotifications ? `${del.deletedNotifications} alerts` : "",
        del?.deletedStaff ? `${del.deletedStaff} demo staff` : "",
        del?.deletedProducts ? `${del.deletedProducts} demo products` : "",
        del?.deletedCoupons ? `${del.deletedCoupons} demo coupons` : "",
      ]
        .filter(Boolean)
        .join(", ");
      toast(summary ? `Cleared: ${summary}.` : "No matching demo records remained.", "success");
    } finally {
      setClearingData(false);
    }
  }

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
            ["data", "Data & Reset"],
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

      {tab === "data" && (
        <Card className="p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#2A1A12]">
              Clear Demo &amp; Test Data
            </h2>
            <p className="text-xs text-[#725A4E] mt-1 leading-relaxed">
              Owner-only tool to clean out seeded sample records or test orders before going live.
              Your Owner login, store settings, delivery zones, and delivery slots are never removed.
            </p>
          </div>

          {dataDenied ? (
            <p className="rounded-xl bg-[#FCECE9] px-4 py-3 text-xs font-semibold text-[#A63D2F]">
              Only the Store Owner account can inspect or clear demo data.
            </p>
          ) : dataLoading && !dataCounts ? (
            <p className="text-xs text-[#725A4E]">Checking current database counts...</p>
          ) : (
            <form onSubmit={handleClearDemoData} className="space-y-4">
              {dataDriver === "memory" && (
                <div className="rounded-xl bg-[#FAF2E1] border border-[#E6D0A7] p-3 text-xs text-[#5C4437] leading-relaxed">
                  <strong className="text-[#805B22]">Temporary Demo Mode:</strong> Vercel is
                  currently using temporary memory storage (<code>SOGNO_ALLOW_DEMO_STORE=true</code>).
                  Clearing data updates this instance immediately, but data resets on server restart
                  until MongoDB Atlas is connected.
                </div>
              )}

              {dataCounts && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3">
                    <p className="text-[#725A4E]">Demo / Total Orders</p>
                    <p className="text-lg font-bold text-[#2A1A12]">
                      {dataCounts.demoOrders} / {dataCounts.totalOrders}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3">
                    <p className="text-[#725A4E]">Customers &amp; Alerts</p>
                    <p className="text-lg font-bold text-[#2A1A12]">
                      {dataCounts.totalCustomers} / {dataCounts.totalNotifications}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3">
                    <p className="text-[#725A4E]">Demo Staff Logins</p>
                    <p className="text-lg font-bold text-[#2A1A12]">{dataCounts.demoStaff}</p>
                  </div>
                  <div className="rounded-xl bg-[#FAF6F0] border border-[#E4D8C7] p-3">
                    <p className="text-[#725A4E]">Sample Menu / Coupons</p>
                    <p className="text-lg font-bold text-[#2A1A12]">
                      {dataCounts.demoCatalogProducts} / {dataCounts.demoCoupons}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-3 text-xs">
                <label className="flex items-start gap-3 rounded-xl border border-[#EFE5D7] p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[#3D2418]"
                    checked={clearSampleOrders}
                    onChange={(e) => setClearSampleOrders(e.target.checked)}
                  />
                  <div>
                    <p className="font-semibold text-[#2A1A12]">
                      Remove built-in sample order &amp; activity ({dataCounts?.demoOrders ?? 0} demo order)
                    </p>
                    <p className="text-[#725A4E] mt-0.5">
                      Deletes only the seeded demo order (Ananya Verma), its payment, WhatsApp log,
                      and alert. Keeps real customer orders untouched.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-xl border border-[#EBC0B8] bg-[#FCECE9]/40 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[#A63D2F]"
                    checked={clearAllOrders}
                    onChange={(e) => setClearAllOrders(e.target.checked)}
                  />
                  <div>
                    <p className="font-semibold text-[#A63D2F]">
                      Clear ALL orders, customers, payments, WhatsApp logs &amp; alerts ({dataCounts?.totalOrders ?? 0} orders total)
                    </p>
                    <p className="text-[#6B5346] mt-0.5">
                      Use this to wipe test orders placed during setup. Also resets slot booking
                      counts, coupon usage counts, and reserved/committed inventory back to 0.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-xl border border-[#EFE5D7] p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[#3D2418]"
                    checked={clearDemoStaff}
                    onChange={(e) => setClearDemoStaff(e.target.checked)}
                  />
                  <div>
                    <p className="font-semibold text-[#2A1A12]">
                      Remove demo staff logins ({dataCounts?.demoStaff ?? 0} accounts)
                    </p>
                    <p className="text-[#725A4E] mt-0.5">
                      Removes seeded verifier/kitchen/dispatch accounts with default passwords.
                      Your Owner account and custom staff remain safe.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 rounded-xl border border-[#EFE5D7] p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 accent-[#3D2418]"
                    checked={clearDemoCatalog}
                    onChange={(e) => setClearDemoCatalog(e.target.checked)}
                  />
                  <div>
                    <p className="font-semibold text-[#2A1A12]">
                      Remove sample menu items &amp; coupons ({dataCounts?.demoCatalogProducts ?? 0} products, {dataCounts?.demoCoupons ?? 0} coupons)
                    </p>
                    <p className="text-[#725A4E] mt-0.5">
                      Removes the starter Tiramisu categories, products, variants, inventory, and
                      SOGNO75/SWEET10 coupons. Your storefront menu will be empty until you add your
                      own items in Admin &rarr; Menu.
                    </p>
                  </div>
                </label>
              </div>

              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="confirm-clear">Type CLEAR to confirm</Label>
                <Input
                  id="confirm-clear"
                  value={confirmClearText}
                  onChange={(e) => setConfirmClearText(e.target.value)}
                  placeholder="CLEAR"
                />
              </div>

              <Button
                type="submit"
                variant="danger"
                disabled={clearingData || confirmClearText.trim() !== "CLEAR"}
              >
                <Trash2 className="h-4 w-4" />
                {clearingData ? "Clearing..." : "Clear Selected Data"}
              </Button>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
