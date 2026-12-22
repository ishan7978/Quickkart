import { describe, expect, it } from 'vitest';
import { computeFareOptions, FuelRates } from '../src/services/pricingService';

const rates: FuelRates = { city: 'Test', asOf: 'now', petrolPerLitre: 108.97, dieselPerLitre: 100.68, evPerKwh: 18 };

describe('fuel-based pricing', () => {
  it('computes petrol cab fare from distance, fuel price and time', () => {
    const cab = computeFareOptions(10, 25, rates).find((o) => o.id === 'cab-petrol')!;
    // energy 10*108.97/15 = 72.65 ; service 80 ; time 25 ; base 40 -> 217.65 -> 218
    expect(cab.id).toBe('cab-petrol');
    expect(cab.fare).toBe(218);
    expect(cab.breakdown.energyCost).toBeCloseTo(72.65, 2);
  });

  it('is cheaper per km for EV than petrol at these rates and applies minimum fare', () => {
    const opts = computeFareOptions(20, 40, rates);
    const petrol = opts.find((o) => o.id === 'cab-petrol')!;
    const ev = opts.find((o) => o.id === 'cab-ev')!;
    expect(ev.fare).toBeLessThan(petrol.fare);
    const short = computeFareOptions(0.5, 2, rates).find((o) => o.id === 'cab-petrol')!;
    expect(short.fare).toBe(80);
    expect(short.breakdown.minimumFareApplied).toBe(true);
  });

  it('offers bikes, autos and cabs for petrol, diesel and EV', () => {
    const ids = computeFareOptions(8, 20, rates).map((o) => o.id);
    expect(ids).toEqual(['bike-petrol', 'bike-ev', 'auto-petrol', 'auto-diesel', 'auto-ev', 'cab-petrol', 'cab-diesel', 'cab-ev']);
  });

  it('fare rises when the fuel price rises', () => {
    const pick = (r: FuelRates) => computeFareOptions(15, 30, r).find((o) => o.id === 'cab-petrol')!.fare;
    const a = pick(rates);
    const b = pick({ ...rates, petrolPerLitre: 130 });
    expect(b).toBeGreaterThan(a);
  });
});
