import { env } from '../config/env';
import { logger } from '../config/logger';
import { ESTIMATE_RANGE_PERCENT, RATE_CARDS } from './rateCards';
import {
  NormalizedRideEstimate,
  ProviderEstimateResult,
  ProviderId,
  ProviderMetadata,
  RideEstimateRequest
} from './types';

export interface RouteInfo {
  distanceMeters: number;
  durationSeconds: number;
  /** [lat, lng] points of the road route, when the routing service provides geometry */
  path?: Array<[number, number]>;
  /** how the numbers were obtained; 'estimated' = straight-line x road factor (routing services unreachable) */
  source?: 'google' | 'osrm' | 'estimated';
}

const OSRM_HOSTS = [
  'https://router.project-osrm.org/route/v1/driving',
  'https://routing.openstreetmap.de/routed-car/route/v1/driving'
];

/** Keyless route via public OSRM servers (OpenStreetMap data). Not traffic-aware. Tries each host in turn. */
async function fetchOsrmRoute(
  request: RideEstimateRequest
): Promise<{ route?: RouteInfo; error?: string }> {
  let last: { route?: RouteInfo; error?: string } = {};
  for (const base of OSRM_HOSTS) {
    last = await fetchOsrmRouteFrom(base, request);
    if (last.route) return last;
  }
  return last;
}

async function fetchOsrmRouteFrom(
  base: string,
  request: RideEstimateRequest
): Promise<{ route?: RouteInfo; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);
  try {
    const { pickup, destination } = request;
    const coords = `${pickup.longitude},${pickup.latitude};${destination.longitude},${destination.latitude}`;
    const url = `${base}/${coords}?overview=simplified&geometries=geojson`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'QuickKart-Workshop/1.0 (educational demo)' },
      signal: controller.signal
    });
    if (!response.ok) {
      return { error: `OSRM routing service returned HTTP ${response.status}.` };
    }
    const data = (await response.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: Array<[number, number]> };
      }>;
    };
    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route || typeof route.distance !== 'number' || typeof route.duration !== 'number') {
      return { error: 'OSRM found no drivable route between these points.' };
    }
    const path = route.geometry?.coordinates?.map(([lng, lat]) => [lat, lng] as [number, number]);
    return {
      route: {
        distanceMeters: Math.round(route.distance),
        durationSeconds: Math.round(route.duration),
        path,
        source: 'osrm'
      }
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    logger.error({ err }, 'OSRM request failed');
    return { error: isAbort ? 'OSRM routing request timed out.' : 'Could not reach the OSRM routing service.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Real road distance + duration for the exact pickup/drop coordinates.
 * Uses Google Routes API (traffic-aware) when GOOGLE_MAPS_API_KEY is set, otherwise keyless OSRM.
 */
export async function fetchRoute(
  request: RideEstimateRequest
): Promise<{ route?: RouteInfo; error?: string }> {
  if (env.GOOGLE_MAPS_API_KEY) {
    const google = await fetchGoogleRoute(request);
    if (google.route) return google;
    logger.warn({ error: google.error }, 'Google route failed, trying OSRM');
  }
  return fetchOsrmRoute(request);
}

/** Great-circle distance in metres. */
export function haversineMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Last resort when no routing service answers: straight line x 1.35 (typical Indian city road factor), ~25 km/h. */
export function estimateRoute(request: RideEstimateRequest): RouteInfo {
  const meters = Math.round(haversineMeters(request.pickup, request.destination) * 1.35);
  return { distanceMeters: meters, durationSeconds: Math.round((meters / 1000 / 25) * 3600), source: 'estimated' };
}

async function fetchGoogleRoute(
  request: RideEstimateRequest
): Promise<{ route?: RouteInfo; error?: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);

  try {
    const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': env.GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration'
      },
      body: JSON.stringify({
        origin: {
          location: {
            latLng: { latitude: request.pickup.latitude, longitude: request.pickup.longitude }
          }
        },
        destination: {
          location: {
            latLng: {
              latitude: request.destination.latitude,
              longitude: request.destination.longitude
            }
          }
        },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE'
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      logger.warn({ status: response.status, body: text.slice(0, 300) }, 'Google Routes API error');
      return {
        error: `Google Routes API returned HTTP ${response.status}. Make sure "Routes API" is enabled for your key.`
      };
    }

    const data = (await response.json()) as {
      routes?: Array<{ distanceMeters?: number; duration?: string }>;
    };
    const route = data.routes?.[0];
    const durationSeconds = route?.duration ? parseInt(route.duration.replace('s', ''), 10) : NaN;

    if (!route || typeof route.distanceMeters !== 'number' || Number.isNaN(durationSeconds)) {
      return { error: 'Google Routes API found no drivable route between these points.' };
    }

    return { route: { distanceMeters: route.distanceMeters, durationSeconds, source: 'google' } };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    logger.error({ err }, 'Google Routes request failed');
    return { error: isAbort ? 'Google Routes request timed out.' : 'Could not reach Google Routes API.' };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function isRateCardFallbackEnabled(): boolean {
  return env.ESTIMATE_FALLBACK_ENABLED;
}

/**
 * Builds provider estimates from Google route distance/time x an editable rate card.
 * These are clearly marked source: 'rate_card_estimate' - NOT official provider fares.
 */
export async function buildRateCardResult(
  providerId: ProviderId,
  metadata: ProviderMetadata,
  request: RideEstimateRequest,
  bookingContinuationUrl: string,
  deepLink: (categoryId?: string) => string,
  fallbackReason?: string
): Promise<ProviderEstimateResult> {
  const fetchedAt = new Date().toISOString();
  const { route, error } = await fetchRoute(request);

  if (!route) {
    return {
      provider: providerId,
      displayName: metadata.displayName,
      status: 'unavailable',
      reason: `Estimate unavailable: ${error}${fallbackReason ? ` (${fallbackReason})` : ''}`,
      policyNotice: metadata.onboardingSummary,
      fetchedAt,
      estimates: [],
      bookingContinuationUrl,
      metadata
    };
  }

  const km = route.distanceMeters / 1000;
  const minutes = route.durationSeconds / 60;

  const estimates: NormalizedRideEstimate[] = RATE_CARDS[providerId].map((card) => {
    const raw = card.baseFare + card.perKm * km + card.perMin * minutes;
    const mid = Math.max(card.minFare, raw);
    return {
      provider: providerId,
      categoryId: card.categoryId,
      categoryName: card.categoryName,
      vehicleDescription: card.vehicleDescription,
      currency: 'INR',
      lowEstimate: Math.round(mid * (1 - ESTIMATE_RANGE_PERCENT)),
      highEstimate: Math.round(mid * (1 + ESTIMATE_RANGE_PERCENT)),
      midEstimate: Math.round(mid),
      etaSeconds: null,
      distanceMeters: route.distanceMeters,
      durationSeconds: route.durationSeconds,
      surgeMultiplier: null,
      isAvailable: true,
      priceType: 'estimate_not_confirmed',
      source: 'rate_card_estimate',
      fetchedAt,
      deepLinkUrl: deepLink(card.categoryId)
    };
  });

  return {
    provider: providerId,
    displayName: metadata.displayName,
    status: 'available',
    policyNotice:
      'Rate-card estimate from Google Maps distance and time. Not an official Ola/Uber fare; surge, tolls and taxes are not included. Confirm the final price in the app.',
    fetchedAt,
    estimates,
    bookingContinuationUrl,
    metadata
  };
}
