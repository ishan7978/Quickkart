import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

const app = createApp();

describe('Auth & API validation and security checks', () => {
  it('rejects weak registration payloads with 400 validation error', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123'
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('protects /auth/me with 401 when bearer token is missing', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('protects /rides/history with 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/rides/history');
    expect(res.status).toBe(401);
  });

  it('protects /locations/saved with 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/v1/locations/saved');
    expect(res.status).toBe(401);
  });

  it('validates coordinates in /rides/compare', async () => {
    const res = await request(app).post('/api/v1/rides/compare').send({
      pickup: { latitude: 120, longitude: 77.5 },
      destination: { latitude: 12.9, longitude: 77.6 }
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });


  it('returns a validation error for invalid location query parameters', async () => {
    const res = await request(app).get('/api/v1/locations/reverse?lat=120&lng=77.5');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts valid numeric reverse-geocoding query parameters without mutating req.query', async () => {
    const res = await request(app).get('/api/v1/locations/reverse?lat=12.97&lng=77.59');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.latitude).toBe(12.97);
    expect(res.body.data.longitude).toBe(77.59);
  });

  it('returns honest unavailable comparison when providers are not configured', async () => {
    const res = await request(app).post('/api/v1/rides/compare').send({
      pickup: { latitude: 12.9716, longitude: 77.5946, address: 'Pickup Point' },
      destination: { latitude: 12.9352, longitude: 77.6245, address: 'Drop Point' }
    });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('unavailable');
    expect(res.body.data.summary.totalVerifiedEstimates).toBe(0);
    expect(res.body.data.disclaimer).toContain('NOT confirmed booking prices');
  });
});
