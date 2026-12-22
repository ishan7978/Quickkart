export type ProviderId = 'ola' | 'uber';

export interface GeoPoint {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface RideEstimateRequest {
  pickup: GeoPoint;
  destination: GeoPoint;
  currency?: string;
}

export interface NormalizedRideEstimate {
  provider: ProviderId;
  categoryId: string;
  categoryName: string;
  vehicleDescription?: string;
  currency: string;
  lowEstimate: number | null;
  highEstimate: number | null;
  midEstimate: number | null;
  etaSeconds: number | null;
  distanceMeters: number | null;
  durationSeconds: number | null;
  surgeMultiplier: number | null;
  isAvailable: boolean;
  /** Always marks these as estimates, never confirmed booking prices */
  priceType: 'estimate_not_confirmed';
  /** 'official_api' = from the provider's authorized API; 'rate_card_estimate' = Google distance/time x editable rate card */
  source?: 'official_api' | 'rate_card_estimate';
  fetchedAt: string;
  deepLinkUrl?: string;
}

export interface ProviderMetadata {
  id: ProviderId;
  displayName: string;
  officialDocsUrl: string;
  onboardingSummary: string;
  policyNotes: string;
  bookingDeepLinkBase: string;
}

export interface ProviderEstimateResult {
  provider: ProviderId;
  displayName: string;
  status: 'available' | 'unavailable' | 'error';
  reason?: string;
  policyNotice?: string;
  fetchedAt: string;
  estimates: NormalizedRideEstimate[];
  bookingContinuationUrl: string;
  metadata: ProviderMetadata;
}

export interface RideProviderAdapter {
  readonly metadata: ProviderMetadata;
  isConfigured(): { configured: boolean; reason?: string };
  fetchEstimates(request: RideEstimateRequest): Promise<ProviderEstimateResult>;
  buildBookingDeepLink(request: RideEstimateRequest, categoryId?: string): string;
}
