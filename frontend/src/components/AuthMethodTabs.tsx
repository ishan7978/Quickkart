import React from 'react';

export type AuthMethod = 'phone' | 'email';

export const AuthMethodTabs: React.FC<{ value: AuthMethod; onChange: (m: AuthMethod) => void }> = ({ value, onChange }) => (
  <div role="tablist" aria-label="Sign-in method" style={{ display: 'flex', gap: 8 }}>
    {(['phone', 'email'] as const).map((m) => (
      <button
        key={m}
        type="button"
        role="tab"
        aria-selected={value === m}
        className={`qk-btn qk-btn-${value === m ? 'primary' : 'secondary'}`}
        style={{ flex: 1 }}
        onClick={() => onChange(m)}
      >
        {m === 'phone' ? 'Mobile number' : 'Email'}
      </button>
    ))}
  </div>
);
