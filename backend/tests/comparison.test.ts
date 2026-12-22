import { describe, expect, it } from 'vitest';
import { computeComparisonSummary } from '../src/services/comparisonService';
import { buildDeterministicSummary } from '../src/services/assistantService';
import { ProviderEstimateResult } from '../src/providers/types';

function makeProviderResult(
  provider: 'ola' | 'uber',
  overrides: Partial<ProviderEstimateResult>
): ProviderEstimateResult {
  return {
    provider,
    displayName: provider === 'ola' ? 'Ola' : 'Uber',
    status: 'unavailable',
    fetchedAt: '2026-01-01T00:00:00.000Z',
    estimates: [],
    bookingContinuationUrl:
      provider === 'ola' ? 'https://book.olacabs.com/' : 'https://m.uber.com/ul/',
    metadata: {
      id: provider,
      displayName: provider === 'ola' ? 'Ola' : 'Uber',
      officialDocsUrl: 'https://example.com',
      onboardingSummary: 'Test metadata',
      policyNotes: 'Test policy',
      bookingDeepLinkBase: 'https://example.com'
    },
    ...overrides
  };
}

describe('Comparison math and AI grounding', () => {
  it('returns null comparisons when no providers return verified estimates', () => {
    const summary = computeComparisonSummary([
      makeProviderResult('ola', { reason: 'Integration unavailable' }),
      makeProviderResult('uber', { reason: 'Integration unavailable' })
    ]);

    expect(summary.totalVerifiedEstimates).toBe(0);
    expect(summary.availableProviderCount).toBe(0);
    expect(summary.cheapestEstimate).toBeNull();
    expect(summary.fastestEstimate).toBeNull();
    expect(summary.crossProviderComparison).toBeNull();
    expect(summary.maxSavingsAmount).toBeNull();
  });

  it('computes exact midpoint, low, high differences and savings % from unit test fixtures', () => {
    const olaResult = makeProviderResult('ola', {
      status: 'available',
      estimates: [
        {
          provider: 'ola',
          categoryId: 'mini',
          categoryName: 'Mini',
          currency: 'INR',
          lowEstimate: 180,
          highEstimate: 220,
          midEstimate: 200,
          etaSeconds: 300,
          distanceMeters: 6200,
          durationSeconds: 1200,
          surgeMultiplier: null,
          isAvailable: true,
          priceType: 'estimate_not_confirmed',
          fetchedAt: '2026-01-01T00:00:00.000Z'
        }
      ]
    });

    const uberResult = makeProviderResult('uber', {
      status: 'available',
      estimates: [
        {
          provider: 'uber',
          categoryId: 'uber-go',
          categoryName: 'Uber Go',
          currency: 'INR',
          lowEstimate: 230,
          highEstimate: 270,
          midEstimate: 250,
          etaSeconds: 180,
          distanceMeters: 6200,
          durationSeconds: 1140,
          surgeMultiplier: 1.0,
          isAvailable: true,
          priceType: 'estimate_not_confirmed',
          fetchedAt: '2026-01-01T00:00:00.000Z'
        }
      ]
    });

    const summary = computeComparisonSummary([olaResult, uberResult], 'INR');
    expect(summary.totalVerifiedEstimates).toBe(2);
    expect(summary.cheapestEstimate?.provider).toBe('ola');
    expect(summary.fastestEstimate?.provider).toBe('uber');
    expect(summary.maxSavingsAmount).toBe(50);
    expect(summary.maxSavingsPercent).toBe(20);
    expect(summary.crossProviderComparison?.cheaperProvider).toBe('ola');
    expect(summary.crossProviderComparison?.midDifferenceAmount).toBe(50);
    expect(summary.crossProviderComparison?.lowDifferenceAmount).toBe(50);
    expect(summary.crossProviderComparison?.highDifferenceAmount).toBe(50);
    expect(summary.crossProviderComparison?.savingsPercent).toBe(20);
  });

  it('deterministic assistant summary explicitly reports unavailable providers without guessing', () => {
    const text = buildDeterministicSummary('Which ride is cheaper?', {
      status: 'unavailable',
      requestedAt: '2026-01-01T00:00:00.000Z',
      pickup: { latitude: 12.97, longitude: 77.59 },
      destination: { latitude: 12.93, longitude: 77.62 },
      currency: 'INR',
      disclaimer: 'Estimates only',
      providers: [
        makeProviderResult('ola', { reason: 'Integration unavailable: Ola not configured' }),
        makeProviderResult('uber', { reason: 'Integration unavailable: Uber not configured' })
      ],
      summary: {
        totalVerifiedEstimates: 0,
        availableProviderCount: 0,
        cheapestEstimate: null,
        fastestEstimate: null,
        mostExpensiveEstimate: null,
        maxSavingsAmount: null,
        maxSavingsPercent: null,
        crossProviderComparison: null
      }
    });

    expect(text).toContain('Integration unavailable');
    expect(text).toContain('cannot be calculated');
  });
});
