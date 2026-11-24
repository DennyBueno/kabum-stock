// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/ui/Toast.tsx
// Notificação toast flutuante para feedback de ações.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';

interface ToastProps {
  message: string;
  type?: 'success' | 'error' | 'info';
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({ message, type = 'info', onClose }) => {
  const bg =
    type === 'success'
      ? '#065f46'
      : type === 'error'
      ? '#991b1b'
      : 'var(--color-bg-elevated)';

  const border =
    type === 'success'
      ? '#059669'
      : type === 'error'
      ? '#dc2626'
      : 'var(--color-accent)';

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        gap: '0.75rem',
        padding: '0.75rem 1.25rem',
        backgroundColor: bg,
        color: '#ffffff',
        border: `1px solid ${border}`,
        borderRadius: 'var(--radius-md)',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)',
        fontSize: '0.875rem',
        fontWeight: 500,
        animation: 'slideUp 0.25s ease-out',
      }}
    >
      <span>
        {type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}
      </span>
      <span>{message}</span>
      <button
        onClick={onClose}
        style={{
          background: 'none',
          border: 'none',
          color: '#ffffff',
          cursor: 'pointer',
          padding: '0.2rem',
          fontSize: '1rem',
          lineHeight: 1,
          opacity: 0.8,
        }}
      >
        ✕
      </button>
    </div>
  );
};
