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

interface UberPriceEstimate {
  product_id?: string;
  localized_display_name?: string;
  display_name?: string;
  currency_code?: string;
  low_estimate?: number | null;
  high_estimate?: number | null;
  surge_multiplier?: number | null;
  duration?: number | null;
  distance?: number | null;
}

interface UberTimeEstimate {
  product_id?: string;
  estimate?: number | null;
}

/**
 * Official Uber Riders Estimates API adapter.
 *
 * Eligibility & critical Terms of Use constraint (verified from Uber docs):
 * - Endpoints: GET /v1.2/estimates/price and GET /v1.2/estimates/time
 * - Explicit partner approval via Uber Developer Dashboard / Business Development required.
 * - IMPORTANT POLICY CONSTRAINT: Uber's API Terms of Use (§ II B) prohibit using
 *   Uber API data to build price-comparison tools juxtaposing Uber fares directly
 *   against competing services.
 *
 * Therefore, this adapter defaults to UNAVAILABLE unless BOTH UBER_API_ENABLED=true
 * AND UBER_COMPARISON_POLICY_APPROVED=true (confirming written authorization from Uber)
 * alongside valid HTTPS endpoint & credentials.
 *
 * QuickKart NEVER scrapes Uber or bypasses Uber's terms or access controls.
 */
export class UberProviderAdapter implements RideProviderAdapter {
  public readonly metadata: ProviderMetadata = {
    id: 'uber',
    displayName: 'Uber',
    officialDocsUrl: 'https://developer.uber.com/docs/riders/references/api/v1.2/estimates-price-get',
    onboardingSummary:
      'Requires explicit Uber developer/partner approval via developer.uber.com and Uber Business Development.',
    policyNotes:
      'Uber API Terms of Use (§ II B) restrict comparing Uber API fares against competitors. Written policy approval is required before enabling live comparison.',
    bookingDeepLinkBase: 'https://m.uber.com/ul/'
  };

  public isConfigured(): { configured: boolean; reason?: string } {
    if (!env.UBER_API_ENABLED) {
      return {
        configured: false,
        reason:
          'Integration unavailable: Uber Developer API is disabled (requires explicit partner approval from Uber).'
      };
    }

    if (!env.UBER_COMPARISON_POLICY_APPROVED) {
      return {
        configured: false,
        reason:
          'Integration unavailable: Uber API Terms of Use (§ II B) restrict competitor price comparisons. Set UBER_COMPARISON_POLICY_APPROVED=true only after written Uber authorization.'
      };
    }

    if (!env.UBER_API_BASE_URL || (!env.UBER_SERVER_TOKEN && !env.UBER_ACCESS_TOKEN)) {
      return {
        configured: false,
        reason:
          'Integration unavailable: UBER_API_BASE_URL and Uber API credentials (UBER_SERVER_TOKEN or UBER_ACCESS_TOKEN) are not configured.'
      };
    }

    if (!env.UBER_API_BASE_URL.startsWith('https://')) {
      return {
        configured: false,
        reason:
          'Integration unavailable: UBER_API_BASE_URL must use HTTPS.'
      };
    }

    return { configured: true };
  }

  public buildBookingDeepLink(request: RideEstimateRequest, productId?: string): string {
    const params = new URLSearchParams({
      action: 'setPickup',
      'pickup[latitude]': String(request.pickup.latitude),
      'pickup[longitude]': String(request.pickup.longitude),
      'dropoff[latitude]': String(request.destination.latitude),
      'dropoff[longitude]': String(request.destination.longitude)
    });
    if (productId) {
      params.set('product_id', productId);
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
        'uber',
        this.metadata,
        request,
        bookingContinuationUrl,
        (categoryId) => this.buildBookingDeepLink(request, categoryId),
        'official API not configured'
      );
    }

