import { apiRequest } from './api';
import { ThemePreference, UserProfile } from '../types';

export interface AuthResponse {
  user: UserProfile;
  token: string;
}

export function registerAccount(payload: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true
  });
}

export function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true
  });
}

export function fetchCurrentUser(): Promise<{ user: UserProfile }> {
  return apiRequest<{ user: UserProfile }>('/auth/me');
}

export function updatePreferences(payload: {
  name?: string;
  preferredCurrency?: string;
  themePreference?: ThemePreference;
}): Promise<{ user: UserProfile }> {
  return apiRequest<{ user: UserProfile }>('/auth/preferences', {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export function requestPasswordReset(email: string): Promise<{
  accepted: boolean;
  emailDeliveryConfigured: boolean;
  message: string;
}> {
  return apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
    skipAuth: true
  });
}

export interface OtpRequestResult {
  phone: string;
  isNewUser: boolean;
  expiresInSeconds: number;
  resendInSeconds: number;
  /** only in server demo mode, where no SMS is actually sent */
  demoCode?: string;
}

export function requestPhoneOtp(phone: string): Promise<OtpRequestResult> {
  return apiRequest<OtpRequestResult>('/auth/phone/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone }),
    skipAuth: true
  });
}

export function verifyPhoneOtp(payload: {
  phone: string;
  code: string;
  name?: string;
}): Promise<AuthResponse & { isNewUser: boolean }> {
  return apiRequest<AuthResponse & { isNewUser: boolean }>('/auth/phone/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true
  });
}
