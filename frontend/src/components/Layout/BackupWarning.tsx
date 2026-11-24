// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Layout/BackupWarning.tsx
// Banner persistente de contingência exibido se o backup no Drive falhar.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useApp } from '../../contexts/AppContext';
import { Button } from '../ui/Button';

export const BackupWarning: React.FC = () => {
  const { backupWarning, retryBackup, isActionLoading } = useApp();

  if (!backupWarning) return null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.75rem 1.5rem',
        backgroundColor: '#78350f',
        color: '#fef3c7',
        borderBottom: '1px solid #b45309',
        fontSize: '0.875rem',
        flexWrap: 'wrap',
        gap: '0.75rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <span style={{ fontSize: '1.25rem' }}>⚠️</span>
        <span>{backupWarning}</span>
      </div>

      <Button
        variant="secondary"
        size="sm"
        isLoading={isActionLoading}
        onClick={retryBackup}
        style={{
          backgroundColor: '#92400e',
          color: '#ffffff',
          borderColor: '#b45309',
        }}
      >
        Tentar Backup Novamente
      </Button>
    </div>
  );
};
