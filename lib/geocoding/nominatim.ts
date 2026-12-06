export interface GeocodingSuggestion {
  provider: string;
  query: string;
  suggestedLatitude: number;
  suggestedLongitude: number;
  displayName: string;
}

export interface GeocodingProvider {
  name: string;
  geocode(locationName: string): Promise<GeocodingSuggestion | null>;
}

const geocodeCache = new Map<string, GeocodingSuggestion | null>();
let lastNominatimCallMs = 0;

export function isValidCoordinatePair(lat: unknown, lon: unknown): boolean {
  if (typeof lat !== "number" || typeof lon !== "number") return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return false;
  if (lat === 0 && lon === 0) return false;
  return true;
}

export class NominatimGeocodingProvider implements GeocodingProvider {
  name = "openstreetmap-nominatim";
  private fetchFn: typeof fetch;

  constructor(fetchFn: typeof fetch = fetch) {
    this.fetchFn = fetchFn;
  }

  async geocode(locationName: string): Promise<GeocodingSuggestion | null> {
    const query = locationName.trim();
    if (!query || query.length < 2) return null;

    const cacheKey = query.toLowerCase();
    if (geocodeCache.has(cacheKey)) {
      return geocodeCache.get(cacheKey) ?? null;
    }

    // Nominatim usage policy: max 1 request per second
    const now = Date.now();
    const waitMs = Math.max(0, 1050 - (now - lastNominatimCallMs));
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    lastNominatimCallMs = Date.now();

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
        query
      )}`;
      const res = await this.fetchFn(url, {
        headers: {
          "User-Agent": "BharatResponse-HackathonDemo/1.0 (disaster-response-control-room)",
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(8000)
      });

      if (!res.ok) {
        return null;
      }

      const items = (await res.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
      }>;
      if (!Array.isArray(items) || items.length === 0) {
        geocodeCache.set(cacheKey, null);
        return null;
      }

      const lat = Number(items[0].lat);
      const lon = Number(items[0].lon);
      if (!isValidCoordinatePair(lat, lon)) {
        geocodeCache.set(cacheKey, null);
        return null;
      }

      const suggestion: GeocodingSuggestion = {
        provider: this.name,
        query,
        suggestedLatitude: lat,
        suggestedLongitude: lon,
        displayName: items[0].display_name || query
      };
      geocodeCache.set(cacheKey, suggestion);
      return suggestion;
    } catch {
      return null;
    }
  }
}

export function clearGeocodeCacheForTest(): void {
  geocodeCache.clear();
  lastNominatimCallMs = 0;
}
