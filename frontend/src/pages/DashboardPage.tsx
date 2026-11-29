// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/DashboardPage.tsx
// Painel geral com indicadores calculados e atalhos operacionais rápidos.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { useApp } from '../contexts/AppContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

/** Rótulos legíveis para os tipos de movimentação (o enum não vai para a tela). */
const rotuloMovimento = (tipo: string): string => {
  switch (tipo) {
    case 'ENTRADA':
      return '📥 Entrada';
    case 'ENTRADA_INICIAL':
      return 'Carga Inicial';
    case 'SAIDA':
      return '📤 Saída';
    case 'AJUSTE_POSITIVO':
      return '➕ Ajuste (+)';
    case 'AJUSTE_NEGATIVO':
      return '➖ Ajuste (-)';
    default:
      return tipo;
  }
};

export const DashboardPage: React.FC = () => {
  const { stats, products, navigateTo, config } = useApp();

  const lowStockProducts = products.filter(
    (p) => p.ativo && p.saldo_disponivel <= p.estoque_minimo
  );

  return (
    <div style={{ padding: '1.5rem', maxWidth: 1200, margin: '0 auto' }}>
      {/* Cabeçalho da Página e Ações Rápidas */}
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
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Painel Geral</h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
            Visão consolidada do estoque e alertas da Kabum Stock
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Button
            variant="secondary"
            onClick={() => navigateTo('movements')}
            icon={<span>🔄</span>}
          >
            Nova Movimentação
          </Button>
          <Button
            variant="primary"
            onClick={() => navigateTo('products')}
            icon={<span>➕</span>}
          >
            Novo Produto
          </Button>
        </div>
      </div>

      {/* Grid de Indicadores Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem',
          marginBottom: '2rem',
        }}
      >
        {/* Card 1: Total Produtos */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              PRODUTOS ATIVOS
            </span>
            <span style={{ fontSize: '1.25rem' }}>📦</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.5rem' }}>
            {stats ? stats.totalActiveProducts : 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
            Cadastrados no catálogo oficial
          </div>
        </div>

        {/* Card 2: Total Unidades */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              TOTAL DE ITENS FÍSICOS
            </span>
            <span style={{ fontSize: '1.25rem' }}>🏷️</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, marginTop: '0.5rem', color: 'var(--color-accent-light)' }}>
            {stats ? stats.totalStockUnits : 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
            Unidades disponíveis em estoque
          </div>
        </div>

        {/* Card 3: Estoque Crítico */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: `1px solid ${stats && stats.lowStockCount > 0 ? '#b91c1c' : 'var(--color-border)'}`,
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: stats && stats.lowStockCount > 0 ? '#fca5a5' : 'var(--color-text-secondary)', fontWeight: 600 }}>
              ESTOQUE CRÍTICO / REPOSIÇÃO
            </span>
            <span style={{ fontSize: '1.25rem' }}>⚠️</span>
          </div>
          <div
            style={{
              fontSize: '2rem',
              fontWeight: 800,
              marginTop: '0.5rem',
              color: stats && stats.lowStockCount > 0 ? '#ef4444' : 'var(--color-success)',
            }}
          >
            {stats ? stats.lowStockCount : 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
            {stats && stats.lowStockCount > 0 ? 'Itens igual ou abaixo do mínimo' : 'Nenhum item em nível crítico'}
          </div>
        </div>

        {/* Card 4: Base de Dados Conectada */}
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '1.25rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              INTEGRIDADE & DRIVE
            </span>
            <span style={{ fontSize: '1.25rem' }}>🛡️</span>
          </div>
          <div style={{ fontSize: '1rem', fontWeight: 700, marginTop: '0.75rem', color: 'var(--color-success)' }}>
            Google Sheets OK
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {config ? config.spreadsheetName : 'Planilha Vinculada'}
          </div>
        </div>
      </div>

      {/* Alerta de Produtos com Estoque Baixo */}
      {lowStockProducts.length > 0 && (
        <div
          style={{
            backgroundColor: '#451a03',
            border: '1px solid #78350f',
            borderRadius: 'var(--radius-md)',
            padding: '1rem 1.25rem',
            marginBottom: '2rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: '#fde68a' }}>
              <span>⚠️</span>
              <span>Itens que Atingiram o Nível Mínimo de Reposição</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigateTo('products')}
              style={{ color: '#fde68a' }}
            >
              Ver todos os produtos →
            </Button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {lowStockProducts.map((p) => (
              <div
                key={p.produto_id}
                style={{
                  backgroundColor: 'rgba(0, 0, 0, 0.3)',
                  padding: '0.5rem 0.75rem',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.825rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <span style={{ fontWeight: 600, color: '#ffffff' }}>
                  {p.nome} {p.tamanho ? `(${p.tamanho})` : ''}
                </span>
                <Badge variant="danger" size="sm">
                  Saldo: {p.saldo_disponivel} / Mín: {p.estoque_minimo}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabela das 5 Movimentações Mais Recentes */}
      <div
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          padding: '1.25rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1rem',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Últimas Movimentações</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
              Histórico cronológico mais recente registrado no sistema
            </p>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigateTo('history')}
          >
            Ver Histórico Completo →
          </Button>
        </div>

        {stats && stats.recentMovements.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--color-border)', color: 'var(--color-text-secondary)' }}>
                  <th style={{ padding: '0.5rem' }}>Data/Hora</th>
                  <th style={{ padding: '0.5rem' }}>Tipo</th>
                  <th style={{ padding: '0.5rem' }}>Produto</th>
                  <th style={{ padding: '0.5rem' }}>Tamanho</th>
                  <th style={{ padding: '0.5rem', textAlign: 'right' }}>Qtd</th>
                  <th style={{ padding: '0.5rem' }}>Responsável</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentMovements.map((mov) => {
                  const typeVariant =
                    mov.tipo === 'ENTRADA' || mov.tipo === 'ENTRADA_INICIAL'
                      ? 'success'
                      : mov.tipo === 'SAIDA'
                      ? 'danger'
                      : 'accent';

                  const dateFormatted = new Date(mov.data_hora).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={mov.movimentacao_id}
                      style={{ borderBottom: '1px solid var(--color-bg-elevated)' }}
                    >
                      <td style={{ padding: '0.65rem 0.5rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                        {dateFormatted}
                      </td>
                      <td style={{ padding: '0.65rem 0.5rem' }}>
                        <Badge variant={typeVariant} size="sm">
                          {rotuloMovimento(mov.tipo)}
                        </Badge>
                      </td>
                      <td style={{ padding: '0.65rem 0.5rem', fontWeight: 600 }}>
                        {mov.produto_nome || mov.produto_id}
                      </td>
                      <td style={{ padding: '0.65rem 0.5rem', color: 'var(--color-text-secondary)' }}>
                        {mov.tamanho || '—'}
                      </td>
                      <td style={{ padding: '0.65rem 0.5rem', textAlign: 'right', fontWeight: 700 }}>
                        {mov.tipo === 'SAIDA' ? `-${mov.quantidade}` : `+${mov.quantidade}`}
                      </td>
                      <td style={{ padding: '0.65rem 0.5rem', color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>
                        {mov.responsavel || 'Sistema'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-secondary)' }}>
            Nenhuma movimentação registrada até o momento.
          </div>
        )}
      </div>
    </div>
  );
};
