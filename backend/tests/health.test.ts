import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

const app = createApp();

describe('Health & Integration status routes', () => {
  it('returns healthy status from /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
    expect(res.body.dependencies).toBeDefined();
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('does not claim password-reset email delivery is configured', async () => {
    const res = await request(app).get('/api/v1/health/integrations');
    expect(res.status).toBe(200);
    expect(res.body.data.emailDelivery.configured).toBe(false);
    expect(res.body.data.emailDelivery.status).toBe('unavailable');
  });

  it('reports Ola and Uber honestly as unavailable when unconfigured', async () => {
    const res = await request(app).get('/api/v1/health/integrations');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const providers = res.body.data.providers as Array<{
      id: string;
      status: string;
      configured: boolean;
      reason: string;
    }>;
    const ola = providers.find((p) => p.id === 'ola');
    const uber = providers.find((p) => p.id === 'uber');
    expect(ola?.configured).toBe(false);
    expect(ola?.status).toBe('unavailable');
    expect(ola?.reason).toContain('Integration unavailable');
    expect(uber?.configured).toBe(false);
    expect(uber?.status).toBe('unavailable');
    expect(uber?.reason).toContain('Integration unavailable');
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
