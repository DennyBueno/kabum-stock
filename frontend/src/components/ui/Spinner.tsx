// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/ui/Spinner.tsx
// Indicador animado de carregamento.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  color?: string;
  style?: React.CSSProperties;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  color = 'var(--color-accent-light)',
  style,
}) => {
  const pixelSize = size === 'sm' ? 16 : size === 'lg' ? 36 : 24;
  const strokeWidth = size === 'sm' ? 3 : 4;

  return (
    <svg
      width={pixelSize}
      height={pixelSize}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{
        animation: 'spin 0.8s linear infinite',
        display: 'inline-block',
        verticalAlign: 'middle',
        ...style,
      }}
    >
      <circle cx="12" cy="12" r="10" strokeOpacity="0.2" />
      <path d="M12 2a10 10 0 0 1 10 10" />
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </svg>
  );
};
