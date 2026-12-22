import { afterEach, describe, expect, it, vi } from 'vitest';

describe('rate-card estimates', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('computes fares from Google route distance/time and labels them as rate-card estimates', async () => {
    process.env.GOOGLE_MAPS_API_KEY = 'test-key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ routes: [{ distanceMeters: 10000, duration: '1200s' }] })
      }))
    );
    const { buildRateCardResult } = await import('../src/providers/rateCardEstimator');
    const { OlaProviderAdapter } = await import('../src/providers/olaAdapter');
    const ola = new OlaProviderAdapter();
    const req = {
      pickup: { latitude: 12.97, longitude: 77.59 },
      destination: { latitude: 12.93, longitude: 77.62 }
    };
    const result = await buildRateCardResult('ola', ola.metadata, req, 'https://x', () => 'https://y');
    expect(result.status).toBe('available');
    const mini = result.estimates.find((e) => e.categoryId === 'mini')!;
    // 50 + 11*10 + 1.2*20 = 184
    expect(mini.midEstimate).toBe(184);
    expect(mini.source).toBe('rate_card_estimate');
    expect(mini.lowEstimate).toBe(166);
    expect(mini.highEstimate).toBe(202);
  });

  it('is unavailable (no invented prices) when Google Routes fails', async () => {
    process.env.GOOGLE_MAPS_API_KEY = 'test-key';
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, text: async () => '' })));
    const { buildRateCardResult } = await import('../src/providers/rateCardEstimator');
    const { UberProviderAdapter } = await import('../src/providers/uberAdapter');
    const uber = new UberProviderAdapter();
    const result = await buildRateCardResult(
      'uber',
      uber.metadata,
      { pickup: { latitude: 1, longitude: 1 }, destination: { latitude: 2, longitude: 2 } },
      'https://x',
      () => 'https://y'
    );
    expect(result.status).toBe('unavailable');
    expect(result.estimates).toHaveLength(0);
  });

  it('uses the keyless OSRM route when no Google key is set', async () => {
    process.env.GOOGLE_MAPS_API_KEY = '';
    const fetchMock = vi.fn(async (url: string) => ({
      ok: true,
      json: async () => ({ code: 'Ok', routes: [{ distance: 10000, duration: 1200 }] }),
      url
    }));
    vi.stubGlobal('fetch', fetchMock);
    const { buildRateCardResult } = await import('../src/providers/rateCardEstimator');
    const { OlaProviderAdapter } = await import('../src/providers/olaAdapter');
    const ola = new OlaProviderAdapter();
    const result = await buildRateCardResult(
      'ola',
      ola.metadata,
      { pickup: { latitude: 12.97, longitude: 77.59 }, destination: { latitude: 12.93, longitude: 77.62 } },
      'https://x',
      () => 'https://y'
    );
    expect(String(fetchMock.mock.calls[0][0])).toContain('router.project-osrm.org');
    expect(result.status).toBe('available');
    expect(result.estimates.find((e) => e.categoryId === 'mini')!.midEstimate).toBe(184);
  });
});
