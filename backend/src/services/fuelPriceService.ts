import { env } from '../config/env';
import { logger } from '../config/logger';
import { FuelRates } from './pricingService';
import { getAiFuelRates } from './aiFuelPriceService';

interface FeedEntry {
  city: string;
  state?: string;
  price: number;
}

/** Where the user actually is (from reverse geocoding), used to pick local prices. */
export interface FuelRegion {
  localities: string[];
  state?: string;
}

interface FeedShape {
  last_updated_ist?: string;
  petrol?: FeedEntry[];
  diesel?: FeedEntry[];
}

/** "Bhubaneswar" and "Bhubaneshwar" both -> "bhubaneswar"; ignores case, spaces and punctuation. */
export function normalizeCity(name: string): string {
  return name.toLowerCase().replace(/[^a-z]/g, '').replace(/sh/g, 's');
}

export function findCityPrice(list: FeedEntry[] | undefined, city: string, state?: string): number | null {
  if (!Array.isArray(list)) return null;
  const want = normalizeCity(city);
  const wantState = state ? normalizeCity(state) : null;
  const sameCity = list.filter((e) => typeof e?.city === 'string' && normalizeCity(e.city) === want);
  // "Aurangabad" exists in two states: when we know the state, require it to match
  const hit =
    wantState && sameCity.some((e) => e.state)
      ? sameCity.find((e) => e.state && normalizeCity(e.state) === wantState)
      : sameCity[0];
  const price = hit?.price;
  // sanity range so a bad feed row can never produce absurd fares
  return typeof price === 'number' && price >= 50 && price <= 300 ? price : null;
}

function envFallback(): FuelRates {
  return {
    city: env.FUEL_PRICE_CITY,
    asOf: env.FUEL_PRICES_AS_OF,
    petrolPerLitre: env.PETROL_PRICE_PER_LITRE,
    dieselPerLitre: env.DIESEL_PRICE_PER_LITRE,
    evPerKwh: env.EV_CHARGING_PRICE_PER_KWH,
    source: 'fallback'
  };
}

function formatIst(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST';
}

const cache = new Map<string, { rates: FuelRates; at: number }>();
let feedCache: { data: FeedShape; at: number } | null = null;

export function clearFuelPriceCache(): void {
  cache.clear();
  feedCache = null;
}

async function loadFeed(): Promise<FeedShape | null> {
  if (feedCache && Date.now() - feedCache.at < env.FUEL_PRICE_CACHE_MINUTES * 60_000) return feedCache.data;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);
  try {
    const res = await fetch(env.FUEL_PRICE_SOURCE_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Fuel price feed returned HTTP ${res.status}`);
    const data = (await res.json()) as FeedShape;
    feedCache = { data, at: Date.now() };
    return data;
  } catch (err) {
    logger.warn({ err }, 'Live fuel price fetch failed');
    // a slightly stale feed is still far better than made-up numbers
    return feedCache?.data ?? null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/** First locality (city, town, district...) for which the feed has BOTH a petrol and a diesel price. */
function matchRegion(feed: FeedShape, region: FuelRegion | undefined) {
  const names = [...(region?.localities ?? []), env.FUEL_PRICE_CITY];
  for (const name of names) {
    const isDefault = name === env.FUEL_PRICE_CITY && !(region?.localities ?? []).includes(name);
    const state = isDefault ? undefined : region?.state;
    const petrol = findCityPrice(feed.petrol, name, state);
    const diesel = findCityPrice(feed.diesel, name, state);
    if (petrol !== null && diesel !== null) return { city: name, petrol, diesel, local: !isDefault };
  }
  return null;
}

/**
 * Current petrol/diesel prices from the live feed, cached for a while. When a region (from the
 * pickup point) is given, the price of THAT city is used; otherwise FUEL_PRICE_CITY.
 * If the feed is unreachable or the city is not in it, falls back to the .env values and says so
 * (source: 'fallback') so the app never pretends fallback numbers are live.
 * EV charging has no single official daily price, so it comes from the AI lookup (if enabled)
 * or EV_CHARGING_PRICE_PER_KWH, and is labelled as such.
 */
export async function getCurrentFuelRates(region?: FuelRegion): Promise<FuelRates> {
  const fallback = envFallback();
  if (!env.FUEL_PRICE_LIVE_ENABLED && !env.FUEL_AI_ENABLED) return fallback;

  const cacheKey = normalizeCity([...(region?.localities ?? []), region?.state ?? '', env.FUEL_PRICE_CITY].join('|'));
  const hitCache = cache.get(cacheKey);
  if (hitCache && Date.now() - hitCache.at < env.FUEL_PRICE_CACHE_MINUTES * 60_000) return hitCache.rates;

  const feed = env.FUEL_PRICE_LIVE_ENABLED ? await loadFeed() : null;
  const match = feed ? matchRegion(feed, region) : null;
  if (feed && !match) logger.warn({ region }, 'No matching city in live fuel feed');
  const feedUpdated = feed?.last_updated_ist;

  const feedOk = match !== null;
  // AI lookup fills EV always, and petrol/diesel only when the feed could not
  const ai = await getAiFuelRates();

  const petrol = feedOk ? match.petrol : ai?.petrolPerLitre ?? null;
  const diesel = feedOk ? match.diesel : ai?.dieselPerLitre ?? null;
  const pdLive = petrol !== null && diesel !== null;

  const rates: FuelRates = {
    city: feedOk ? match.city : env.FUEL_PRICE_CITY,
    asOf: feedOk
      ? feedUpdated
        ? formatIst(feedUpdated)
        : 'today'
      : pdLive && ai
        ? formatIst(ai.fetchedAt)
        : fallback.asOf,
    petrolPerLitre: pdLive ? (petrol as number) : fallback.petrolPerLitre,
    dieselPerLitre: pdLive ? (diesel as number) : fallback.dieselPerLitre,
    evPerKwh: ai?.evPerKwh ?? env.EV_CHARGING_PRICE_PER_KWH,
    source: feedOk ? 'live' : pdLive ? 'ai' : 'fallback',
    evSource: ai?.evPerKwh != null ? 'ai' : 'fallback',
    aiSources: ai?.sources.length ? ai.sources : undefined,
    updatedAt: feedOk ? feedUpdated : ai?.fetchedAt,
    pickupArea: region?.localities[0],
    // true when the pickup's own city was not in the feed and the default city's price was used instead
    usedDefaultCity: Boolean(region?.localities.length) && feedOk && !match.local
  };
  cache.set(cacheKey, { rates, at: Date.now() });
  return rates;
}
