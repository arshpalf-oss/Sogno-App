import { haversineDistanceKm } from "../domain/delivery";
import type { GeoPoint } from "../domain/types";
import { getEnv } from "../env";

export interface GeocodeResult {
  coordinates: GeoPoint;
  displayName: string;
  provider: "osm" | "google" | "mapbox" | "none";
}

export interface MapProvider {
  name: string;
  calculateDistanceKm(origin: GeoPoint, dest: GeoPoint, roadFactor: number): Promise<number>;
  geocode(query: string): Promise<GeocodeResult | null>;
}

class HaversineMapProvider implements MapProvider {
  name = "haversine";
  async calculateDistanceKm(origin: GeoPoint, dest: GeoPoint, roadFactor: number): Promise<number> {
    return Number((haversineDistanceKm(origin, dest) * Math.max(1, roadFactor)).toFixed(2));
  }
  async geocode(): Promise<GeocodeResult | null> {
    return null;
  }
}

class OsmNominatimProvider implements MapProvider {
  name = "osm";
  async calculateDistanceKm(origin: GeoPoint, dest: GeoPoint, roadFactor: number): Promise<number> {
    return Number((haversineDistanceKm(origin, dest) * Math.max(1, roadFactor)).toFixed(2));
  }
  async geocode(query: string): Promise<GeocodeResult | null> {
    try {
      const email = getEnv("OSM_NOMINATIM_EMAIL", "ops@sogno.in");
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        `${query}, Moradabad, Uttar Pradesh, India`
      )}&email=${encodeURIComponent(email)}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "SognoMoradabad/1.0" },
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (!data[0]) return null;
      return {
        coordinates: { lat: Number(data[0].lat), lng: Number(data[0].lon) },
        displayName: data[0].display_name,
        provider: "osm",
      };
    } catch {
      return null;
    }
  }
}

class GoogleMapsProvider implements MapProvider {
  name = "google";
  constructor(private apiKey: string) {}
  async calculateDistanceKm(origin: GeoPoint, dest: GeoPoint, roadFactor: number): Promise<number> {
    try {
      const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin.lat},${origin.lng}&destinations=${dest.lat},${dest.lng}&key=${this.apiKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const data = (await res.json()) as {
          rows?: [{ elements?: [{ status?: string; distance?: { value?: number } }] }];
        };
        const meters = data.rows?.[0]?.elements?.[0]?.distance?.value;
        if (typeof meters === "number" && meters > 0) {
          return Number((meters / 1000).toFixed(2));
        }
      }
    } catch {
      // Fallback to Haversine
    }
    return Number((haversineDistanceKm(origin, dest) * Math.max(1, roadFactor)).toFixed(2));
  }
  async geocode(query: string): Promise<GeocodeResult | null> {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        `${query}, Moradabad, UP, India`
      )}&key=${this.apiKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        results?: [{ formatted_address: string; geometry: { location: { lat: number; lng: number } } }];
      };
      const first = data.results?.[0];
      if (!first) return null;
      return {
        coordinates: { lat: first.geometry.location.lat, lng: first.geometry.location.lng },
        displayName: first.formatted_address,
        provider: "google",
      };
    } catch {
      return null;
    }
  }
}

class MapboxProvider implements MapProvider {
  name = "mapbox";
  constructor(private token: string) {}
  async calculateDistanceKm(origin: GeoPoint, dest: GeoPoint, roadFactor: number): Promise<number> {
    try {
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?access_token=${this.token}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const data = (await res.json()) as { routes?: [{ distance?: number }] };
        const meters = data.routes?.[0]?.distance;
        if (typeof meters === "number" && meters > 0) {
          return Number((meters / 1000).toFixed(2));
        }
      }
    } catch {
      // Fallback
    }
    return Number((haversineDistanceKm(origin, dest) * Math.max(1, roadFactor)).toFixed(2));
  }
  async geocode(query: string): Promise<GeocodeResult | null> {
    try {
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(
        `${query}, Moradabad, Uttar Pradesh`
      )}.json?limit=1&access_token=${this.token}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        features?: [{ center: [number, number]; place_name: string }];
      };
      const first = data.features?.[0];
      if (!first) return null;
      return {
        coordinates: { lat: first.center[1], lng: first.center[0] },
        displayName: first.place_name,
        provider: "mapbox",
      };
    } catch {
      return null;
    }
  }
}

export function getMapProvider(): MapProvider {
  const mode = getEnv("MAPS_PROVIDER", "haversine");
  if (mode === "google" && getEnv("GOOGLE_MAPS_API_KEY")) {
    return new GoogleMapsProvider(getEnv("GOOGLE_MAPS_API_KEY"));
  }
  if (mode === "mapbox" && getEnv("MAPBOX_ACCESS_TOKEN")) {
    return new MapboxProvider(getEnv("MAPBOX_ACCESS_TOKEN"));
  }
  if (mode === "osm") {
    return new OsmNominatimProvider();
  }
  return new HaversineMapProvider();
}
