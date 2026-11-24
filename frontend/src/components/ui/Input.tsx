// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/ui/Input.tsx
// Campo de entrada de texto e número com label e feedback visual de erro.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  id,
  style,
  disabled,
  ...props
}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '1rem' }}>
      {label && (
        <label
          htmlFor={inputId}
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            color: error ? 'var(--color-danger)' : 'var(--color-text-secondary)',
          }}
        >
          {label}
        </label>
      )}

      <input
        id={inputId}
        disabled={disabled}
        style={{
          width: '100%',
          padding: '0.6rem 0.85rem',
          backgroundColor: disabled ? 'var(--color-bg-base)' : 'var(--color-bg-elevated)',
          color: 'var(--color-text-primary)',
          border: `1px solid ${error ? 'var(--color-danger)' : 'var(--color-border)'}`,
          borderRadius: 'var(--radius-md)',
          fontSize: '0.875rem',
          outline: 'none',
          transition: 'border-color var(--transition-fast)',
          opacity: disabled ? 0.6 : 1,
          cursor: disabled ? 'not-allowed' : 'text',
          ...style,
        }}
        {...props}
      />

      {error ? (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}>{error}</span>
      ) : helperText ? (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{helperText}</span>
      ) : null}
    </div>
  );
};
