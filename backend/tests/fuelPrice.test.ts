import { afterEach, describe, expect, it, vi } from 'vitest';

const feed = {
  last_updated_ist: '2026-12-20T06:00:00+05:30',
  petrol: [{ city: 'Bhubaneshwar', price: 109.1 }, { city: 'New Delhi', price: 94.77 }],
  diesel: [{ city: 'Bhubaneshwar', price: 100.9 }, { city: 'New Delhi', price: 87.67 }]
};

describe('live fuel prices', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('matches city spellings regardless of sh/s, case and spaces', async () => {
    const { normalizeCity, findCityPrice } = await import('../src/services/fuelPriceService');
    expect(normalizeCity('Bhubaneshwar')).toBe(normalizeCity('bhubaneswar'));
    expect(findCityPrice(feed.petrol, 'Bhubaneswar')).toBe(109.1);
    expect(findCityPrice(feed.petrol, 'Cuttack')).toBeNull();
    expect(findCityPrice([{ city: 'Bhubaneswar', price: 5 }], 'Bhubaneswar')).toBeNull();
  });

  it('uses live prices when the feed has the city', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => feed })));
    const { getCurrentFuelRates } = await import('../src/services/fuelPriceService');
    const r = await getCurrentFuelRates();
    expect(r.source).toBe('live');
    expect(r.petrolPerLitre).toBe(109.1);
    expect(r.dieselPerLitre).toBe(100.9);
  });

  it('falls back to .env values and says so when the feed fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    const { getCurrentFuelRates } = await import('../src/services/fuelPriceService');
    const r = await getCurrentFuelRates();
    expect(r.source).toBe('fallback');
    expect(r.petrolPerLitre).toBe(108.97);
  });

  it('falls back when the city is not in the feed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ ...feed, petrol: [], diesel: [] }) })));
    const { getCurrentFuelRates } = await import('../src/services/fuelPriceService');
    expect((await getCurrentFuelRates()).source).toBe('fallback');
  });
});

describe('pickup-based fuel prices', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const multi = {
    last_updated_ist: '2026-12-20T06:00:00+05:30',
    petrol: [
      { city: 'Bhubaneswar', state: 'Odisha', price: 108.97 },
      { city: 'Cuttack', state: 'Odisha', price: 109.2 },
      { city: 'Aurangabad', state: 'Bihar', price: 106 },
      { city: 'Aurangabad', state: 'Maharashtra', price: 105 }
    ],
    diesel: [
      { city: 'Bhubaneswar', state: 'Odisha', price: 100.68 },
      { city: 'Cuttack', state: 'Odisha', price: 100.9 },
      { city: 'Aurangabad', state: 'Bihar', price: 93 },
      { city: 'Aurangabad', state: 'Maharashtra', price: 91 }
    ]
  };

  it("uses the pickup city's price, not the configured default", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => multi })));
    const { getCurrentFuelRates } = await import('../src/services/fuelPriceService');
    const r = await getCurrentFuelRates({ localities: ['Cuttack'], state: 'Odisha' });
    expect(r.city).toBe('Cuttack');
    expect(r.petrolPerLitre).toBe(109.2);
    expect(r.usedDefaultCity).toBe(false);
  });

  it('disambiguates same-named cities by state', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => multi })));
    const { getCurrentFuelRates } = await import('../src/services/fuelPriceService');
    const r = await getCurrentFuelRates({ localities: ['Aurangabad'], state: 'Maharashtra' });
    expect(r.petrolPerLitre).toBe(105);
  });

  it('falls back to the default city (and says so) when the pickup city is not in the feed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => multi })));
    const { getCurrentFuelRates } = await import('../src/services/fuelPriceService');
    const r = await getCurrentFuelRates({ localities: ['Nowhereville'], state: 'Odisha' });
    expect(r.city).toBe('Bhubaneswar');
    expect(r.usedDefaultCity).toBe(true);
    expect(r.source).toBe('live');
  });
});
