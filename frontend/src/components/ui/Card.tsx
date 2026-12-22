import React from 'react';

interface CardProps {
  children: React.ReactNode;
  variant?: 'default' | 'elevated' | 'hero';
  className?: string;
  style?: React.CSSProperties;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'default',
  className = '',
  style
}) => {
  const variantClass =
    variant === 'elevated'
      ? 'qk-card-elevated'
      : variant === 'hero'
        ? 'qk-card-hero'
        : '';
  return (
    <div className={`qk-card ${variantClass} ${className}`.trim()} style={style}>
      {children}
    </div>
  );
};
