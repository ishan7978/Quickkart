/**
 * ILLUSTRATIVE rate cards used ONLY for the "rate-card estimate" mode.
 *
 * These are NOT official Ola or Uber prices. They are approximate, editable
 * placeholders (INR). Replace them with rates you have verified for your city.
 * Real fares also include surge, tolls, taxes and demand, which are not modelled.
 *
 * fare = baseFare + perKm * km + perMin * minutes   (never below minFare)
 */
export interface RateCardCategory {
  categoryId: string;
  categoryName: string;
  vehicleDescription: string;
  baseFare: number;
  perKm: number;
  perMin: number;
  minFare: number;
}

export const RATE_CARDS: Record<'ola' | 'uber', RateCardCategory[]> = {
  ola: [
    { categoryId: 'auto', categoryName: 'Ola Auto', vehicleDescription: 'Auto rickshaw', baseFare: 30, perKm: 14, perMin: 0.5, minFare: 40 },
    { categoryId: 'mini', categoryName: 'Ola Mini', vehicleDescription: 'Hatchback', baseFare: 50, perKm: 11, perMin: 1.2, minFare: 70 },
    { categoryId: 'prime', categoryName: 'Ola Prime Sedan', vehicleDescription: 'Sedan', baseFare: 70, perKm: 14, perMin: 1.5, minFare: 100 }
  ],
  uber: [
    { categoryId: 'auto', categoryName: 'Uber Auto', vehicleDescription: 'Auto rickshaw', baseFare: 30, perKm: 15, perMin: 0.5, minFare: 40 },
    { categoryId: 'go', categoryName: 'Uber Go', vehicleDescription: 'Hatchback', baseFare: 45, perKm: 12, perMin: 1.3, minFare: 70 },
    { categoryId: 'premier', categoryName: 'Uber Premier', vehicleDescription: 'Sedan', baseFare: 65, perKm: 15, perMin: 1.5, minFare: 100 }
  ]
};

/** Half-width of the displayed range, e.g. 0.1 = fare +/- 10% */
export const ESTIMATE_RANGE_PERCENT = 0.1;
