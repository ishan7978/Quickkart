import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

describe('phone number normalisation', () => {
  afterEach(() => vi.resetModules());
  it('accepts common Indian formats and E.164, rejects junk', async () => {
    const { normalizePhone } = await import('../src/services/phoneAuthService');
    expect(normalizePhone('98765 43210')).toBe('+919876543210');
    expect(normalizePhone('09876543210')).toBe('+919876543210');
    expect(normalizePhone('+91-98765-43210')).toBe('+919876543210');
    expect(normalizePhone('919876543210')).toBe('+919876543210');
    expect(normalizePhone('+14155552671')).toBe('+14155552671');
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('5876543210')).toBeNull(); // Indian mobiles start with 6-9
  });
});

describe('phone OTP flow (in-memory fakes for the DB models)', () => {
  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('../src/models/PhoneOtp');
    vi.doUnmock('../src/models/PasswordResetToken');
    vi.doUnmock('../src/models/ComparisonHistory');
    vi.doUnmock('../src/models/SavedLocation');
    vi.doUnmock('../src/models/User');
    vi.doUnmock('../src/config/database');
    vi.unstubAllEnvs();
  });

  async function setup(provider = 'demo') {
    vi.stubEnv('SMS_PROVIDER', provider);
    vi.doMock('../src/models/PasswordResetToken', () => ({ PasswordResetToken: {} }));
    vi.doMock('../src/models/ComparisonHistory', () => ({ ComparisonHistory: {} }));
    vi.doMock('../src/models/SavedLocation', () => ({ SavedLocation: {} }));
    vi.stubEnv('OTP_RESEND_SECONDS', '10');
    const otps = new Map<string, any>();
    const users = new Map<string, any>();
    vi.doMock('../src/config/database', () => ({
      getDatabaseStatus: () => ({ configured: true, connected: true, readyState: 1 }),
      connectDatabase: async () => true,
      disconnectDatabase: async () => undefined
    }));
    vi.doMock('../src/models/PhoneOtp', () => ({
      PhoneOtp: {
        findOne: async ({ phone }: any) => {
          const r = otps.get(phone);
          return r && { ...r, save: async () => otps.set(phone, { ...r, attempts: r.attempts }), deleteOne: async () => otps.delete(phone), set attempts(v: number) { r.attempts = v; }, get attempts() { return r.attempts; } };
        },
        findOneAndDelete: async ({ phone }: any) => otps.delete(phone),
        create: async (d: any) => { otps.set(d.phone, { ...d, attempts: 0, createdAt: new Date() }); }
      }
    }));
    vi.doMock('../src/models/User', () => ({
      User: {
        exists: async ({ phone }: any) => (users.has(phone) ? { _id: 1 } : null),
        findOne: async ({ phone }: any) => users.get(phone) ?? null,
        create: async (d: any) => {
          const u = { _id: { toString: () => 'u1' }, createdAt: new Date(), preferredCurrency: 'INR', themePreference: 'system', ...d };
          users.set(d.phone, u);
          return u;
        }
      }
    }));
    const { createApp } = await import('../src/app');
    return request(createApp());
  }

  it('signs a new user up with phone + OTP + name, then logs the same number in', async () => {
    const api = await setup();
    const r1 = await api.post('/api/v1/auth/phone/request-otp').send({ phone: '98765 43210' });
    expect(r1.status).toBe(200);
    expect(r1.body.data.phone).toBe('+919876543210');
    expect(r1.body.data.isNewUser).toBe(true);
    const code = r1.body.data.demoCode;
    expect(code).toMatch(/^\d{6}$/);

    // wrong code is rejected
    const wrong = await api.post('/api/v1/auth/phone/verify').send({ phone: '9876543210', code: code === '000000' ? '111111' : '000000', name: 'Ishan' });
    expect(wrong.status).toBe(401);

    // new user must give a name; the code stays valid
    const noName = await api.post('/api/v1/auth/phone/verify').send({ phone: '9876543210', code });
    expect(noName.body.error.code).toBe('NAME_REQUIRED');

    const ok = await api.post('/api/v1/auth/phone/verify').send({ phone: '9876543210', code, name: 'Ishan' });
    expect(ok.status).toBe(201);
    expect(ok.body.data.token).toBeTruthy();
    expect(ok.body.data.user.phone).toBe('+919876543210');
    expect(ok.body.data.user.email).toBeNull();

    // the code cannot be reused
    const reuse = await api.post('/api/v1/auth/phone/verify').send({ phone: '9876543210', code });
    expect(reuse.status).toBe(401);
  });

  it('refuses to send a second code inside the cooldown', async () => {
    const api = await setup();
    await api.post('/api/v1/auth/phone/request-otp').send({ phone: '9876543210' });
    const again = await api.post('/api/v1/auth/phone/request-otp').send({ phone: '9876543210' });
    expect(again.status).toBe(429);
    expect(again.body.error.code).toBe('OTP_COOLDOWN');
  });

  it('is unavailable (503) when no SMS provider is configured', async () => {
    const api = await setup('disabled');
    const res = await api.post('/api/v1/auth/phone/request-otp').send({ phone: '9876543210' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SMS_NOT_CONFIGURED');
  });

  it('rejects a malformed phone number', async () => {
    const api = await setup();
    const res = await api.post('/api/v1/auth/phone/request-otp').send({ phone: '12345678' });
    expect(res.status).toBe(400);
  });
});
