import React from 'react';

interface BrandLogoProps {
  size?: number;
  showText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 40, showText = false }) => (
  <div className="qk-row" style={{ gap: 10 }}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="QuickKart logo"
    >
      <rect width="64" height="64" rx="16" style={{ fill: 'var(--qk-primary)' }} />
      <path
        d="M17 39C17 28 24 20 34 20H47"
        style={{ stroke: 'var(--qk-on-primary)' }}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M39 13L47 20L39 27"
        style={{ stroke: 'var(--qk-on-primary)' }}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M47 29C47 39 40 46 30 46H17"
        style={{ stroke: 'var(--qk-on-primary)', opacity: 0.8 }}
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="46" r="4.5" style={{ fill: 'var(--qk-primary)' }} />
      <circle cx="24" cy="46" r="2" style={{ fill: 'var(--qk-on-primary)' }} />
      <circle cx="40" cy="20" r="4" style={{ fill: 'var(--qk-primary)' }} />
      <circle cx="40" cy="20" r="1.8" style={{ fill: 'var(--qk-on-primary)' }} />
    </svg>
    {showText && (
      <span
        style={{
          fontFamily: 'var(--qk-font-display)',
          fontWeight: 700,
          fontSize: size >= 44 ? '1.45rem' : '1.15rem',
          letterSpacing: '-0.03em'
        }}
      >
        QuickKart
      </span>
    )}
  </div>
);
