import {
  getAllProviderAdapters,
  NormalizedRideEstimate,
  ProviderEstimateResult,
  ProviderId,
  RideEstimateRequest,
  RideProviderAdapter
} from '../providers';
import { getDatabaseStatus } from '../config/database';
import { ComparisonHistory } from '../models/ComparisonHistory';

export interface PairwiseComparison {
  currency: string;
  cheaperProvider: ProviderId | 'tie';
  olaEstimate: NormalizedRideEstimate;
  uberEstimate: NormalizedRideEstimate;
  midDifferenceAmount: number;
  lowDifferenceAmount: number | null;
  highDifferenceAmount: number | null;
  savingsPercent: number;
}

export interface ComparisonSummary {
  totalVerifiedEstimates: number;
  availableProviderCount: number;
  cheapestEstimate: NormalizedRideEstimate | null;
  fastestEstimate: NormalizedRideEstimate | null;
  mostExpensiveEstimate: NormalizedRideEstimate | null;
  maxSavingsAmount: number | null;
  maxSavingsPercent: number | null;
  crossProviderComparison: PairwiseComparison | null;
}

export interface RideComparisonResponse {
  status: 'available' | 'partial' | 'unavailable';
  requestedAt: string;
  pickup: RideEstimateRequest['pickup'];
  destination: RideEstimateRequest['destination'];
  currency: string;
  disclaimer: string;
  providers: ProviderEstimateResult[];
  summary: ComparisonSummary;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Pure, deterministic fare comparison math computed strictly from verified
 * backend provider estimates. Never invents fares, ETAs, or availability.
 */
export function computeComparisonSummary(
  providerResults: ProviderEstimateResult[],
  defaultCurrency = 'INR'
): ComparisonSummary {
  const pricedEstimates = providerResults.flatMap((provider) =>
    provider.estimates.filter(
      (est) => est.isAvailable && typeof est.midEstimate === 'number' && est.midEstimate >= 0
    )
  );

  const etaEstimates = providerResults.flatMap((provider) =>
    provider.estimates.filter(
      (est) => est.isAvailable && typeof est.etaSeconds === 'number' && est.etaSeconds >= 0
    )
  );

  const availableProviderCount = providerResults.filter(
    (provider) => provider.status === 'available'
  ).length;

  const cheapestEstimate =
    pricedEstimates.length > 0
      ? [...pricedEstimates].sort(
          (a, b) => (a.midEstimate as number) - (b.midEstimate as number)
        )[0]
      : null;

  const mostExpensiveEstimate =
    pricedEstimates.length > 0
      ? [...pricedEstimates].sort(
          (a, b) => (b.midEstimate as number) - (a.midEstimate as number)
        )[0]
      : null;

  const fastestEstimate =
    etaEstimates.length > 0
      ? [...etaEstimates].sort(
          (a, b) => (a.etaSeconds as number) - (b.etaSeconds as number)
        )[0]
      : null;

  // Cross-provider comparison only when both Ola and Uber return matching currency estimates.
  const olaCheapest = pricedEstimates
    .filter((est) => est.provider === 'ola')
    .sort((a, b) => (a.midEstimate as number) - (b.midEstimate as number))[0];

  const uberCheapest = pricedEstimates
    .filter((est) => est.provider === 'uber')
    .sort((a, b) => (a.midEstimate as number) - (b.midEstimate as number))[0];

  let crossProviderComparison: PairwiseComparison | null = null;

  if (
    olaCheapest &&
    uberCheapest &&
    olaCheapest.currency === uberCheapest.currency
  ) {
    const olaMid = olaCheapest.midEstimate as number;
    const uberMid = uberCheapest.midEstimate as number;
    const diff = roundMoney(Math.abs(olaMid - uberMid));
    const maxMid = Math.max(olaMid, uberMid);
    const savingsPercent = maxMid > 0 ? roundMoney((diff / maxMid) * 100) : 0;

    const lowDiff =
      olaCheapest.lowEstimate !== null && uberCheapest.lowEstimate !== null
        ? roundMoney(Math.abs(olaCheapest.lowEstimate - uberCheapest.lowEstimate))
        : null;

    const highDiff =
      olaCheapest.highEstimate !== null && uberCheapest.highEstimate !== null
        ? roundMoney(Math.abs(olaCheapest.highEstimate - uberCheapest.highEstimate))
        : null;

    crossProviderComparison = {
      currency: olaCheapest.currency || defaultCurrency,
      cheaperProvider:
        olaMid < uberMid ? 'ola' : uberMid < olaMid ? 'uber' : 'tie',
      olaEstimate: olaCheapest,
      uberEstimate: uberCheapest,
      midDifferenceAmount: diff,
      lowDifferenceAmount: lowDiff,
      highDifferenceAmount: highDiff,
      savingsPercent
    };
  }

  let maxSavingsAmount: number | null = null;
  let maxSavingsPercent: number | null = null;

  if (
    cheapestEstimate &&
    mostExpensiveEstimate &&
    cheapestEstimate.currency === mostExpensiveEstimate.currency &&
    cheapestEstimate.midEstimate !== null &&
    mostExpensiveEstimate.midEstimate !== null &&
    pricedEstimates.length >= 2
  ) {
    maxSavingsAmount = roundMoney(
      mostExpensiveEstimate.midEstimate - cheapestEstimate.midEstimate
    );
    maxSavingsPercent =
      mostExpensiveEstimate.midEstimate > 0
        ? roundMoney((maxSavingsAmount / mostExpensiveEstimate.midEstimate) * 100)
        : 0;
  }

  return {
    totalVerifiedEstimates: pricedEstimates.length,
    availableProviderCount,
    cheapestEstimate,
    fastestEstimate,
    mostExpensiveEstimate,
    maxSavingsAmount,
    maxSavingsPercent,
    crossProviderComparison
  };
}

export async function compareRides(
  request: RideEstimateRequest,
  userId?: string,
  adapters: RideProviderAdapter[] = getAllProviderAdapters()
): Promise<RideComparisonResponse> {
  const requestedAt = new Date().toISOString();
  const currency = (request.currency ?? 'INR').toUpperCase();

  const providers = await Promise.all(
    adapters.map((adapter) => adapter.fetchEstimates({ ...request, currency }))
  );

  const summary = computeComparisonSummary(providers, currency);

  let status: RideComparisonResponse['status'] = 'unavailable';
  if (summary.availableProviderCount === providers.length && providers.length > 0) {
    status = 'available';
  } else if (summary.availableProviderCount > 0) {
    status = 'partial';
  }

  const response: RideComparisonResponse = {
    status,
    requestedAt,
    pickup: request.pickup,
    destination: request.destination,
    currency,
    disclaimer:
      'All displayed fares (when available from authorized APIs) are live estimates, NOT confirmed booking prices. Final prices are confirmed inside the respective provider app.',
    providers,
    summary
  };

  if (userId && getDatabaseStatus().connected) {
    await ComparisonHistory.create({
      userId,
      pickup: {
        address:
          request.pickup.address ??
          `${request.pickup.latitude.toFixed(5)}, ${request.pickup.longitude.toFixed(5)}`,
        latitude: request.pickup.latitude,
        longitude: request.pickup.longitude
      },
      destination: {
        address:
          request.destination.address ??
          `${request.destination.latitude.toFixed(5)}, ${request.destination.longitude.toFixed(5)}`,
        latitude: request.destination.latitude,
        longitude: request.destination.longitude
      },
      status,
      currency,
      providers: providers.map((p) => ({
        provider: p.provider,
        status: p.status,
        reason: p.reason,
        fetchedAt: new Date(p.fetchedAt),
        estimateCount: p.estimates.length
      })),
      summary: {
        cheapestProvider: summary.cheapestEstimate?.provider,
        cheapestMidFare: summary.cheapestEstimate?.midEstimate ?? undefined,
        fastestProvider: summary.fastestEstimate?.provider,
        fastestEtaSeconds: summary.fastestEstimate?.etaSeconds ?? undefined,
        maxSavingsAmount: summary.maxSavingsAmount ?? undefined,
        maxSavingsPercent: summary.maxSavingsPercent ?? undefined
      },
      requestedAt: new Date(requestedAt)
    });
  }

  return response;
}
