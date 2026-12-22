import { useCallback, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { GeoLocationPoint } from '../types';
import { reverseGeocodePoint } from '../services/locationService';

export interface GeolocationState {
  loading: boolean;
  error: string | null;
  permissionDenied: boolean;
  inaccurateWarning: string | null;
}

const ACCURACY_WARNING_THRESHOLD_METERS = 150;

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({
    loading: false,
    error: null,
    permissionDenied: false,
    inaccurateWarning: null
  });

  const detectCurrentLocation = useCallback(async (): Promise<GeoLocationPoint | null> => {
    setState({
      loading: true,
      error: null,
      permissionDenied: false,
      inaccurateWarning: null
    });

    try {
      let latitude: number;
      let longitude: number;
      let accuracyMeters: number | undefined;

      if (Capacitor.isNativePlatform()) {
        // Foreground-only location permission requested explicitly on user action.
        const currentPermission = await Geolocation.checkPermissions();
        let granted =
          currentPermission.location === 'granted' ||
          currentPermission.coarseLocation === 'granted';

        if (!granted) {
          const requested = await Geolocation.requestPermissions({
            permissions: ['location']
          });
          granted =
            requested.location === 'granted' || requested.coarseLocation === 'granted';
        }

        if (!granted) {
          setState({
            loading: false,
            error:
              'Location permission was denied. You can enable foreground location access in Android Settings or search manually.',
            permissionDenied: true,
            inaccurateWarning: null
          });
          return null;
        }

        const position = await Geolocation.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 15000
        });

        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
        accuracyMeters = position.coords.accuracy;
      } else {
        if (!('geolocation' in navigator)) {
          setState({
            loading: false,
            error:
              'GPS geolocation is not supported on this device or browser. Please enter your location manually.',
            permissionDenied: false,
            inaccurateWarning: null
          });
          return null;
        }

        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 15000
          });
        });

        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
        accuracyMeters = position.coords.accuracy;
      }

      const inaccurateWarning =
        typeof accuracyMeters === 'number' &&
        accuracyMeters > ACCURACY_WARNING_THRESHOLD_METERS
          ? `GPS accuracy is currently ±${Math.round(accuracyMeters)}m. Verify your pickup pin or edit it manually.`
          : null;

      let resolvedAddress = 'Current location';
      let source: GeoLocationPoint['source'] = 'gps';

      try {
        const rev = await reverseGeocodePoint(latitude, longitude);
        if (rev.status === 'available' && rev.address) {
          resolvedAddress = rev.address;
          source = rev.source ?? 'google_maps';
        }
      } catch {
        // Keep raw coordinates when reverse geocoding backend or Google Maps key is unavailable.
      }

      setState({
        loading: false,
        error: null,
        permissionDenied: false,
        inaccurateWarning
      });

      return {
        label: 'Current Location',
        address: resolvedAddress,
        latitude,
        longitude,
        accuracyMeters,
        source
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const lower = msg.toLowerCase();
      let friendly = 'Unable to detect your GPS location. Please try again or enter it manually.';
      let permissionDenied = false;

      if (lower.includes('denied') || lower.includes('permission')) {
        friendly =
          'Location permission denied. Grant foreground location access or select a location manually.';
        permissionDenied = true;
      } else if (lower.includes('timeout')) {
        friendly =
          'Location request timed out. Move to an area with clearer GPS signal or enter your address manually.';
      } else if (lower.includes('disabled') || lower.includes('unavailable')) {
        friendly =
          'GPS/Location services appear to be disabled. Turn on location services or search manually.';
      }

      setState({
        loading: false,
        error: friendly,
        permissionDenied,
        inaccurateWarning: null
      });
      return null;
    }
  }, []);

  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null, inaccurateWarning: null }));
  }, []);

  return {
    ...state,
    detectCurrentLocation,
    clearError
  };
}
