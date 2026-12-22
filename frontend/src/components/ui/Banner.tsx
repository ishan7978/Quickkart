import React from 'react';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

interface BannerProps {
  tone?: 'info' | 'warning' | 'danger';
  children: React.ReactNode;
}

export const Banner: React.FC<BannerProps> = ({ tone = 'info', children }) => {
  const Icon =
    tone === 'danger' ? AlertCircle : tone === 'warning' ? AlertTriangle : Info;
  return (
    <div className={`qk-banner qk-banner-${tone}`} role="status">
      <Icon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
};
