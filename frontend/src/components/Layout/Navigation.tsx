// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Layout/Navigation.tsx
// Barra de navegação baseada em abas por estado local (sem biblioteca de rotas).
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useApp } from '../../contexts/AppContext';
import type { AppPage } from '../../types';

interface NavItem {
  id: AppPage;
  label: string;
  icon: string;
  badge?: number;
}

export const Navigation: React.FC = () => {
  const { currentPage, navigateTo, stats } = useApp();

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Painel Geral', icon: '📊' },
    {
      id: 'products',
      label: 'Produtos',
      icon: '📦',
      badge: stats && stats.lowStockCount > 0 ? stats.lowStockCount : undefined,
    },
    {
      id: 'movements',
      label: 'Movimentações',
      icon: '🔄',
      badge: stats && stats.lowStockCount > 0 ? stats.lowStockCount : undefined,
    },
    { id: 'history', label: 'Histórico', icon: '📜' },
    { id: 'settings', label: 'Configurações', icon: '⚙️' },
  ];

  return (
    <nav
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '0 1.5rem',
        backgroundColor: 'var(--color-bg-surface)',
        borderBottom: '1px solid var(--color-border)',
        overflowX: 'auto',
        gap: '0.25rem',
      }}
    >
      {navItems.map((item) => {
        const isActive = currentPage === item.id;
        return (
          <button
            key={item.id}
            onClick={() => navigateTo(item.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.75rem 1rem',
              background: 'none',
              border: 'none',
              borderBottom: isActive ? '3px solid var(--color-accent)' : '3px solid transparent',
              color: isActive ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              fontWeight: isActive ? 600 : 500,
              fontSize: '0.875rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'color var(--transition-fast), border-color var(--transition-fast)',
            }}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                title={`${item.badge} produto(s) com saldo no mínimo ou abaixo do estoque mínimo`}
                style={{
                  backgroundColor: '#78350f',
                  color: '#fde68a',
                  border: '1px solid #b45309',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  padding: '0.1rem 0.4rem',
                  borderRadius: '9999px',
                  lineHeight: 1,
                }}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};
