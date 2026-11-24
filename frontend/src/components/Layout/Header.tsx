// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Layout/Header.tsx
// Cabeçalho da aplicação com identificação da empresa, ambiente e usuário.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useApp } from '../../contexts/AppContext';
import { COMPANY_CONFIG } from '../../config/company.config';
import { isRunningInAppsScript } from '../../services';

export const Header: React.FC = () => {
  const { config } = useApp();
  const isGas = isRunningInAppsScript();

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.85rem 1.5rem',
        backgroundColor: 'var(--color-bg-surface)',
        borderBottom: '1px solid var(--color-border)',
        flexWrap: 'wrap',
        gap: '0.75rem',
      }}
    >
      {/* Logotipo e Identificação */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.25rem',
            boxShadow: '0 2px 8px rgba(124, 58, 237, 0.4)',
          }}
        >
          🎸
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: '1.05rem', lineHeight: 1.2 }}>
            {COMPANY_CONFIG.companyName}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-accent-light)' }}>
            {COMPANY_CONFIG.appName} · v{COMPANY_CONFIG.version}
          </div>
        </div>
      </div>

      {/* Indicador de Usuário e Ambiente */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.8rem',
            padding: '0.35rem 0.75rem',
            borderRadius: '9999px',
            backgroundColor: 'var(--color-bg-elevated)',
            border: '1px solid var(--color-border)',
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: isGas ? 'var(--color-success)' : 'var(--color-warning)',
              boxShadow: `0 0 6px ${isGas ? 'var(--color-success)' : 'var(--color-warning)'}`,
            }}
          />
          <span style={{ color: 'var(--color-text-secondary)' }}>
            {isGas ? 'Google Apps Script' : 'MockBackend (Local)'}
          </span>
        </div>

        {config && (
          <div
            style={{
              fontSize: '0.8rem',
              color: 'var(--color-text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
            }}
          >
            <span>👤</span>
            <span style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>
              {config.userEmail}
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
