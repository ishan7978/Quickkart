export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserProfile {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  preferredCurrency: string;
  themePreference: ThemePreference;
  createdAt: string;
}

export interface GeoLocationPoint {
  label?: string;
  address: string;
  latitude: number;
  longitude: number;
  accuracyMeters?: number;
  source: 'gps' | 'manual' | 'google_maps' | 'openstreetmap';
}

export interface SavedLocation {
  id: string;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  source: 'gps' | 'manual' | 'google_maps' | 'openstreetmap';
  createdAt: string;
}

export type ProviderId = 'ola' | 'uber';

export interface ProviderStatusInfo {
  id: ProviderId;
  displayName: string;
  configured: boolean;
  status: 'configured' | 'unavailable';
  reason: string | null;
  officialDocsUrl: string;
  onboardingSummary: string;
  policyNotes: string;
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
  priceType: 'estimate_not_confirmed';
  source?: 'official_api' | 'rate_card_estimate';
  fetchedAt: string;
  deepLinkUrl?: string;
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
}

export interface RideComparisonResponse {
  status: 'available' | 'partial' | 'unavailable';
  requestedAt: string;
  pickup: { latitude: number; longitude: number; address?: string };
  destination: { latitude: number; longitude: number; address?: string };
  currency: string;
  disclaimer: string;
  providers: ProviderEstimateResult[];
  summary: {
    totalVerifiedEstimates: number;
    availableProviderCount: number;
    cheapestEstimate: NormalizedRideEstimate | null;
    fastestEstimate: NormalizedRideEstimate | null;
    mostExpensiveEstimate: NormalizedRideEstimate | null;
    maxSavingsAmount: number | null;
    maxSavingsPercent: number | null;
    crossProviderComparison: {
      currency: string;
      cheaperProvider: ProviderId | 'tie';
      midDifferenceAmount: number;
      lowDifferenceAmount: number | null;
      highDifferenceAmount: number | null;
      savingsPercent: number;
    } | null;
  };
}

export interface ComparisonHistoryItem {
  id: string;
  pickup: { address: string; latitude: number; longitude: number };
  destination: { address: string; latitude: number; longitude: number };
  status: 'available' | 'partial' | 'unavailable';
  currency: string;
  providers: Array<{
    provider: ProviderId;
    status: 'available' | 'unavailable' | 'error';
    reason?: string;
    fetchedAt: string;
    estimateCount: number;
  }>;
  summary: {
    cheapestProvider?: ProviderId;
    cheapestMidFare?: number;
    fastestProvider?: ProviderId;
    fastestEtaSeconds?: number;
    maxSavingsAmount?: number;
    maxSavingsPercent?: number;
  };
  requestedAt: string;
}

export interface AssistantReply {
  source: 'llm' | 'deterministic_fallback';
  model: string | null;
  llmConfigured: boolean;
  answer: string;
  groundedInVerifiedData: true;
  generatedAt: string;
  disclaimer: string;
}

export interface GeocodeResult {
  placeId: string;
  address: string;
  latitude: number;
  longitude: number;
  source: 'google_maps' | 'openstreetmap';
}

export type FuelType = 'petrol' | 'diesel' | 'ev';

export interface FareOption {
  id: string;
  name: string;
  description: string;
  fuelType: FuelType;
  fare: number;
  currency: 'INR';
  energyCostPerKm: number;
  energyRateLabel: string;
  breakdown: {
    baseFare: number;
    energyCost: number;
    serviceCost: number;
    timeCost: number;
    minimumFareApplied: boolean;
  };
}

export interface FareQuote {
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  path: Array<[number, number]> | null;
  options: FareOption[];
  fuelRates: {
    city: string;
    asOf: string;
    petrolPerLitre: number;
    dieselPerLitre: number;
    evPerKwh: number;
    source?: 'live' | 'ai' | 'fallback';
    evSource?: 'ai' | 'fallback';
    aiSources?: string[];
    updatedAt?: string;
    pickupArea?: string;
    usedDefaultCity?: boolean;
  };
  routeSource?: 'google' | 'osrm' | 'estimated';
  note: string;
}
