import { env } from '../config/env';
import { logger } from '../config/logger';

export interface GeocodeResult {
  placeId: string;
  address: string;
  latitude: number;
  longitude: number;
  source: 'google_maps' | 'openstreetmap';
}

export interface GeocodeSearchResponse {
  status: 'available' | 'unavailable' | 'error';
  reason?: string;
  results: GeocodeResult[];
}

export interface ReverseGeocodeResponse {
  status: 'available' | 'unavailable' | 'error';
  reason?: string;
  address: string | null;
  latitude: number;
  longitude: number;
  source?: 'google_maps' | 'openstreetmap';
}

export function isGoogleMapsConfigured(): boolean {
  return Boolean(env.GOOGLE_MAPS_API_KEY);
}


// ---------------------------------------------------------------------------
// Keyless fallback: OpenStreetMap Nominatim (used only when GOOGLE_MAPS_API_KEY is empty).
// Public service, fair-use policy: low volume, identifying User-Agent. Fine for demos/workshops.
// ---------------------------------------------------------------------------
const OSM_HEADERS = {
  'User-Agent': 'QuickKart-Workshop/1.0 (educational demo)',
  Accept: 'application/json'
};

type OsmItem = { place_id: number | string; display_name: string; lat: string; lon: string };

// Google bounds hint: south-west lat,lng | north-east lat,lng
const GOOGLE_BOUNDS = process.env.SEARCH_BOUNDS || '20.10,85.65|20.55,86.05';

// Area to prefer when searching (left,top,right,bottom). Default covers Bhubaneswar and Cuttack.
const SEARCH_VIEWBOX = process.env.SEARCH_VIEWBOX || '85.65,20.55,86.05,20.10';

async function osmQuery(q: string, signal: AbortSignal): Promise<OsmItem[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '8');
  url.searchParams.set('countrycodes', 'in');
  url.searchParams.set('viewbox', SEARCH_VIEWBOX);
  url.searchParams.set('bounded', '0'); // prefer the area, but still allow places outside it
  url.searchParams.set('addressdetails', '0');
  const response = await fetch(url.toString(), { headers: OSM_HEADERS, signal });
  if (!response.ok) throw new Error(`OpenStreetMap search returned HTTP ${response.status}.`);
  return (await response.json()) as OsmItem[];
}

const searchCache = new Map<string, { at: number; value: GeocodeSearchResponse }>();
const SEARCH_CACHE_MS = 60 * 60 * 1000;

async function osmSearch(query: string): Promise<GeocodeSearchResponse> {
  const cacheKey = query.trim().toLowerCase();
  const hit = searchCache.get(cacheKey);
  if (hit && Date.now() - hit.at < SEARCH_CACHE_MS) return hit.value;
  const value = await osmSearchUncached(query);
  if (value.status === 'available' && value.results.length > 0) {
    searchCache.set(cacheKey, { at: Date.now(), value });
  }
  return value;
}

