import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  icon,
  id,
  className = '',
  ...rest
}) => {
  const inputId = id ?? rest.name;

  return (
    <div className="qk-field">
      {label && (
        <label htmlFor={inputId} className="qk-label">
          {label}
        </label>
      )}
      <div className="qk-input-wrap">
        {icon && <span className="qk-input-icon">{icon}</span>}
        <input
          id={inputId}
          className={[
            'qk-input',
            icon ? 'has-icon' : '',
            error ? 'qk-input-error' : '',
            className
          ]
            .filter(Boolean)
            .join(' ')}
          {...rest}
        />
      </div>
      {error && <span className="qk-error-text">{error}</span>}
    </div>
  );
};
