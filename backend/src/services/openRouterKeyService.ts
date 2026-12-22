import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';
import { logger } from '../config/logger';

const BASE = 'https://openrouter.ai/api/v1';
const NAME_PREFIX = 'quickkart-auto-';
const RENEW_MARGIN_MS = 3 * 24 * 60 * 60 * 1000; // replace the key 3 days before it expires

interface StoredKey {
  key: string;
  hash: string;
  expiresAt: string;
}

let current: StoredKey | null = null;
let loaded = false;
let inflight: Promise<string | null> | null = null;

const storeFile = () => path.join(process.cwd(), env.OPENROUTER_STORE_DIR, 'openrouter-key.json');

export function resetOpenRouterKeyState(): void {
  current = null;
  loaded = false;
  inflight = null;
}

async function loadStored(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const parsed = JSON.parse(await fs.readFile(storeFile(), 'utf8')) as StoredKey;
    if (parsed?.key && parsed?.hash && parsed?.expiresAt) current = parsed;
  } catch {
    /* no stored key yet */
  }
}

async function saveStored(k: StoredKey): Promise<void> {
  try {
    await fs.mkdir(path.dirname(storeFile()), { recursive: true });
    await fs.writeFile(storeFile(), JSON.stringify(k), { mode: 0o600 });
  } catch (err) {
    logger.warn({ err }, 'Could not persist the OpenRouter key; it will be regenerated after a restart');
  }
}

async function management<T>(method: string, route: string, body?: unknown): Promise<T> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.EXTERNAL_API_TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE}${route}`, {
      method,
      headers: { Authorization: `Bearer ${env.OPENROUTER_MANAGEMENT_KEY}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`OpenRouter key management returned HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timeoutId);
  }
}

/** Create a fresh key, then delete the old one(s) that this backend created earlier. */
async function rotate(): Promise<StoredKey> {
  const expiresAt = new Date(Date.now() + env.OPENROUTER_KEY_LIFETIME_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const created = await management<{ key?: string; data?: { hash?: string; key?: string } }>('POST', '/keys', {
    name: `${NAME_PREFIX}${Date.now()}`,
    limit: env.OPENROUTER_KEY_SPEND_LIMIT_USD,
    limit_reset: 'monthly',
    expires_at: expiresAt
  });
  const key = created.key ?? created.data?.key;
  const hash = created.data?.hash;
  if (!key || !hash) throw new Error('OpenRouter did not return a new key');

  const fresh: StoredKey = { key, hash, expiresAt };
  await saveStored(fresh);
  logger.info({ expiresAt }, 'Created a new OpenRouter API key');

  // best-effort cleanup of previous auto-created keys (including ones orphaned by a restart)
  try {
    const list = await management<{ data?: Array<{ hash?: string; name?: string }> }>('GET', '/keys');
    for (const k of list.data ?? []) {
      if (k.hash && k.hash !== hash && typeof k.name === 'string' && k.name.startsWith(NAME_PREFIX)) {
        await management('DELETE', `/keys/${k.hash}`).catch(() => undefined);
      }
    }
  } catch (err) {
    logger.warn({ err }, 'Could not clean up old OpenRouter keys');
  }
  return fresh;
}

/**
 * Returns a working OpenRouter API key, or null when none is configured.
 * - With OPENROUTER_MANAGEMENT_KEY: creates a key automatically, replaces it shortly before it
 *   expires, and creates a new one on demand (force = true, e.g. after a 401).
 * - Otherwise falls back to a plain OPENROUTER_API_KEY.
 */
export async function getOpenRouterKey(force = false): Promise<string | null> {
  if (!env.OPENROUTER_MANAGEMENT_KEY) return env.OPENROUTER_API_KEY || null;
  if (inflight) return inflight;

  inflight = (async () => {
    try {
      await loadStored();
      const expiring = !current || Date.parse(current.expiresAt) - Date.now() < RENEW_MARGIN_MS;
      if (force || expiring) current = await rotate();
      return current?.key ?? null;
    } catch (err) {
      logger.error({ err }, 'OpenRouter key rotation failed');
      const stillValid = current && Date.parse(current.expiresAt) > Date.now();
      return !force && stillValid ? (current as StoredKey).key : null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}
