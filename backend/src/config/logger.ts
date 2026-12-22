import pino from 'pino';
import { env } from './env';

export const logger = pino({
  name: 'quickkart-backend',
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers["x-app-token"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.jwtSecret',
      '*.apiKey',
      '*.accessToken',
      '*.serverToken'
    ],
    censor: '[REDACTED]'
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  base: {
    service: 'quickkart-backend',
    env: env.NODE_ENV
  }
});
