import { apiRequest } from './api';
import { GeocodeResult, SavedLocation } from '../types';

export interface SearchLocationsResponse {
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

export function searchPlaces(query: string): Promise<SearchLocationsResponse> {
  return apiRequest<SearchLocationsResponse>(
    `/locations/search?q=${encodeURIComponent(query)}`,
    { skipAuth: true, timeoutMs: 45000 }
  );
}

export function reverseGeocodePoint(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResponse> {
  return apiRequest<ReverseGeocodeResponse>(
    `/locations/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
    { skipAuth: true, timeoutMs: 45000 }
  );
}

export function listSavedLocations(): Promise<{ locations: SavedLocation[] }> {
  return apiRequest<{ locations: SavedLocation[] }>('/locations/saved');
}

export function createSavedLocation(payload: {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  source?: 'gps' | 'manual' | 'google_maps' | 'openstreetmap';
}): Promise<{ location: SavedLocation }> {
  return apiRequest<{ location: SavedLocation }>('/locations/saved', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export function deleteSavedLocation(id: string): Promise<{ deleted: boolean }> {
  return apiRequest<{ deleted: boolean }>(`/locations/saved/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}
