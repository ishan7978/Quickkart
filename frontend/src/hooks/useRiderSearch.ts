import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * WORKSHOP DEMO: simulated rider matching. No real drivers exist - this only animates
 * a realistic "finding your ride" flow (scan, widen search, confirm).
 */
export type SearchPhase = 'idle' | 'searching' | 'found' | 'arrived' | 'trip' | 'done';

type LatLng = [number, number];

/** Point at fraction f (0..1) along a polyline of [lat, lng] points. */
function alongPath(points: LatLng[], f: number): LatLng {
  if (points.length === 1) return points[0];
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    seg.push(d);
    total += d;
  }
  let t = f * total;
  for (let i = 0; i < seg.length; i++) {
    if (t <= seg[i] || i === seg.length - 1) {
      const u = seg[i] ? Math.min(1, t / seg[i]) : 1;
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * u, points[i][1] + (points[i + 1][1] - points[i][1]) * u];
    }
    t -= seg[i];
  }
  return points[points.length - 1];
}

export interface MapRider {
  id: string;
  lat: number;
  lng: number;
}

export interface RiderProfile {
  name: string;
  rating: number;
  trips: number;
  vehicle: string;
  plate: string;
  otp: string;
}

const NAMES = ['Rakesh Sahoo', 'Amit Behera', 'Sanjay Nayak', 'Priya Mohanty', 'Biswajit Das', 'Deepak Patra', 'Subhash Panda', 'Manoj Swain'];
const VEHICLES: Record<string, string[]> = {
  'bike-petrol': ['Hero Splendor+', 'Honda Shine', 'Bajaj Pulsar 125'],
  'bike-ev': ['Ola S1 Pro', 'Ather 450X', 'TVS iQube'],
  'auto-petrol': ['Bajaj RE Petrol', 'Piaggio Ape Petrol'],
  'auto-diesel': ['Piaggio Ape Diesel', 'Mahindra Alfa Diesel'],
  'auto-ev': ['Mahindra Treo', 'Bajaj RE E-TEC', 'Piaggio Ape E-City'],
  'cab-petrol': ['Maruti Swift', 'Hyundai i10 Nios', 'Tata Tiago'],
  'cab-diesel': ['Maruti Dzire Diesel', 'Hyundai Aura Diesel', 'Tata Tigor Diesel'],
  'cab-ev': ['Tata Tigor EV', 'Tata Nexon EV', 'MG Comet EV']
};

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const M_PER_DEG_LAT = 111_320;

