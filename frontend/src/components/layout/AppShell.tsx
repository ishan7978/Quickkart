import React from 'react';
import { WifiOff } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { BrandLogo } from '../BrandLogo';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { Banner } from '../ui/Banner';

interface AppShellProps {
  title?: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  title,
  subtitle,
  rightSlot,
  children
}) => {
  const { connected } = useNetworkStatus();

  return (
    <div className="qk-app-shell">
      <header className="qk-header">
        <div>
          {title ? (
            <>
              <h1 className="qk-title-lg">{title}</h1>
              {subtitle && <p className="qk-caption">{subtitle}</p>}
            </>
          ) : (
            <BrandLogo size={34} showText />
          )}
        </div>
        {rightSlot}
      </header>

      {!connected && (
        <div style={{ marginBottom: 14 }}>
          <Banner tone="warning">
            <span className="qk-row" style={{ gap: 6 }}>
              <WifiOff size={15} />
              <strong>Offline:</strong> Reconnect to mobile data or Wi-Fi to reach the
              QuickKart HTTPS backend.
            </span>
          </Banner>
        </div>
      )}

      <main className="qk-stack">{children}</main>

      <BottomNav />
    </div>
  );
};
