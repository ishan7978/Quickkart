import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { getOpenRouterKey } from './openRouterKeyService';

export interface AiFuelRates {
  petrolPerLitre: number | null;
  dieselPerLitre: number | null;
  evPerKwh: number | null;
  sources: string[];
  fetchedAt: string;
}

const cacheFile = () => path.join(process.cwd(), env.OPENROUTER_STORE_DIR, 'ai-fuel-cache.json');
let memory: { city: string; rates: AiFuelRates } | null = null;

export function resetAiFuelCache(): void {
  memory = null;
}

const inRange = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

/** Only accept sane numbers, and numbers that are not wildly off the .env reference values. */
export function validateAiRates(raw: Record<string, unknown>): Omit<AiFuelRates, 'sources' | 'fetchedAt'> {
  const near = (v: number, ref: number) => v >= ref * 0.65 && v <= ref * 1.35;
  const p = raw.petrol_per_litre;
  const d = raw.diesel_per_litre;
  const e = raw.ev_charging_per_kwh;
  return {
    petrolPerLitre: inRange(p, 50, 300) && near(p, env.PETROL_PRICE_PER_LITRE) ? Math.round(p * 100) / 100 : null,
    dieselPerLitre: inRange(d, 50, 300) && near(d, env.DIESEL_PRICE_PER_LITRE) ? Math.round(d * 100) / 100 : null,
    evPerKwh: inRange(e, 3, 40) ? Math.round(e * 100) / 100 : null
  };
}

async function callModel(apiKey: string, variant: 'tool' | 'plugin') {
  const city = env.FUEL_PRICE_CITY;
  const body: Record<string, unknown> = {
    model: env.OPENROUTER_MODEL,
    temperature: 0,
    messages: [
      {
        role: 'system',
        content:
          'You look up current Indian retail energy prices using web search. Answer ONLY with one JSON object, no prose. Never guess: use null for any value you could not find on a web page.'
      },
      {
        role: 'user',
        content: `Today's retail prices in ${city}, India. Return JSON exactly like {"petrol_per_litre": number|null, "diesel_per_litre": number|null, "ev_charging_per_kwh": number|null}. petrol/diesel in rupees per litre; ev_charging_per_kwh is the typical public EV charging price in rupees per kWh.`
      }
    ]
  };
  if (variant === 'tool') body.tools = [{ type: 'openrouter:web_search' }];
  else body.plugins = [{ id: 'web', max_results: 5 }];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45_000);
  try {
    return await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function lookup(): Promise<AiFuelRates | null> {
  let key = await getOpenRouterKey();
  if (!key) return null;

  let res = await callModel(key, 'tool');
  if (res.status === 401 || res.status === 403) {
    // key expired or was revoked: ask for a fresh one (a no-op without a management key)
    const fresh = await getOpenRouterKey(true);
    if (!fresh || fresh === key) return null;
    key = fresh;
    res = await callModel(key, 'tool');
  }
  if (res.status === 400) res = await callModel(key, 'plugin');
  if (!res.ok) {
    logger.warn({ status: res.status }, 'OpenRouter fuel price lookup failed');
    return null;
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string; annotations?: Array<{ url_citation?: { url?: string } }> } }>;
  };
  const msg = data.choices?.[0]?.message;
  const match = msg?.content?.match(/\{[\s\S]*\}/);
  if (!match) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match[0]) as Record<string, unknown>;
  } catch {
    return null;
  }

  const rates = validateAiRates(parsed);
  if (rates.petrolPerLitre === null && rates.dieselPerLitre === null && rates.evPerKwh === null) return null;
  const sources = [...new Set((msg?.annotations ?? []).map((a) => a.url_citation?.url).filter((u): u is string => Boolean(u)))].slice(0, 3);
  return { ...rates, sources, fetchedAt: new Date().toISOString() };
}

/** AI web lookup of petrol, diesel and EV prices, cached (default 24 h) so it costs almost nothing. */
export async function getAiFuelRates(): Promise<AiFuelRates | null> {
  if (!env.FUEL_AI_ENABLED) return null;
  const maxAgeMs = env.FUEL_AI_CACHE_HOURS * 60 * 60 * 1000;
  const fresh = (r: AiFuelRates) => Date.now() - Date.parse(r.fetchedAt) < maxAgeMs;

  if (memory && memory.city === env.FUEL_PRICE_CITY && fresh(memory.rates)) return memory.rates;
  try {
    const stored = JSON.parse(await fs.readFile(cacheFile(), 'utf8')) as { city: string; rates: AiFuelRates };
    if (stored.city === env.FUEL_PRICE_CITY && fresh(stored.rates)) {
      memory = stored;
      return stored.rates;
    }
  } catch {
    /* no cache */
  }

  try {
    const rates = await lookup();
    if (!rates) return null;
    memory = { city: env.FUEL_PRICE_CITY, rates };
    try {
      await fs.mkdir(path.dirname(cacheFile()), { recursive: true });
      await fs.writeFile(cacheFile(), JSON.stringify(memory), { mode: 0o600 });
    } catch {
      /* cache is optional */
    }
    return rates;
  } catch (err) {
    logger.warn({ err }, 'AI fuel price lookup errored');
    return null;
  }
}
