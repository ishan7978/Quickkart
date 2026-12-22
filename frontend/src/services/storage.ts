import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const TOKEN_KEY = 'quickkart_auth_token';
const THEME_KEY = 'quickkart_theme_pref';
const PICKUP_KEY = 'quickkart_last_pickup';
const DEST_KEY = 'quickkart_last_destination';
const ONBOARDED_KEY = 'quickkart_location_onboarded';

export async function setSecureItem(key: string, value: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.set({ key, value });
    return;
  }
  window.localStorage.setItem(key, value);
}

export async function getSecureItem(key: string): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const { value } = await Preferences.get({ key });
    return value;
  }
  return window.localStorage.getItem(key);
}

export async function removeSecureItem(key: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await Preferences.remove({ key });
    return;
  }
  window.localStorage.removeItem(key);
}

export const STORAGE_KEYS = {
  TOKEN_KEY,
  THEME_KEY,
  PICKUP_KEY,
  DEST_KEY,
  ONBOARDED_KEY
};
