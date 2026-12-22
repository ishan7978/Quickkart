/**
 * Remembers the trip the user last viewed on the Ride tab so the Assistant can answer
 * questions about THEIR real estimated fares. Kept in memory and sessionStorage only.
 */
export interface TripContext {
  pickup: string;
  destination: string;
  distanceKm: number;
  durationMinutes: number;
  options: Array<{ name: string; fuelType: string; fare: number }>;
  note?: string;
  routeSource?: string;
}

const KEY = 'qk.latestTrip';
let latest: TripContext | null = null;

export function setLatestTrip(trip: TripContext | null): void {
  latest = trip;
  try {
    if (trip) sessionStorage.setItem(KEY, JSON.stringify(trip));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: memory copy is enough */
  }
}

export function getLatestTrip(): TripContext | null {
  if (latest) return latest;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) latest = JSON.parse(raw) as TripContext;
  } catch {
    latest = null;
  }
  return latest;
}
