import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const ephemeralDevSecret = crypto.randomBytes(48).toString('hex');

const booleanFromString = z
  .string()
  .optional()
  .transform((value) => value?.toLowerCase() === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_NAME: z.string().default('QuickKart API'),
  API_PREFIX: z.string().default('/api/v1'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173,https://localhost,capacitor://localhost'),

  // MongoDB Atlas (or local Docker MongoDB for dev)
  MONGODB_URI: z.string().optional().default(''),
  MONGODB_DB_NAME: z.string().default('quickkart'),

  // JWT Auth (must be explicitly configured in production; never hardcode secrets)
  JWT_SECRET: z.string().optional().default(''),
  JWT_EXPIRES_IN: z.string().default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(14).default(12),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  // Outbound HTTP timeout
  EXTERNAL_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),

  // Google Maps Platform (server-side geocoding/places proxy)
  GOOGLE_MAPS_API_KEY: z.string().optional().default(''),

  // Ola Developer API (invite-only partner approval required)
  OLA_API_ENABLED: booleanFromString,
  OLA_API_BASE_URL: z.string().optional().default(''),
  OLA_APP_TOKEN: z.string().optional().default(''),
  OLA_ACCESS_TOKEN: z.string().optional().default(''),

  // Uber Developer API (explicit approval + Terms of Use § II B compliance required)
  UBER_API_ENABLED: booleanFromString,
  UBER_COMPARISON_POLICY_APPROVED: booleanFromString,
  UBER_API_BASE_URL: z.string().optional().default(''),
  UBER_SERVER_TOKEN: z.string().optional().default(''),
  UBER_ACCESS_TOKEN: z.string().optional().default(''),

  // Mobile-number login (OTP by SMS)
  // disabled = phone login off | demo = no SMS sent, code is returned to the app (workshops/dev ONLY) | twilio = real SMS
  SMS_PROVIDER: z.enum(['disabled', 'demo', 'twilio']).default('disabled'),
  // demo mode lets anyone log in as any number, so it is refused in production unless you opt in explicitly
  SMS_DEMO_ALLOW_IN_PRODUCTION: booleanFromString,
  TWILIO_ACCOUNT_SID: z.string().optional().default(''),
  TWILIO_AUTH_TOKEN: z.string().optional().default(''),
  TWILIO_FROM_NUMBER: z.string().optional().default(''),
  OTP_TTL_MINUTES: z.coerce.number().int().min(1).max(15).default(5),
  OTP_RESEND_SECONDS: z.coerce.number().int().min(10).max(300).default(30),

  // LLM API (backend only — never exposed to frontend)
  LLM_API_PROVIDER: z.enum(['openai-compatible', 'gemini', 'disabled']).default('disabled'),
  LLM_API_BASE_URL: z.string().optional().default(''),
  LLM_API_KEY: z.string().optional().default(''),
  LLM_MODEL: z.string().optional().default(''),

  // QuickKart fuel-based pricing inputs (edit in .env to match today's local rates)
  FUEL_PRICE_CITY: z.string().default('Bhubaneswar'),
  // Live petrol/diesel feed (OpenFuel, open JSON; daily updates). Set FUEL_PRICE_LIVE_ENABLED=false to use .env values only.
  FUEL_PRICE_LIVE_ENABLED: z.string().optional().transform((v) => (v ?? 'true').toLowerCase() !== 'false'),
  FUEL_PRICE_SOURCE_URL: z.string().default('https://raw.githubusercontent.com/SHN2004/OpenFuel/main/prices.json'),
  FUEL_PRICE_CACHE_MINUTES: z.coerce.number().int().min(1).max(1440).default(180),
  FUEL_PRICES_AS_OF: z.string().default('10 Dec 2026'),
  PETROL_PRICE_PER_LITRE: z.coerce.number().positive().default(108.97),
  DIESEL_PRICE_PER_LITRE: z.coerce.number().positive().default(100.68),
  EV_CHARGING_PRICE_PER_KWH: z.coerce.number().positive().default(18),

  // AI price lookup via OpenRouter (optional). Management key lets the backend create/rotate its own API keys.
  FUEL_AI_ENABLED: booleanFromString,
  FUEL_AI_CACHE_HOURS: z.coerce.number().int().min(1).max(168).default(24),
  OPENROUTER_MANAGEMENT_KEY: z.string().optional().default(''),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_MODEL: z.string().default('openai/gpt-4o-mini'),
  OPENROUTER_KEY_LIFETIME_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  OPENROUTER_KEY_SPEND_LIMIT_USD: z.coerce.number().positive().default(2),
  OPENROUTER_STORE_DIR: z.string().default('.data'),

  // When official provider APIs are not configured, show Google-Maps-based rate-card estimates instead
  ESTIMATE_FALLBACK_ENABLED: booleanFromString,

  // Public frontend URL reserved for a future password-reset email adapter
  FRONTEND_PUBLIC_URL: z.string().optional().default(''),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

export const env = {
  ...parsed.data,
  corsOriginsList: parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
};

export function validateProductionEnv(): void {
  if (env.NODE_ENV !== 'production') {
    return;
  }

  const missing: string[] = [];
  if (!env.MONGODB_URI) missing.push('MONGODB_URI');
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    missing.push('JWT_SECRET (minimum 32 characters)');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missing.join(', ')}`
    );
  }
}

export function getJwtSecret(): string {
  if (env.JWT_SECRET && env.JWT_SECRET.length >= 32) {
    return env.JWT_SECRET;
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
  }
  // Ephemeral runtime-only secret for non-production environments when .env is absent.
  return ephemeralDevSecret;
}

export type AppEnv = typeof env;
