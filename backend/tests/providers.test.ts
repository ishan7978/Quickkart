import { describe, expect, it } from 'vitest';
import { OlaProviderAdapter } from '../src/providers/olaAdapter';
import { UberProviderAdapter } from '../src/providers/uberAdapter';

const sampleTrip = {
  pickup: { latitude: 12.9716, longitude: 77.5946, address: 'MG Road, Bengaluru' },
  destination: { latitude: 12.9352, longitude: 77.6245, address: 'Koramangala, Bengaluru' }
};

describe('Official provider adapters (unconfigured mode)', () => {
  it('Ola adapter never fabricates prices when credentials are absent', async () => {
    const adapter = new OlaProviderAdapter();
    expect(adapter.isConfigured().configured).toBe(false);

    const result = await adapter.fetchEstimates(sampleTrip);
    expect(result.provider).toBe('ola');
    expect(result.status).toBe('unavailable');
    expect(result.estimates).toEqual([]);
    expect(result.reason).toContain('Integration unavailable');
    expect(result.bookingContinuationUrl).toContain('https://book.olacabs.com/');
  });

  it('Uber adapter never fabricates prices and documents policy restriction', async () => {
    const adapter = new UberProviderAdapter();
    expect(adapter.isConfigured().configured).toBe(false);

    const result = await adapter.fetchEstimates(sampleTrip);
    expect(result.provider).toBe('uber');
    expect(result.status).toBe('unavailable');
    expect(result.estimates).toEqual([]);
    expect(result.policyNotice).toContain('§ II B');
    expect(result.bookingContinuationUrl).toContain('https://m.uber.com/ul/');
  });
});
