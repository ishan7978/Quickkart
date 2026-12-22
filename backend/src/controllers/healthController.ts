import { Request, Response } from 'express';
import { getDatabaseStatus } from '../config/database';
import { env } from '../config/env';
import { getProviderStatusSnapshot } from '../providers';
import { isGoogleMapsConfigured } from '../services/geocodingService';
import { isLlmConfigured } from '../services/assistantService';

export function getHealth(_req: Request, res: Response): void {
  const db = getDatabaseStatus();
  res.status(200).json({
    success: true,
    status: 'ok',
    service: env.APP_NAME,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    dependencies: {
      database: db.connected
        ? 'connected'
        : db.configured
          ? 'disconnected'
          : 'not_configured',
      googleMaps: isGoogleMapsConfigured() ? 'configured' : 'not_configured',
      llmAssistant: isLlmConfigured() ? 'configured' : 'not_configured'
    }
  });
}

export function getReadiness(_req: Request, res: Response): void {
  const db = getDatabaseStatus();
  const ready = db.connected || env.NODE_ENV !== 'production';

  res.status(ready ? 200 : 503).json({
    success: ready,
    ready,
    timestamp: new Date().toISOString(),
    database: db,
    providers: getProviderStatusSnapshot(),
    integrations: {
      googleMapsConfigured: isGoogleMapsConfigured(),
      llmConfigured: isLlmConfigured(),
      emailDeliveryConfigured: false
    }
  });
}

export function getIntegrationsStatus(_req: Request, res: Response): void {
  res.status(200).json({
    success: true,
    data: {
      providers: getProviderStatusSnapshot(),
      googleMaps: {
        configured: isGoogleMapsConfigured(),
        status: isGoogleMapsConfigured() ? 'configured' : 'unavailable',
        reason: isGoogleMapsConfigured()
          ? null
          : 'GOOGLE_MAPS_API_KEY is not configured on the backend.'
      },
      llmAssistant: {
        configured: isLlmConfigured(),
        provider: env.LLM_API_PROVIDER,
        status: isLlmConfigured() ? 'configured' : 'unavailable',
        reason: isLlmConfigured()
          ? null
          : 'LLM API credentials are not configured; deterministic verified summaries will be returned.'
      },
      emailDelivery: {
        configured: false,
        status: 'unavailable',
        reason: 'Password-reset email delivery is not implemented yet.'
      }
    }
  });
}
