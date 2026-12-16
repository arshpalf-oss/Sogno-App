import type {
  DeliveryBand,
  DeliveryConfigurationDoc,
  DeliveryZoneDoc,
  GeoPoint,
} from "./types";

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export interface ServiceabilityResult {
  serviceable: boolean;
  reason?: string;
  pickupSuggested: boolean;
  method: "coordinates" | "zone_pin" | "zone_locality" | "pickup";
  straightLineKm: number;
  distanceKm: number;
  maxRadiusKm: number;
  zone?: DeliveryZoneDoc;
  band?: DeliveryBand;
  baseDeliveryFeePaise: number;
  peakSurchargePaise: number;
  finalDeliveryFeePaise: number;
  minOrderPaise: number;
  freeDeliveryApplied: boolean;
  freeDeliveryThresholdPaise: number;
  codAllowedByZone: boolean;
  estimatedMinutes: number;
}

function findZoneMatch(
  zones: DeliveryZoneDoc[],
  pinCode?: string,
  locality?: string
): { zone?: DeliveryZoneDoc; matchedBy?: "zone_pin" | "zone_locality" } {
  const activeZones = zones.filter((z) => z.isActive);
  const cleanPin = pinCode?.trim();
  const cleanLoc = locality?.trim().toLowerCase();

  if (cleanPin) {
    const byPin = activeZones.find((z) => z.pins.includes(cleanPin));
    if (byPin) return { zone: byPin, matchedBy: "zone_pin" };
  }
  if (cleanLoc) {
    const byLoc = activeZones.find((z) =>
      z.localities.some((l) => {
        const norm = l.trim().toLowerCase();
        return norm === cleanLoc || cleanLoc.includes(norm) || norm.includes(cleanLoc);
      })
    );
    if (byLoc) return { zone: byLoc, matchedBy: "zone_locality" };
  }
  return {};
}

export function findDeliveryBand(bands: DeliveryBand[], distanceKm: number): DeliveryBand | undefined {
  const sorted = [...bands].sort((a, b) => a.minKm - b.minKm);
  for (const band of sorted) {
    if (distanceKm >= band.minKm && distanceKm <= band.maxKm) {
      return band;
    }
  }
  return undefined;
}

