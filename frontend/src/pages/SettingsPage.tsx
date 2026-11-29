// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/SettingsPage.tsx
// Tela de configurações, metadados do ambiente e contingência de backup.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useApp } from '../contexts/AppContext';
import { isRunningInAppsScript } from '../services';
import { COMPANY_CONFIG } from '../config/company.config';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const SettingsPage: React.FC = () => {
  const { config, retryBackup,
    consolidateDuplicates,
    reprocessarAbas, isActionLoading, backupWarning, navigateTo } = useApp();
  const isGas = isRunningInAppsScript();

  return (
    <div style={{ padding: '1.5rem', maxWidth: 900, margin: '0 auto' }}>
      {/* Cabeçalho */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Configurações & Infraestrutura</h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
            Parâmetros do ambiente, Google Sheets e cópia de segurança em JSON no Drive
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateTo('dashboard')}
        >
          ← Painel Geral
        </Button>
      </div>

      {/* Alerta de Contingência se backup falhou */}
      {backupWarning && (
        <div
          style={{
            backgroundColor: '#78350f',
            border: '1px solid #b45309',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span style={{ fontSize: '1.5rem' }}>⚠️</span>
            <div>
              <div style={{ fontWeight: 700, color: '#fef3c7' }}>Alerta de Contingência de Backup</div>
              <div style={{ fontSize: '0.85rem', color: '#fde68a', marginTop: '0.15rem' }}>
                {backupWarning}
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={retryBackup}
            isLoading={isActionLoading}
            style={{ backgroundColor: '#92400e', color: '#ffffff', borderColor: '#b45309' }}
          >
            Tentar Atualizar Backup Novamente
          </Button>
        </div>
      )}

      {/* Grid de Seções de Configuração */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {/* Seção 1: Ambiente de Execução */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>🌐</span> Ambiente e Conectividade
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Modo de Execução</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                <Badge variant={isGas ? 'success' : 'warning'} size="sm">
                  {isGas ? 'Google Apps Script (Produção)' : 'MockBackend (Desenvolvimento Local)'}
                </Badge>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Conta Google Vinculada</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem', color: 'var(--color-text-primary)' }}>
                {config ? config.userEmail : 'Carregando...'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Empresa Beneficiada</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                {COMPANY_CONFIG.companyName}
              </div>
            </div>
          </div>
        </div>

        {/* Seção 2: Banco de Dados Google Sheets */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>📊</span> Banco de Dados Google Sheets
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', alignItems: 'start' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Nome da Planilha</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                {config ? config.spreadsheetName : 'Kabum Stock - Banco de Dados'}
              </div>
            </div>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>ID da Planilha (ScriptProperties)</div>
              <div
                style={{
                  fontWeight: 600,
                  marginTop: '0.25rem',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.8rem',
                  color: 'var(--color-accent-light)',
                  wordBreak: 'break-all',
                  overflowWrap: 'anywhere',
                  lineHeight: 1.35,
                }}
              >
                {config ? config.spreadsheetId : 'Não configurado'}
              </div>
            </div>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Versão do Esquema</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                v{config ? config.schemaVersion : '1.0.0'}
              </div>
            </div>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Inicializado em</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem', fontSize: '0.85rem' }}>
                {config?.initializedAt ? new Date(config.initializedAt).toLocaleString('pt-BR') : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Seção: Manutenção da base */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <span>🧹</span> Manutenção da base
          </h2>

          <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)', marginBottom: '1rem', lineHeight: 1.4 }}>
            Se o mesmo produto aparecer mais de uma vez na aba Produtos (por exemplo, depois de excluir e
            recadastrar), esta rotina mantém um único registro por nome, categoria e tamanho, transfere o
            histórico das cópias para o registro que fica e apaga as linhas órfãs.
          </p>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              size="sm"
              onClick={consolidateDuplicates}
              isLoading={isActionLoading}
              icon={<span>🧹</span>}
            >
              Consolidar produtos duplicados
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={reprocessarAbas}
              isLoading={isActionLoading}
              icon={<span>🔄</span>}
            >
              Reprocessar abas
            </Button>
          </div>

          <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.75rem', lineHeight: 1.4 }}>
            Use "Reprocessar abas" quando as abas Vendas e Vendas Dia parecerem defasadas. Ela recalcula
            tudo a partir do livro de movimentações, sem alterar nenhum lançamento.
          </p>
        </div>

        {/* Seção 3: Contingência e Backup no Google Drive */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>🛡️</span> Cópia de Segurança em JSON (Google Drive)
            </h2>

            <Button
              variant="secondary"
              size="sm"
              onClick={retryBackup}
              isLoading={isActionLoading}
              icon={<span>🔄</span>}
            >
              Reprocessar Backup Agora
            </Button>
          </div>

          <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)', marginBottom: '1rem', lineHeight: 1.4 }}>
            A cada movimentação ou cadastro, o sistema gera e sobrescreve um único arquivo <code>backup.json</code> na
            pasta <strong>Kabum Stock</strong> do Google Drive. Caso o serviço do Drive oscile, o registro na planilha
            permanece confirmado e o status de contingência é exibido nesta tela.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Status da Cópia</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem' }}>
                <Badge variant={backupWarning ? 'warning' : 'success'} size="sm">
                  {backupWarning ? '⚠️ Requer Reprocessamento' : '✓ Sincronizado com Sucesso'}
                </Badge>
              </div>
            </div>

            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>ID do Arquivo backup.json</div>
              <div
                style={{
                  fontWeight: 600,
                  marginTop: '0.25rem',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.8rem',
                  color: 'var(--color-accent-light)',
                  wordBreak: 'break-all',
                  overflowWrap: 'anywhere',
                  lineHeight: 1.35,
                }}
              >
                {config ? config.backupFileId : 'Não configurado'}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Último Backup Concluído</div>
              <div style={{ fontWeight: 600, marginTop: '0.25rem', fontSize: '0.85rem' }}>
                {config?.lastBackupAt ? new Date(config.lastBackupAt).toLocaleString('pt-BR') : 'Ainda não registrado'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
