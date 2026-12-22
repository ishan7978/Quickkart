import { env } from '../config/env';
import { logger } from '../config/logger';
import { buildRateCardResult, isRateCardFallbackEnabled } from './rateCardEstimator';
import {
  NormalizedRideEstimate,
  ProviderEstimateResult,
  ProviderMetadata,
  RideEstimateRequest,
  RideProviderAdapter
} from './types';

interface OlaProduct {
  id?: string;
  display_name?: string;
  category?: string;
  description?: string;
  eta?: number;
  currency?: string;
  ride_estimate?: {
    amount_min?: number;
    amount_max?: number;
    distance?: number;
    travel_time_in_minutes?: number;
  };
  fare_breakup?: Array<{
    surcharge?: Array<{ value?: number }>;
  }>;
}

interface OlaProductsResponse {
  categories?: OlaProduct[];
  ride_estimate?: Array<{
    category?: string;
    amount_min?: number;
    amount_max?: number;
    distance?: number;
    travel_time_in_minutes?: number;
    currency?: string;
  }>;
}

/**
 * Official Ola Cabs Developer API adapter.
 *
 * Eligibility & onboarding (verified from official Ola docs):
 * - Invite-only / partner-only access via affiliates@olacabs.com.
 * - Requires business profile, app store traction, integration type
 *   (Full API vs Deep Linking), projected 3-month transaction volume,
 *   sandbox development, and certification review (screenshots/video)
 *   before production X-APP-TOKEN credentials are issued.
 *
 * Official documented Ride Availability/Estimate endpoint:
 * - GET /v1/products
 * - Query params: pickup_lat, pickup_lng, drop_lat, drop_lng (optional category, service_type)
 * - Headers: X-APP-TOKEN (required), Authorization: Bearer <user_token> (optional for basic ETA)
 *
 * QuickKart NEVER scrapes Ola or invents credentials/prices.
 */
export class OlaProviderAdapter implements RideProviderAdapter {
  public readonly metadata: ProviderMetadata = {
    id: 'ola',
    displayName: 'Ola',
    officialDocsUrl: 'https://developers.olacabs.com/docs/ride-availability',
    onboardingSummary:
      'Invite-only partner approval required via affiliates@olacabs.com with sandbox certification before production access.',
    policyNotes:
      'Only authorized partner X-APP-TOKEN credentials and approved base URLs may be used. Displayed values are estimates, not confirmed booking fares.',
    bookingDeepLinkBase: 'https://book.olacabs.com/'
  };

  public isConfigured(): { configured: boolean; reason?: string } {
    if (!env.OLA_API_ENABLED) {
      return {
        configured: false,
        reason:
          'Integration unavailable: Ola Developer API is disabled (requires invite-only partner approval from affiliates@olacabs.com).'
      };
    }

    if (!env.OLA_API_BASE_URL || !env.OLA_APP_TOKEN) {
      return {
        configured: false,
        reason:
          'Integration unavailable: OLA_API_BASE_URL and OLA_APP_TOKEN are not configured on the backend.'
      };
    }

    if (!env.OLA_API_BASE_URL.startsWith('https://')) {
      return {
        configured: false,
        reason:
          'Integration unavailable: OLA_API_BASE_URL must use HTTPS.'
      };
    }

    return { configured: true };
  }

  public buildBookingDeepLink(request: RideEstimateRequest, categoryId?: string): string {
    const params = new URLSearchParams({
      pickup_lat: String(request.pickup.latitude),
      pickup_lng: String(request.pickup.longitude),
      drop_lat: String(request.destination.latitude),
      drop_lng: String(request.destination.longitude),
      serviceType: 'p2p'
    });
    if (categoryId) {
      params.set('category', categoryId);
    }
    return `${this.metadata.bookingDeepLinkBase}?${params.toString()}`;
  }

