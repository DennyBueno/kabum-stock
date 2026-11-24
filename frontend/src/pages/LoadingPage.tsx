// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/LoadingPage.tsx
// Tela de carregamento exibida durante a inicialização do ambiente.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { Spinner } from '../components/ui/Spinner';
import { COMPANY_CONFIG } from '../config/company.config';

interface LoadingPageProps {
  message?: string;
}

export const LoadingPage: React.FC<LoadingPageProps> = ({
  message = 'Carregando Kabum Stock...',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80vh',
        gap: '1.25rem',
        padding: '2rem',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 'var(--radius-lg)',
          backgroundColor: 'var(--color-accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '2rem',
          boxShadow: '0 4px 14px rgba(124, 58, 237, 0.4)',
        }}
      >
        🎸
      </div>

      <div>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.25rem' }}>
          {COMPANY_CONFIG.companyName}
        </h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
          {COMPANY_CONFIG.appName} · Atividade Extensionista II (ADS)
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '1rem' }}>
        <Spinner size="md" />
        <span style={{ fontSize: '0.9rem', color: 'var(--color-accent-light)' }}>
          {message}
        </span>
      </div>
    </div>
  );
};
