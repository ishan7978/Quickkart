import { describe, expect, it } from 'vitest';
import { validateAiRates } from '../src/services/aiFuelPriceService';

describe('AI fuel price validation', () => {
  it('accepts sane values and rejects absurd or far-off ones', () => {
    const ok = validateAiRates({ petrol_per_litre: 109.2, diesel_per_litre: 100.9, ev_charging_per_kwh: 18 });
    expect(ok).toEqual({ petrolPerLitre: 109.2, dieselPerLitre: 100.9, evPerKwh: 18 });
    const bad = validateAiRates({ petrol_per_litre: 1.09, diesel_per_litre: 400, ev_charging_per_kwh: 900 });
    expect(bad).toEqual({ petrolPerLitre: null, dieselPerLitre: null, evPerKwh: null });
    expect(validateAiRates({ petrol_per_litre: null }).petrolPerLitre).toBeNull();
  });
});
