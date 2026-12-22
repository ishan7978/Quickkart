import { getSecureItem, STORAGE_KEYS } from './storage';

const DEFAULT_TIMEOUT_MS = 10000;

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  // Empty in unconfigured environments; production builds should ALWAYS set an HTTPS backend URL.
  return '';
}

export function isApiHttpsConfigured(): boolean {
  const url = getApiBaseUrl();
  return url.startsWith('https://');
}

export function isApiConfigured(): boolean {
  return Boolean(getApiBaseUrl());
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number; skipAuth?: boolean } = {}
): Promise<T> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, skipAuth = false, ...requestOptions } = options;
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    throw new ApiError(
      'Backend API URL is not configured. Set VITE_API_BASE_URL to your deployed HTTPS backend.',
      0,
      'API_NOT_CONFIGURED'
    );
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = new Headers(requestOptions.headers);
    if (!headers.has('Content-Type') && requestOptions.body) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept', 'application/json');

    if (!skipAuth) {
      const token = await getSecureItem(STORAGE_KEYS.TOKEN_KEY);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    const response = await fetch(`${baseUrl}${path}`, {
      ...requestOptions,
      headers,
      signal: controller.signal
    });

    const contentType = response.headers.get('content-type') ?? '';
    const payload = contentType.includes('application/json')
      ? await response.json()
      : null;

    if (!response.ok) {
      const message =
        payload?.error?.message ??
        `Request failed with HTTP ${response.status}`;
      const code = payload?.error?.code ?? 'HTTP_ERROR';
      throw new ApiError(message, response.status, code, payload?.error?.details);
    }

    if (payload && typeof payload === 'object' && 'data' in payload) {
      return payload.data as T;
    }

    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(
        'The request timed out. Please check your internet connection and try again.',
        408,
        'REQUEST_TIMEOUT'
      );
    }
    throw new ApiError(
      'Network error: Could not reach the QuickKart HTTPS backend.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    window.clearTimeout(timeoutId);
  }
}