export function evaluateDeliveryServiceability(params: {
  config: DeliveryConfigurationDoc;
  zones: DeliveryZoneDoc[];
  coordinates?: GeoPoint | null;
  pinCode?: string;
  locality?: string;
  orderSubtotalAfterDiscountPaise?: number;
  prepTimeMinutes?: number;
  pickupEnabled?: boolean;
  deliveryEnabled?: boolean;
}): ServiceabilityResult {
  const { config, zones } = params;
  const subtotalPaise = Math.max(0, params.orderSubtotalAfterDiscountPaise ?? 0);
  const prepMins = params.prepTimeMinutes ?? 45;
  const pickupEnabled = params.pickupEnabled ?? true;
  const deliveryEnabled = params.deliveryEnabled ?? true;

  if (!deliveryEnabled) {
    return {
      serviceable: false,
      reason: "Home delivery is currently paused. Please choose self-pickup if available.",
      pickupSuggested: pickupEnabled,
      method: "coordinates",
      straightLineKm: 0,
      distanceKm: 0,
      maxRadiusKm: config.maxRadiusKm,
      baseDeliveryFeePaise: 0,
      peakSurchargePaise: 0,
      finalDeliveryFeePaise: 0,
      minOrderPaise: config.minOrderPaise,
      freeDeliveryApplied: false,
      freeDeliveryThresholdPaise: config.freeDeliveryThresholdPaise,
      codAllowedByZone: false,
      estimatedMinutes: prepMins,
    };
  }

  const { zone, matchedBy } = findZoneMatch(zones, params.pinCode, params.locality);

  if (zone?.isBlocked) {
    return {
      serviceable: false,
      reason: zone.blockReason || `Delivery is currently unavailable in ${zone.name}.`,
      pickupSuggested: pickupEnabled,
      method: matchedBy ?? "zone_locality",
      straightLineKm: zone.estimatedDistanceKm,
      distanceKm: zone.estimatedDistanceKm,
      maxRadiusKm: config.maxRadiusKm,
      zone,
      baseDeliveryFeePaise: 0,
      peakSurchargePaise: 0,
      finalDeliveryFeePaise: 0,
      minOrderPaise: zone.minOrderOverridePaise ?? config.minOrderPaise,
      freeDeliveryApplied: false,
      freeDeliveryThresholdPaise: config.freeDeliveryThresholdPaise,
      codAllowedByZone: false,
      estimatedMinutes: prepMins,
    };
  }

  let straightLineKm = 0;
  let distanceKm = 0;
  let method: "coordinates" | "zone_pin" | "zone_locality" = "coordinates";

  const hasCoords =
    params.coordinates &&
    Number.isFinite(params.coordinates.lat) &&
    Number.isFinite(params.coordinates.lng) &&
    Math.abs(params.coordinates.lat) <= 90 &&
    Math.abs(params.coordinates.lng) <= 180;

  if (hasCoords && params.coordinates) {
    straightLineKm = haversineDistanceKm(config.centerCoordinates, params.coordinates);
    const mult = Math.max(1, config.roadDistanceMultiplier || 1);
    distanceKm = Number((straightLineKm * mult).toFixed(2));
    method = "coordinates";
  } else if (zone && matchedBy) {
    straightLineKm = zone.estimatedDistanceKm;
    distanceKm = zone.estimatedDistanceKm;
    method = matchedBy;
  } else {
    return {
      serviceable: false,
      reason:
        "We could not verify this location yet. Please share your map location or enter a supported Moradabad PIN code or locality.",
      pickupSuggested: pickupEnabled,
      method: "zone_pin",
      straightLineKm: 0,
      distanceKm: 0,
      maxRadiusKm: config.maxRadiusKm,
      baseDeliveryFeePaise: 0,
      peakSurchargePaise: 0,
      finalDeliveryFeePaise: 0,
      minOrderPaise: config.minOrderPaise,
      freeDeliveryApplied: false,
      freeDeliveryThresholdPaise: config.freeDeliveryThresholdPaise,
      codAllowedByZone: false,
      estimatedMinutes: prepMins,
    };
  }

  if (distanceKm > config.maxRadiusKm) {
    return {
      serviceable: false,
      reason: `This address is approximately ${distanceKm.toFixed(1)} km away, beyond our ${config.maxRadiusKm} km delivery radius from ${config.centerName}.`,
      pickupSuggested: pickupEnabled,
      method,
      straightLineKm,
      distanceKm,
      maxRadiusKm: config.maxRadiusKm,
      zone,
      baseDeliveryFeePaise: 0,
      peakSurchargePaise: 0,
      finalDeliveryFeePaise: 0,
      minOrderPaise: config.minOrderPaise,
      freeDeliveryApplied: false,
      freeDeliveryThresholdPaise: config.freeDeliveryThresholdPaise,
      codAllowedByZone: false,
      estimatedMinutes: prepMins,
    };
  }

  // Fee calculation
  let band: DeliveryBand | undefined;
  let baseDeliveryFeePaise = 0;

  if (zone && zone.feeOverridePaise !== null && zone.feeOverridePaise !== undefined) {
    baseDeliveryFeePaise = Math.max(0, Math.round(zone.feeOverridePaise));
    band = findDeliveryBand(config.bands, distanceKm);
  } else if (config.feeMode === "fixed") {
    baseDeliveryFeePaise = Math.max(0, Math.round(config.fixedFeePaise));
  } else if (config.feeMode === "per_km") {
    baseDeliveryFeePaise = Math.max(
      0,
      Math.round(config.perKmBaseFeePaise + Math.ceil(distanceKm) * config.perKmFeePaise)
    );
  } else {
    band = findDeliveryBand(config.bands, distanceKm);
    if (!band) {
      return {
        serviceable: false,
        reason: `No delivery fee band covers ${distanceKm.toFixed(1)} km. Please contact support or choose self-pickup.`,
        pickupSuggested: pickupEnabled,
        method,
        straightLineKm,
        distanceKm,
        maxRadiusKm: config.maxRadiusKm,
        zone,
        baseDeliveryFeePaise: 0,
        peakSurchargePaise: 0,
        finalDeliveryFeePaise: 0,
        minOrderPaise: config.minOrderPaise,
        freeDeliveryApplied: false,
        freeDeliveryThresholdPaise: config.freeDeliveryThresholdPaise,
        codAllowedByZone: false,
        estimatedMinutes: prepMins,
      };
    }
    baseDeliveryFeePaise = Math.max(0, Math.round(band.feePaise));
  }

  const minOrderPaise = Math.max(
    config.minOrderPaise,
    zone?.minOrderOverridePaise ?? 0,
    band?.minOrderPaise ?? 0
  );

  const freeDeliveryApplied =
    config.freeDeliveryThresholdPaise > 0 &&
    subtotalPaise >= config.freeDeliveryThresholdPaise;

  const peakSurchargePaise = config.peakSurchargeEnabled
    ? Math.max(0, Math.round(config.peakSurchargePaise))
    : 0;

  const effectiveBaseFee = freeDeliveryApplied ? 0 : baseDeliveryFeePaise;
  const finalDeliveryFeePaise = effectiveBaseFee + peakSurchargePaise;
  const travelMinutes = Math.max(15, Math.round(distanceKm * 4 + 10));

  return {
    serviceable: true,
    pickupSuggested: false,
    method,
    straightLineKm,
    distanceKm,
    maxRadiusKm: config.maxRadiusKm,
    zone,
    band,
    baseDeliveryFeePaise,
    peakSurchargePaise,
    finalDeliveryFeePaise,
    minOrderPaise,
    freeDeliveryApplied,
    freeDeliveryThresholdPaise: config.freeDeliveryThresholdPaise,
    codAllowedByZone: zone ? zone.codAllowed : true,
    estimatedMinutes: prepMins + travelMinutes,
  };
}
