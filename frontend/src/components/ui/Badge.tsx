import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  tone?: 'info' | 'success' | 'warning' | 'danger';
}

export const Badge: React.FC<BadgeProps> = ({ children, tone = 'info' }) => (
  <span className={`qk-badge qk-badge-${tone}`}>{children}</span>
);
