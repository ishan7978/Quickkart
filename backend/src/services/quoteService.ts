import { estimateRoute, fetchRoute, RouteInfo } from '../providers/rateCardEstimator';
import { RideEstimateRequest } from '../providers/types';
import { AppError } from '../middleware/errorHandler';
import { computeFareOptions, FuelRates, PricedOption } from './pricingService';
import { getCurrentFuelRates } from './fuelPriceService';
import { getRegionForPoint } from './geocodingService';

export interface FareQuote {
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  path: RouteInfo['path'] | null;
  options: PricedOption[];
  fuelRates: FuelRates;
  /** 'google' / 'osrm' = real road route; 'estimated' = straight line x 1.35 because routing was unreachable */
  routeSource: NonNullable<RouteInfo['source']>;
  note: string;
}

/** QuickKart's own fare: road distance + time x fuel/electricity rates. */
export async function getFareQuote(request: RideEstimateRequest): Promise<FareQuote> {
  // route and the pickup's city (for local fuel prices) are independent, so fetch them together
  const [routed, region] = await Promise.all([
    fetchRoute(request),
    getRegionForPoint(request.pickup.latitude, request.pickup.longitude)
  ]);
  const route = routed.route ?? estimateRoute(request);
  if (!routed.route && route.distanceMeters < 1) {
    throw new AppError(`Could not calculate the route: ${routed.error}`, 502, 'ROUTE_UNAVAILABLE');
  }

  const km = route.distanceMeters / 1000;
  const rates = await getCurrentFuelRates(region ?? undefined);
  const routeSource = route.source ?? 'osrm';

  const fuelNote =
    rates.source === 'live'
      ? `live prices for ${rates.city}${rates.usedDefaultCity ? ` (no price listed for ${rates.pickupArea}, so the nearest configured city is used)` : ''}, updated ${rates.asOf}`
      : `fallback values, last set ${rates.asOf}`;

  return {
    distanceMeters: route.distanceMeters,
    distanceKm: Math.round(km * 10) / 10,
    durationSeconds: route.durationSeconds,
    path: route.path ?? null,
    options: computeFareOptions(km, route.durationSeconds / 60, rates),
    fuelRates: rates,
    routeSource,
    note: `Fare = base + fuel/electricity cost for the distance + service cost + time. Fuel rates: ${fuelNote}.${
      routeSource === 'estimated' ? ' Routing service unreachable: distance is a straight-line estimate x 1.35.' : ''
    }`
  };
}
