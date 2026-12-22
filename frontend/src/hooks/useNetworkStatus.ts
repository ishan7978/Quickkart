import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Network } from '@capacitor/network';

export function useNetworkStatus() {
  const [connected, setConnected] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [connectionType, setConnectionType] = useState<string>('unknown');

  useEffect(() => {
    let active = true;
    let cleanupListener: (() => void) | undefined;

    if (Capacitor.isNativePlatform()) {
      Network.getStatus()
        .then((status) => {
          if (active) {
            setConnected(status.connected);
            setConnectionType(status.connectionType);
          }
        })
        .catch(() => undefined);

      Network.addListener('networkStatusChange', (status) => {
        if (active) {
          setConnected(status.connected);
          setConnectionType(status.connectionType);
        }
      })
        .then((handle) => {
          const removeListener = () => {
            handle.remove().catch(() => undefined);
          };
          if (active) {
            cleanupListener = removeListener;
          } else {
            removeListener();
          }
        })
        .catch(() => undefined);
    } else {
      const onOnline = () => setConnected(true);
      const onOffline = () => setConnected(false);
      window.addEventListener('online', onOnline);
      window.addEventListener('offline', onOffline);
      cleanupListener = () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      };
    }

    return () => {
      active = false;
      cleanupListener?.();
    };
  }, []);

  return { connected, connectionType };
}
