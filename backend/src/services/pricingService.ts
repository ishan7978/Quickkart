/**
 * QuickKart fuel-based fare calculation (pure, deterministic, unit-tested).
 *
 * fare = baseFare
 *      + distanceKm x (fuelPrice / efficiency)      <- fuel / electricity cost for the trip
 *      + distanceKm x serviceCostPerKm              <- driver earning, upkeep, platform margin
 *      + minutes x perMinute                        <- time in traffic
 *   (never below minFare, rounded to whole rupees)
 *
 * Fuel prices come from env (see FUEL_* / PETROL_* / DIESEL_* / EV_* settings).
 * Efficiency, service cost and fare constants below are editable demo assumptions.
 */
export type FuelType = 'petrol' | 'diesel' | 'ev';

export interface FuelRates {
  city: string;
  asOf: string;
  petrolPerLitre: number;
  dieselPerLitre: number;
  evPerKwh: number;
  /** 'live' = fetched from the live feed; 'fallback' = values from .env */
  /** where petrol/diesel came from: live feed, AI web lookup, or .env fallback */
  source?: 'live' | 'ai' | 'fallback';
  /** where the EV rate came from */
  evSource?: 'ai' | 'fallback';
  /** web pages the AI lookup cited (if any) */
  aiSources?: string[];
  /** when the live feed last updated (ISO), if source is live */
  updatedAt?: string;
  /** the pickup's own city/area name, when known */
  pickupArea?: string;
  /** true if the pickup city had no price in the feed so the default city's price was used */
  usedDefaultCity?: boolean;
}

export interface VehicleProfile {
  id: string;
  name: string;
  description: string;
  fuelType: FuelType;
  /** km per litre (petrol/diesel) or km per kWh (EV) */
  efficiency: number;
  baseFare: number;
  serviceCostPerKm: number;
  perMinute: number;
  minFare: number;
}

export const VEHICLE_PROFILES: VehicleProfile[] = [
  { id: 'bike-petrol', name: 'Bike Petrol', description: 'Petrol bike taxi · 1 seat', fuelType: 'petrol', efficiency: 45, baseFare: 20, serviceCostPerKm: 3.5, perMinute: 0.4, minFare: 30 },
  { id: 'bike-ev', name: 'Bike EV', description: 'Electric bike taxi · 1 seat', fuelType: 'ev', efficiency: 35, baseFare: 20, serviceCostPerKm: 3, perMinute: 0.4, minFare: 30 },
  { id: 'auto-petrol', name: 'Auto Petrol', description: 'Petrol auto rickshaw · 3 seats', fuelType: 'petrol', efficiency: 25, baseFare: 30, serviceCostPerKm: 5.5, perMinute: 0.5, minFare: 40 },
  { id: 'auto-diesel', name: 'Auto Diesel', description: 'Diesel auto rickshaw · 3 seats', fuelType: 'diesel', efficiency: 28, baseFare: 30, serviceCostPerKm: 5.5, perMinute: 0.5, minFare: 40 },
  { id: 'auto-ev', name: 'Auto EV', description: 'Electric auto rickshaw · 3 seats', fuelType: 'ev', efficiency: 12, baseFare: 30, serviceCostPerKm: 5, perMinute: 0.5, minFare: 40 },
  { id: 'cab-petrol', name: 'Cab Petrol', description: 'Petrol hatchback · 4 seats', fuelType: 'petrol', efficiency: 15, baseFare: 40, serviceCostPerKm: 8, perMinute: 1, minFare: 80 },
  { id: 'cab-diesel', name: 'Cab Diesel', description: 'Diesel sedan · 4 seats', fuelType: 'diesel', efficiency: 18, baseFare: 40, serviceCostPerKm: 8, perMinute: 1, minFare: 80 },
  { id: 'cab-ev', name: 'Cab EV', description: 'Electric car · 4 seats · zero emissions', fuelType: 'ev', efficiency: 6.5, baseFare: 40, serviceCostPerKm: 7, perMinute: 1, minFare: 80 }
];

export interface FareBreakdown {
  baseFare: number;
  energyCost: number;
  serviceCost: number;
  timeCost: number;
  minimumFareApplied: boolean;
}

export interface PricedOption {
  id: string;
  name: string;
  description: string;
  fuelType: FuelType;
  fare: number;
  currency: 'INR';
  energyCostPerKm: number;
  energyRateLabel: string;
  breakdown: FareBreakdown;
}

function energyPrice(fuelType: FuelType, rates: FuelRates): { price: number; label: string } {
  if (fuelType === 'petrol') return { price: rates.petrolPerLitre, label: `Petrol ₹${rates.petrolPerLitre}/L` };
  if (fuelType === 'diesel') return { price: rates.dieselPerLitre, label: `Diesel ₹${rates.dieselPerLitre}/L` };
  return { price: rates.evPerKwh, label: `EV charging ₹${rates.evPerKwh}/kWh` };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeFareOptions(
  distanceKm: number,
  durationMinutes: number,
  rates: FuelRates,
  profiles: VehicleProfile[] = VEHICLE_PROFILES
): PricedOption[] {
  return profiles.map((v) => {
    const { price, label } = energyPrice(v.fuelType, rates);
    const energyCostPerKm = price / v.efficiency;
    const energyCost = energyCostPerKm * distanceKm;
    const serviceCost = v.serviceCostPerKm * distanceKm;
    const timeCost = v.perMinute * durationMinutes;
    const raw = v.baseFare + energyCost + serviceCost + timeCost;
    const fare = Math.round(Math.max(v.minFare, raw));
    return {
      id: v.id,
      name: v.name,
      description: v.description,
      fuelType: v.fuelType,
      fare,
      currency: 'INR' as const,
      energyCostPerKm: round2(energyCostPerKm),
      energyRateLabel: label,
      breakdown: {
        baseFare: v.baseFare,
        energyCost: round2(energyCost),
        serviceCost: round2(serviceCost),
        timeCost: round2(timeCost),
        minimumFareApplied: raw < v.minFare
      }
    };
  });
}
