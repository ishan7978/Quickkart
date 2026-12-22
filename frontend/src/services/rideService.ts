import { apiRequest } from './api';
import {
  ComparisonHistoryItem,
  GeoLocationPoint,
  FareQuote,
  ProviderStatusInfo,
  RideComparisonResponse
} from '../types';

export function fetchProvidersStatus(): Promise<{ providers: ProviderStatusInfo[] }> {
  return apiRequest<{ providers: ProviderStatusInfo[] }>('/rides/providers', {
    skipAuth: true
  });
}

export function compareRideFares(payload: {
  pickup: GeoLocationPoint;
  destination: GeoLocationPoint;
  currency?: string;
}): Promise<RideComparisonResponse> {
  return apiRequest<RideComparisonResponse>('/rides/compare', {
    method: 'POST',
    body: JSON.stringify({
      pickup: {
        latitude: payload.pickup.latitude,
        longitude: payload.pickup.longitude,
        address: payload.pickup.address
      },
      destination: {
        latitude: payload.destination.latitude,
        longitude: payload.destination.longitude,
        address: payload.destination.address
      },
      currency: payload.currency ?? 'INR'
    })
  });
}

export function fetchComparisonHistory(
  limit = 20
): Promise<{ items: ComparisonHistoryItem[] }> {
  return apiRequest<{ items: ComparisonHistoryItem[] }>(
    `/rides/history?limit=${encodeURIComponent(String(limit))}`
  );
}

export function fetchFareQuote(payload: {
  pickup: GeoLocationPoint;
  destination: GeoLocationPoint;
}): Promise<FareQuote> {
  return apiRequest<FareQuote>('/rides/quote', {
    method: 'POST',
    skipAuth: true,
    body: JSON.stringify({
      pickup: { latitude: payload.pickup.latitude, longitude: payload.pickup.longitude },
      destination: { latitude: payload.destination.latitude, longitude: payload.destination.longitude }
    })
  });
}
