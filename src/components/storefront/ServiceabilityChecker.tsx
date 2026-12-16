"use client";

import * as React from "react";
import { MapPin, Navigation, CheckCircle2, AlertTriangle, Store } from "lucide-react";
import { Button, Input } from "@/components/ui/primitives";
import { useCart } from "@/components/providers/CartContext";
import { formatINR } from "@/lib/domain/money";

interface ZoneSummary {
  code: string;
  name: string;
  pins: string[];
  localities: string[];
  estimatedDistanceKm: number;
}

export function ServiceabilityChecker({
  centerName,
  maxRadiusKm,
  zones,
  pickupEnabled = true,
  compact = false,
}: {
  centerName: string;
  maxRadiusKm: number;
  zones: ZoneSummary[];
  pickupEnabled?: boolean;
  compact?: boolean;
}) {
  const { location, setLocation, setFulfillmentType, localSubtotalPaise } = useCart();
  const [pinCode, setPinCode] = React.useState(location?.pinCode ?? "");
  const [locality, setLocality] = React.useState(location?.locality ?? "");
  const [loading, setLoading] = React.useState(false);
  const [gpsLoading, setGpsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function runCheck(payload: {
    pinCode?: string;
    locality?: string;
    coordinates?: { lat: number; lng: number } | null;
  }) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/serviceability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          orderSubtotalPaise: localSubtotalPaise,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to check location.");
        return;
      }
      setLocation({
        pinCode: payload.pinCode ?? "",
        locality: payload.locality ?? data.zone?.name ?? "",
        coordinates: payload.coordinates ?? null,
        serviceable: Boolean(data.serviceable),
        distanceKm: data.distanceKm ?? 0,
        feePaise: data.finalDeliveryFeePaise ?? 0,
        minOrderPaise: data.minOrderPaise ?? 0,
        zoneName: data.zone?.name,
        reason: data.reason,
        pickupSuggested: data.pickupSuggested,
      });
      if (data.serviceable) {
        setFulfillmentType("delivery");
      }
    } catch {
      setError("Network error while checking delivery area.");
    } finally {
      setLoading(false);
    }
  }

  function handleUseGps() {
    if (!navigator.geolocation) {
      setError("Location access is not supported by your browser. Enter PIN code instead.");
      return;
    }
    setGpsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setGpsLoading(false);
        await runCheck({
          pinCode: pinCode || undefined,
          locality: locality || "Current GPS Location",
          coordinates: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        });
      },
      () => {
        setGpsLoading(false);
        setError("Location permission denied. Enter your Moradabad PIN code or locality below.");
      },
      { timeout: 8000, maximumAge: 60000 }
    );
  }

  const quickLocalities = Array.from(
    new Set(zones.flatMap((z) => z.localities.slice(0, 2)))
  ).slice(0, 6);

  return (
    <div
      id="serviceability"
      className={`rounded-2xl border border-[#E4D8C7] bg-[#FFFDF9] shadow-warm ${
        compact ? "p-4" : "p-5 sm:p-6"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
        <div>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2A1A12] flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#B68B4C]" />
            Check Moradabad Delivery
          </h3>
          <p className="text-xs text-[#725A4E] mt-0.5">
            Delivering up to {maxRadiusKm} km from {centerName}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleUseGps}
          disabled={gpsLoading || loading}
        >
          <Navigation className="h-3.5 w-3.5" />
          {gpsLoading ? "Locating..." : "Use GPS"}
        </Button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runCheck({
            pinCode: pinCode.trim() || undefined,
            locality: locality.trim() || undefined,
          });
        }}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
      >
        <div className="sm:col-span-4">
          <Input
            placeholder="PIN code (e.g. 244001)"
            inputMode="numeric"
            maxLength={6}
            value={pinCode}
            onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ""))}
            aria-label="Moradabad PIN code"
          />
        </div>
        <div className="sm:col-span-5">
          <Input
            placeholder="Locality (e.g. Civil Lines)"
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            aria-label="Moradabad locality"
          />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Checking..." : "Check Fee"}
          </Button>
        </div>
      </form>

      {quickLocalities.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {quickLocalities.map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => {
                setLocality(loc);
                void runCheck({ locality: loc });
              }}
              className="rounded-full border border-[#E4D8C7] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-medium text-[#5C4437] hover:border-[#B68B4C] hover:text-[#2A1A12] cursor-pointer"
            >
              {loc}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="mt-3 text-xs font-medium text-[#A63D2F] flex items-center gap-1.5">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}

      {location && (
        <div
          className={`mt-4 rounded-xl border p-3.5 text-sm ${
            location.serviceable
              ? "border-[#B7D7C7] bg-[#E9F3EE] text-[#1C4D36]"
              : "border-[#E9CFA0] bg-[#FBF1E1] text-[#7D4B09]"
          }`}
        >
          {location.serviceable ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    We deliver to {location.zoneName || location.locality || location.pinCode}!
                  </p>
                  <p className="text-xs opacity-90">
                    Approx. {location.distanceKm.toFixed(1)} km · Delivery fee{" "}
                    <strong>{location.feePaise === 0 ? "FREE" : formatINR(location.feePaise)}</strong>
                    {location.minOrderPaise > 0
                      ? ` · Min order ${formatINR(location.minOrderPaise)}`
                      : ""}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed font-medium">
                  {location.reason || "Delivery is not available for this address."}
                </p>
              </div>
              {pickupEnabled && location.pickupSuggested && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setFulfillmentType("pickup")}
                >
                  <Store className="h-3.5 w-3.5" />
                  Switch to Self-Pickup (MDA Moradabad)
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