async function osmSearchUncached(query: string): Promise<GeocodeSearchResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS * 2);
  try {
    const city = env.FUEL_PRICE_CITY;
    const trimmed = query.trim();
    let items = await osmQuery(trimmed, controller.signal);

    // Few hits: retry with the city added, then merge without duplicates.
    if (items.length < 3 && !trimmed.toLowerCase().includes(city.toLowerCase())) {
      const more = await osmQuery(`${trimmed}, ${city}`, controller.signal);
      const seen = new Set(items.map((i) => String(i.place_id)));
      items = [...items, ...more.filter((i) => !seen.has(String(i.place_id)))];
    }

    return {
      status: 'available',
      results: items.slice(0, 8).map((item) => ({
        placeId: String(item.place_id),
        address: item.display_name,
        latitude: Number(item.lat),
        longitude: Number(item.lon),
        source: 'openstreetmap' as const
      }))
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    logger.error({ err }, 'OpenStreetMap search failed');
    return {
      status: 'error',
      reason: isAbort ? 'Location search timed out.' : 'Could not reach OpenStreetMap search.',
      results: []
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

async function osmReverse(latitude: number, longitude: number): Promise<ReverseGeocodeResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);
  try {
    const url = new URL('https://nominatim.openstreetmap.org/reverse');
    url.searchParams.set('lat', String(latitude));
    url.searchParams.set('lon', String(longitude));
    url.searchParams.set('format', 'jsonv2');
    const response = await fetch(url.toString(), { headers: OSM_HEADERS, signal: controller.signal });
    if (!response.ok) {
      return {
        status: 'error',
        reason: `OpenStreetMap reverse lookup returned HTTP ${response.status}.`,
        address: null,
        latitude,
        longitude
      };
    }
    const data = (await response.json()) as { display_name?: string };
    const address = data.display_name ?? null;
    return {
      status: address ? 'available' : 'unavailable',
      reason: address ? undefined : 'No address found for these coordinates.',
      address,
      latitude,
      longitude,
      source: 'openstreetmap'
    };
  } catch (err) {
    logger.error({ err }, 'OpenStreetMap reverse lookup failed');
    return { status: 'error', reason: 'Could not reach OpenStreetMap.', address: null, latitude, longitude };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function searchLocations(query: string): Promise<GeocodeSearchResponse> {
  if (!env.GOOGLE_MAPS_API_KEY) {
    return osmSearch(query);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    env.EXTERNAL_API_TIMEOUT_MS
  );

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('address', query);
    url.searchParams.set('key', env.GOOGLE_MAPS_API_KEY);
    url.searchParams.set('region', 'in'); // prefer Indian results
    url.searchParams.set('components', 'country:IN'); // India only
    url.searchParams.set('bounds', GOOGLE_BOUNDS); // prefer the Bhubaneswar/Cuttack area (a hint, not a limit)

    const response = await fetch(url.toString(), { signal: controller.signal });
    if (!response.ok) {
      return {
        status: 'error',
        reason: `Google Maps Geocoding API returned HTTP ${response.status}.`,
        results: []
      };
    }

    const data = (await response.json()) as {
      status?: string;
      error_message?: string;
      results?: Array<{
        place_id: string;
        formatted_address: string;
        geometry: { location: { lat: number; lng: number } };
      }>;
    };

    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      logger.warn({ status: data.status }, 'Google Maps Geocoding returned non-OK status');
      return {
        status: 'error',
        reason: data.error_message ?? `Google Maps Geocoding status: ${data.status}`,
        results: []
      };
    }

    return {
      status: 'available',
      results: (data.results ?? []).slice(0, 6).map((item) => ({
        placeId: item.place_id,
        address: item.formatted_address,
        latitude: item.geometry.location.lat,
        longitude: item.geometry.location.lng,
        source: 'google_maps'
      }))
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    logger.error({ err }, 'Google Maps Geocoding search failed');
    return {
      status: 'error',
      reason: isAbort
        ? 'Location search timed out.'
        : 'Could not reach Google Maps Geocoding API.',
      results: []
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<ReverseGeocodeResponse> {
  if (!env.GOOGLE_MAPS_API_KEY) {
    return osmReverse(latitude, longitude);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    env.EXTERNAL_API_TIMEOUT_MS
  );

  try {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('latlng', `${latitude},${longitude}`);
    url.searchParams.set('key', env.GOOGLE_MAPS_API_KEY);

    const response = await fetch(url.toString(), { signal: controller.signal });
    if (!response.ok) {
      return {
        status: 'error',
        reason: `Google Maps Geocoding API returned HTTP ${response.status}.`,
        address: null,
        latitude,
        longitude
      };
    }

    const data = (await response.json()) as {
      status?: string;
      results?: Array<{ formatted_address: string }>;
    };

    const address =
      data.status === 'OK' && data.results && data.results.length > 0
        ? data.results[0].formatted_address
        : null;

    return {
      status: address ? 'available' : 'unavailable',
      reason: address ? undefined : 'No address found for these coordinates.',
      address,
      latitude,
      longitude,
      source: 'google_maps'
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    logger.error({ err }, 'Google Maps reverse geocode failed');
    return {
      status: 'error',
      reason: isAbort
        ? 'Reverse geocoding timed out.'
        : 'Could not reach Google Maps Geocoding API.',
      address: null,
      latitude,
      longitude
    };
  } finally {
    clearTimeout(timeoutId);
  }
}


export interface PlaceRegion {
  /** candidate locality names, most specific first (city, town, district...) */
  localities: string[];
  state?: string;
}

const regionCache = new Map<string, PlaceRegion | null>();

/**
 * City/district/state for a coordinate, used to pick the right local fuel prices.
 * Cached by ~1 km grid cell so repeated quotes do not hit the geocoder.
 */
export async function getRegionForPoint(latitude: number, longitude: number): Promise<PlaceRegion | null> {
  const key = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
  if (regionCache.has(key)) return regionCache.get(key) ?? null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);
  let region: PlaceRegion | null = null;
  try {
    if (env.GOOGLE_MAPS_API_KEY) {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('latlng', `${latitude},${longitude}`);
      url.searchParams.set('result_type', 'locality|administrative_area_level_2|administrative_area_level_1');
      url.searchParams.set('key', env.GOOGLE_MAPS_API_KEY);
      const res = await fetch(url.toString(), { signal: controller.signal });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ address_components?: Array<{ long_name: string; types: string[] }> }>;
        };
        const comps = (data.results ?? []).flatMap((r) => r.address_components ?? []);
        const pick = (type: string) => comps.filter((c) => c.types.includes(type)).map((c) => c.long_name);
        region = {
          localities: [...pick('locality'), ...pick('administrative_area_level_2'), ...pick('sublocality')],
          state: pick('administrative_area_level_1')[0]
        };
      }
    } else {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('lat', String(latitude));
      url.searchParams.set('lon', String(longitude));
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('zoom', '12');
      const res = await fetch(url.toString(), { headers: OSM_HEADERS, signal: controller.signal });
      if (res.ok) {
        const data = (await res.json()) as { address?: Record<string, string> };
        const a = data.address ?? {};
        region = {
          localities: [a.city, a.town, a.municipality, a.city_district, a.state_district, a.county, a.village].filter(
            (v): v is string => Boolean(v)
          ),
          state: a.state
        };
      }
    }
  } catch (err) {
    logger.warn({ err }, 'Region lookup for fuel prices failed');
  } finally {
    clearTimeout(timeoutId);
  }

  if (region && region.localities.length === 0 && !region.state) region = null;
  if (region) regionCache.set(key, region); // do not cache failures
  return region;
}