    if (!configCheck.configured) {
      return {
        provider: 'uber',
        displayName: this.metadata.displayName,
        status: 'unavailable',
        reason: configCheck.reason,
        policyNotice: this.metadata.policyNotes,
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
      const baseUrl = env.UBER_API_BASE_URL.replace(/\/+$/, '');
      const priceUrl = new URL(`${baseUrl}/v1.2/estimates/price`);
      priceUrl.searchParams.set('start_latitude', String(request.pickup.latitude));
      priceUrl.searchParams.set('start_longitude', String(request.pickup.longitude));
      priceUrl.searchParams.set('end_latitude', String(request.destination.latitude));
      priceUrl.searchParams.set('end_longitude', String(request.destination.longitude));

      const timeUrl = new URL(`${baseUrl}/v1.2/estimates/time`);
      timeUrl.searchParams.set('start_latitude', String(request.pickup.latitude));
      timeUrl.searchParams.set('start_longitude', String(request.pickup.longitude));

      const headers: Record<string, string> = {
        Accept: 'application/json',
        Authorization: env.UBER_ACCESS_TOKEN
          ? `Bearer ${env.UBER_ACCESS_TOKEN}`
          : `Token ${env.UBER_SERVER_TOKEN}`
      };

      const [priceRes, timeRes] = await Promise.all([
        fetch(priceUrl.toString(), { method: 'GET', headers, signal: controller.signal }),
        fetch(timeUrl.toString(), { method: 'GET', headers, signal: controller.signal })
      ]);

      if (!priceRes.ok) {
        logger.warn(
          { provider: 'uber', status: priceRes.status },
          'Uber price estimates API returned non-OK response'
        );
        return {
          provider: 'uber',
          displayName: this.metadata.displayName,
          status: 'error',
          reason: `Integration unavailable: Uber API responded with HTTP ${priceRes.status}.`,
          policyNotice: this.metadata.policyNotes,
          fetchedAt,
          estimates: [],
          bookingContinuationUrl,
          metadata: this.metadata
        };
      }

      const priceJson = (await priceRes.json()) as { prices?: UberPriceEstimate[] };
      const timeJson = timeRes.ok
        ? ((await timeRes.json()) as { times?: UberTimeEstimate[] })
        : { times: [] };

      const etaMap = new Map(
        (timeJson.times ?? []).map((item) => [item.product_id ?? '', item.estimate ?? null])
      );

      const estimates: NormalizedRideEstimate[] = (priceJson.prices ?? []).map(
        (item) => {
          const low = typeof item.low_estimate === 'number' ? item.low_estimate : null;
          const high = typeof item.high_estimate === 'number' ? item.high_estimate : null;
          const mid =
            low !== null && high !== null
              ? Number(((low + high) / 2).toFixed(2))
              : low ?? high;
          const productId = item.product_id ?? 'unknown';
          const etaSeconds = etaMap.get(productId) ?? null;

          return {
            provider: 'uber',
            categoryId: productId,
            categoryName:
              item.localized_display_name ?? item.display_name ?? 'Uber Ride',
            currency: item.currency_code ?? request.currency ?? 'INR',
            lowEstimate: low,
            highEstimate: high,
            midEstimate: mid,
            etaSeconds,
            // Uber price API reports distance in miles; convert to meters accurately.
            distanceMeters:
              typeof item.distance === 'number'
                ? Math.round(item.distance * 1609.344)
                : null,
            durationSeconds:
              typeof item.duration === 'number' ? Math.round(item.duration) : null,
            surgeMultiplier:
              typeof item.surge_multiplier === 'number' ? item.surge_multiplier : null,
            isAvailable: etaSeconds !== null ? etaSeconds >= 0 : low !== null,
            priceType: 'estimate_not_confirmed',
            fetchedAt,
            deepLinkUrl: this.buildBookingDeepLink(request, productId)
          };
        }
      );

      return {
        provider: 'uber',
        displayName: this.metadata.displayName,
        status: estimates.length > 0 ? 'available' : 'unavailable',
        reason:
          estimates.length === 0
            ? 'No Uber ride categories returned for the selected coordinates.'
            : undefined,
        policyNotice: this.metadata.policyNotes,
        fetchedAt,
        estimates,
        bookingContinuationUrl,
        metadata: this.metadata
      };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      logger.error({ provider: 'uber', err }, 'Failed to fetch Uber estimates');
      return {
        provider: 'uber',
        displayName: this.metadata.displayName,
        status: 'error',
        reason: isAbort
          ? 'Integration unavailable: Uber API request timed out.'
          : 'Integration unavailable: Could not reach the configured Uber API endpoint.',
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