function offset(lat: number, lng: number, meters: number, angle: number) {
  const dLat = (meters * Math.cos(angle)) / M_PER_DEG_LAT;
  const dLng = (meters * Math.sin(angle)) / (M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
}

function makeProfile(vehicleId: string): RiderProfile {
  const list = VEHICLES[vehicleId] ?? VEHICLES['cab-petrol'];
  const letters = String.fromCharCode(65 + Math.floor(Math.random() * 26)) + String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return {
    name: pick(NAMES),
    rating: Math.round((4.5 + Math.random() * 0.5) * 10) / 10,
    trips: 300 + Math.floor(Math.random() * 3000),
    vehicle: pick(list),
    plate: `OD 02 ${letters} ${1000 + Math.floor(Math.random() * 9000)}`,
    otp: String(1000 + Math.floor(Math.random() * 9000))
  };
}

const APPROACH_MS = 22_000;
const TRIP_MS = 30_000;

export function useRiderSearch(
  pickup: { latitude: number; longitude: number } | null,
  destination: { latitude: number; longitude: number } | null,
  routePath: LatLng[] | null,
  distanceKm: number,
  vehicle: { id: string; fuelType: string } | null
) {
  const [phase, setPhase] = useState<SearchPhase>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [riders, setRiders] = useState<MapRider[]>([]);
  const [radius, setRadius] = useState(400);
  const [rider, setRider] = useState<RiderProfile | null>(null);
  const [etaMinutes, setEtaMinutes] = useState(0);
  const [tripLeftKm, setTripLeftKm] = useState(0);

  const timers = useRef<number[]>([]);
  const clearAll = useCallback(() => {
    timers.current.forEach((t) => window.clearInterval(t));
    timers.current = [];
  }, []);

  useEffect(() => clearAll, [clearAll]);

  const cancel = useCallback(() => {
    clearAll();
    setPhase('idle');
    setElapsed(0);
    setRiders([]);
    setRider(null);
    setTripLeftKm(0);
  }, [clearAll]);

  const start = useCallback(() => {
    if (!pickup || !vehicle) return;
    clearAll();
    setPhase('searching');
    setElapsed(0);
    setRider(null);
    setTripLeftKm(0);
    setRadius(400);

    const { latitude, longitude } = pickup;
    // Some searches resolve quickly, some keep "finding" for a while before a rider accepts.
    const slow = Math.random() < 0.4;
    const foundAfterMs = slow ? 15_000 + Math.random() * 6_000 : 5_000 + Math.random() * 4_000;

    let dots = Array.from({ length: 5 }, (_, i) => {
      const p = offset(latitude, longitude, 150 + Math.random() * 500, Math.random() * Math.PI * 2);
      return { id: `r${i}`, ...p };
    });
    setRiders(dots);

    const began = Date.now();
    const tick = window.setInterval(() => {
      const ms = Date.now() - began;
      setElapsed(ms);
      setRadius(Math.min(1300, 400 + ms / 18));

      if (ms >= foundAfterMs) {
        window.clearInterval(tick);
        timers.current = timers.current.filter((t) => t !== tick);
        const profile = makeProfile(vehicle.id);
        setRider(profile);
        setPhase('found');
        const initialEta = 3 + Math.floor(Math.random() * 4);
        setEtaMinutes(initialEta);

        const angle = Math.random() * Math.PI * 2;
        const startDist = 1100 + Math.random() * 400;
        const approachBegan = Date.now();
        setRiders([{ id: 'assigned', ...offset(latitude, longitude, startDist, angle) }]);
        const move = window.setInterval(() => {
          const f = Math.min(1, (Date.now() - approachBegan) / APPROACH_MS);
          const remaining = startDist * (1 - f);
          setRiders([{ id: 'assigned', ...offset(latitude, longitude, remaining, angle) }]);
          setEtaMinutes(f >= 1 ? 0 : Math.max(1, Math.ceil(initialEta * (1 - f))));
          if (f >= 1) {
            window.clearInterval(move);
            setPhase('arrived');
          }
        }, 500);
        timers.current.push(move);
        return;
      }

      // drift the nearby rider dots so the map feels alive
      dots = dots.map((d) => {
        const step = offset(d.lat, d.lng, 25 + Math.random() * 35, Math.random() * Math.PI * 2);
        return { ...d, lat: step.lat, lng: step.lng };
      });
      setRiders(dots);
    }, 700);
    timers.current.push(tick);
  }, [pickup, vehicle, clearAll]);

  const startTrip = useCallback(() => {
    if (!pickup || !destination) return;
    clearAll();
    const path: LatLng[] =
      routePath && routePath.length > 1
        ? routePath
        : [
            [pickup.latitude, pickup.longitude],
            [destination.latitude, destination.longitude]
          ];
    setPhase('trip');
    setTripLeftKm(distanceKm);
    const began = Date.now();
    const move = window.setInterval(() => {
      const f = Math.min(1, (Date.now() - began) / TRIP_MS);
      const [lat, lng] = alongPath(path, f);
      setRiders([{ id: 'assigned', lat, lng }]);
      setTripLeftKm(Math.max(0, distanceKm * (1 - f)));
      if (f >= 1) {
        window.clearInterval(move);
        setPhase('done');
      }
    }, 500);
    timers.current.push(move);
  }, [pickup, destination, routePath, distanceKm, clearAll]);

  const message =
    elapsed < 4_000
      ? 'Scanning riders near you…'
      : elapsed < 9_000
        ? 'Contacting nearby riders…'
        : 'Still finding a rider — widening the search area…';

  return { phase, elapsed, riders, radius, rider, etaMinutes, tripLeftKm, message, start, startTrip, cancel };
}