  public async fetchEstimates(
    request: RideEstimateRequest
  ): Promise<ProviderEstimateResult> {
    const fetchedAt = new Date().toISOString();
    const bookingContinuationUrl = this.buildBookingDeepLink(request);
    const configCheck = this.isConfigured();

    if (!configCheck.configured && isRateCardFallbackEnabled()) {
      return buildRateCardResult(
        'ola',
        this.metadata,
        request,
        bookingContinuationUrl,
        (categoryId) => this.buildBookingDeepLink(request, categoryId),
        'official API not configured'
      );
    }

    if (!configCheck.configured) {
      return {
        provider: 'ola',
        displayName: this.metadata.displayName,
        status: 'unavailable',
        reason: configCheck.reason,
        policyNotice: this.metadata.onboardingSummary,
        fetchedAt,
        estimates: [],
        bookingContinuationUrl,
        metadata: this.metadata
      };
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      env.EXTERNAL_API_TIMEOUT_MS
    );

    try {
      const baseUrl = env.OLA_API_BASE_URL.replace(/\/+$/, '');
      const url = new URL(`${baseUrl}/v1/products`);
      url.searchParams.set('pickup_lat', String(request.pickup.latitude));
      url.searchParams.set('pickup_lng', String(request.pickup.longitude));
      url.searchParams.set('drop_lat', String(request.destination.latitude));
      url.searchParams.set('drop_lng', String(request.destination.longitude));

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-APP-TOKEN': env.OLA_APP_TOKEN
      };

      if (env.OLA_ACCESS_TOKEN) {
        headers.Authorization = `Bearer ${env.OLA_ACCESS_TOKEN}`;
      }

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers,
        signal: controller.signal
      });

      if (!response.ok) {
        logger.warn(
          { provider: 'ola', status: response.status },
          'Ola API returned non-OK response'
        );
        return {
          provider: 'ola',
          displayName: this.metadata.displayName,
          status: 'error',
          reason: `Integration unavailable: Ola API responded with HTTP ${response.status}.`,
          policyNotice: this.metadata.policyNotes,
          fetchedAt,
          estimates: [],
          bookingContinuationUrl,
          metadata: this.metadata
        };
      }

      const data = (await response.json()) as OlaProductsResponse;
      const estimateByCategory = new Map(
        (data.ride_estimate ?? []).map((item) => [item.category ?? '', item])
      );

      const estimates: NormalizedRideEstimate[] = (data.categories ?? []).map(
        (cat) => {
          const categoryKey = cat.id ?? cat.category ?? '';
          const matchedEstimate =
            cat.ride_estimate ?? estimateByCategory.get(categoryKey);
          const low =
            typeof matchedEstimate?.amount_min === 'number'
              ? matchedEstimate.amount_min
              : null;
          const high =
            typeof matchedEstimate?.amount_max === 'number'
              ? matchedEstimate.amount_max
              : null;
          const mid =
            low !== null && high !== null
              ? Number(((low + high) / 2).toFixed(2))
              : low ?? high;

          const etaSeconds =
            typeof cat.eta === 'number' && cat.eta >= 0 ? Math.round(cat.eta * 60) : null;
          const distanceMeters =
            typeof matchedEstimate?.distance === 'number'
              ? Math.round(matchedEstimate.distance * 1000)
              : null;
          const durationSeconds =
            typeof matchedEstimate?.travel_time_in_minutes === 'number'
              ? Math.round(matchedEstimate.travel_time_in_minutes * 60)
              : null;

          return {
            provider: 'ola',
            categoryId: categoryKey || 'unknown',
            categoryName: cat.display_name ?? categoryKey ?? 'Ola Ride',
            vehicleDescription: cat.description,
            currency:
              cat.currency ??
              (matchedEstimate &&
              'currency' in matchedEstimate &&
              typeof matchedEstimate.currency === 'string'
                ? matchedEstimate.currency
                : undefined) ??
              request.currency ??
              'INR',
            lowEstimate: low,
            highEstimate: high,
            midEstimate: mid,
            etaSeconds,
            distanceMeters,
            durationSeconds,
            surgeMultiplier: null,
            isAvailable: cat.eta !== undefined && cat.eta !== null && cat.eta >= 0,
            priceType: 'estimate_not_confirmed',
            fetchedAt,
            deepLinkUrl: this.buildBookingDeepLink(request, categoryKey || undefined)
          };
        }
      );

      return {
        provider: 'ola',
        displayName: this.metadata.displayName,
        status: estimates.length > 0 ? 'available' : 'unavailable',
        reason:
          estimates.length === 0
            ? 'No Ola ride categories returned for the selected coordinates.'
            : undefined,
        policyNotice: this.metadata.policyNotes,
        fetchedAt,
        estimates,
        bookingContinuationUrl,
        metadata: this.metadata
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      logger.error({ provider: 'ola', err }, 'Failed to fetch Ola estimates');
      return {
        provider: 'ola',
        displayName: this.metadata.displayName,
        status: 'error',
        reason: isAbort
          ? 'Integration unavailable: Ola API request timed out.'
          : 'Integration unavailable: Could not reach the configured Ola API endpoint.',
        policyNotice: this.metadata.policyNotes,
        fetchedAt,
        estimates: [],
        bookingContinuationUrl,
        metadata: this.metadata
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
