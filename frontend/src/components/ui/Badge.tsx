// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/ui/Badge.tsx
// Etiqueta visual para status, categorias e alertas.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'accent' | 'neutral';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  style?: React.CSSProperties;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  style,
}) => {
  const colors: Record<BadgeVariant, { bg: string; text: string; border: string }> = {
    success: { bg: '#064e3b', text: '#6ee7b7', border: '#047857' },
    warning: { bg: '#78350f', text: '#fde68a', border: '#b45309' },
    danger: { bg: '#7f1d1d', text: '#fca5a5', border: '#b91c1c' },
    info: { bg: '#1e3a8a', text: '#93c5fd', border: '#1d4ed8' },
    accent: { bg: '#4c1d95', text: '#d8b4fe', border: '#6d28d9' },
    neutral: { bg: 'var(--color-bg-elevated)', text: 'var(--color-text-secondary)', border: 'var(--color-border)' },
  };

  const current = colors[variant];
  const padding = size === 'sm' ? '0.15rem 0.45rem' : '0.25rem 0.65rem';
  const fontSize = size === 'sm' ? '0.7rem' : '0.78rem';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35rem',
        padding,
        fontSize,
        fontWeight: 600,
        borderRadius: '9999px',
        backgroundColor: current.bg,
        color: current.text,
        border: `1px solid ${current.border}`,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        ...style,
      }}
    >
      {children}
    </span>
  );
};
