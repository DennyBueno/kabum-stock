// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/ui/Select.tsx
// Componente de seleção dropdown estilizado com suporte a label e erro.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  options,
  error,
  helperText,
  id,
  style,
  disabled,
  ...props
}) => {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '1rem' }}>
      {label && (
        <label
          htmlFor={selectId}
          style={{
            fontSize: '0.85rem',
            fontWeight: 600,
            color: error ? 'var(--color-danger)' : 'var(--color-text-secondary)',
          }}
        >
          {label}
        </label>
      )}

      <select
        id={selectId}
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
          cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.6 : 1,
          transition: 'border-color var(--transition-fast)',
          ...style,
        }}
        {...props}
      >
        {options.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            style={{ backgroundColor: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
          >
            {opt.label}
          </option>
        ))}
      </select>

      {error ? (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}>{error}</span>
      ) : helperText ? (
        <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{helperText}</span>
      ) : null}
    </div>
  );
};
