import { describe, it, expect } from 'vitest';
import { buildDeterministicSummary } from '../src/services/assistantService';

const trip = {
  pickup: 'KIIT Road',
  destination: 'Infocity',
  distanceKm: 6.2,
  durationMinutes: 18,
  options: [
    { name: 'Cab (Petrol)', fuelType: 'petrol', fare: 142 },
    { name: 'Bike (EV)', fuelType: 'ev', fare: 48 },
    { name: 'Auto (Petrol)', fuelType: 'petrol', fare: 96 }
  ]
};

describe('assistant trip context', () => {
  it('summarises the real cheapest and priciest option from the trip', () => {
    const text = buildDeterministicSummary('lowest ride?', undefined, trip);
    expect(text).toContain('Bike (EV)');
    expect(text).toContain('48');
    expect(text).toContain('Cab (Petrol)');
    expect(text).toContain('142');
    expect(text).toContain('estimates');
  });

  it('asks for a trip when nothing is attached', () => {
    const text = buildDeterministicSummary('lowest ride?');
    expect(text).toContain('Ride tab');
  });
});
