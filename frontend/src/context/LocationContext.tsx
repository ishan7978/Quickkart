import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { GeoLocationPoint, RideComparisonResponse } from '../types';
import {
  getSecureItem,
  removeSecureItem,
  setSecureItem,
  STORAGE_KEYS
} from '../services/storage';

interface LocationContextValue {
  pickup: GeoLocationPoint | null;
  destination: GeoLocationPoint | null;
  hasOnboardedLocation: boolean;
  loading: boolean;
  lastComparison: RideComparisonResponse | null;
  setPickup: (point: GeoLocationPoint | null) => void;
  setDestination: (point: GeoLocationPoint | null) => void;
  swapLocations: () => void;
  markLocationOnboarded: () => void;
  setLastComparison: (comparison: RideComparisonResponse | null) => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const [pickup, setPickupState] = useState<GeoLocationPoint | null>(null);
  const [destination, setDestinationState] = useState<GeoLocationPoint | null>(null);
  const [hasOnboardedLocation, setHasOnboardedLocation] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lastComparison, setLastComparison] = useState<RideComparisonResponse | null>(null);

  useEffect(() => {
    Promise.all([
      getSecureItem(STORAGE_KEYS.PICKUP_KEY),
      getSecureItem(STORAGE_KEYS.DEST_KEY),
      getSecureItem(STORAGE_KEYS.ONBOARDED_KEY)
    ])
      .then(([savedPickup, savedDest, onboarded]) => {
        if (savedPickup) {
          setPickupState(JSON.parse(savedPickup) as GeoLocationPoint);
        }
        if (savedDest) {
          setDestinationState(JSON.parse(savedDest) as GeoLocationPoint);
        }
        if (onboarded === 'true') {
          setHasOnboardedLocation(true);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  const setPickup = useCallback((point: GeoLocationPoint | null) => {
    setPickupState(point);
    if (point) {
      setSecureItem(STORAGE_KEYS.PICKUP_KEY, JSON.stringify(point)).catch(() => undefined);
    } else {
      removeSecureItem(STORAGE_KEYS.PICKUP_KEY).catch(() => undefined);
    }
  }, []);

  const setDestination = useCallback((point: GeoLocationPoint | null) => {
    setDestinationState(point);
    if (point) {
      setSecureItem(STORAGE_KEYS.DEST_KEY, JSON.stringify(point)).catch(() => undefined);
    } else {
      removeSecureItem(STORAGE_KEYS.DEST_KEY).catch(() => undefined);
    }
  }, []);

  const swapLocations = useCallback(() => {
    setPickupState(destination);
    setDestinationState(pickup);

    if (destination) {
      setSecureItem(STORAGE_KEYS.PICKUP_KEY, JSON.stringify(destination)).catch(() => undefined);
    } else {
      removeSecureItem(STORAGE_KEYS.PICKUP_KEY).catch(() => undefined);
    }

    if (pickup) {
      setSecureItem(STORAGE_KEYS.DEST_KEY, JSON.stringify(pickup)).catch(() => undefined);
    } else {
      removeSecureItem(STORAGE_KEYS.DEST_KEY).catch(() => undefined);
    }
  }, [pickup, destination]);

  const markLocationOnboarded = useCallback(() => {
    setHasOnboardedLocation(true);
    setSecureItem(STORAGE_KEYS.ONBOARDED_KEY, 'true').catch(() => undefined);
  }, []);

  return (
    <LocationContext.Provider
      value={{
        pickup,
        destination,
        hasOnboardedLocation,
        loading,
        lastComparison,
        setPickup,
        setDestination,
        swapLocations,
        markLocationOnboarded,
        setLastComparison
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used within LocationProvider');
  return ctx;
}
