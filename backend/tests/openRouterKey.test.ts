import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';

let dir: string;

function setup(extra: Record<string, string> = {}) {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qk-'));
  process.env.OPENROUTER_MANAGEMENT_KEY = 'mgmt-key';
  process.env.OPENROUTER_STORE_DIR = path.relative(process.cwd(), dir);
  Object.assign(process.env, extra);
}

describe('OpenRouter key auto-rotation', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.OPENROUTER_MANAGEMENT_KEY;
    delete process.env.OPENROUTER_STORE_DIR;
  });

  it('creates a key, reuses it, and replaces it on demand deleting the old one', async () => {
    setup();
    let n = 0;
    const calls: string[] = [];
    const existing: Array<{ hash: string; name: string }> = [{ hash: 'x', name: 'other' }];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: { method?: string }) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${String(url).replace('https://openrouter.ai/api/v1', '')}`);
      if (method === 'POST') { n += 1; existing.push({ hash: `h${n}`, name: `quickkart-auto-${n}` }); return { ok: true, json: async () => ({ key: `sk-key-${n}`, data: { hash: `h${n}` } }) }; }
      if (method === 'GET') return { ok: true, json: async () => ({ data: [...existing] }) };
      return { ok: true, json: async () => ({}) };
    }));
    const { getOpenRouterKey } = await import('../src/services/openRouterKeyService');
    expect(await getOpenRouterKey()).toBe('sk-key-1');
    expect(await getOpenRouterKey()).toBe('sk-key-1');
    expect(calls.filter((c) => c.startsWith('POST')).length).toBe(1);
    expect(await getOpenRouterKey(true)).toBe('sk-key-2');
    expect(calls).toContain('DELETE /keys/h1');
    expect(calls).not.toContain('DELETE /keys/h2');
    expect(calls).not.toContain('DELETE /keys/x');
  });

  it('replaces an expired stored key automatically', async () => {
    setup();
    fs.writeFileSync(path.join(dir, 'openrouter-key.json'), JSON.stringify({ key: 'sk-old', hash: 'old', expiresAt: new Date(Date.now() - 1000).toISOString() }));
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: { method?: string }) =>
      init?.method === 'POST' ? { ok: true, json: async () => ({ key: 'sk-new', data: { hash: 'new' } }) } : { ok: true, json: async () => ({ data: [] }) }));
    const { getOpenRouterKey } = await import('../src/services/openRouterKeyService');
    expect(await getOpenRouterKey()).toBe('sk-new');
  });
});
