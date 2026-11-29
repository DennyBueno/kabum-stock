// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/HistoryPage.tsx
// Tela de histórico completo e auditável de movimentações com saldos cronológicos.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useMemo } from 'react';
import { useApp } from '../contexts/AppContext';
import type { MovementType } from '../types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';

export const HistoryPage: React.FC = () => {
  const { movements, products, navigateTo } = useApp();

  const [selectedProductId, setSelectedProductId] = useState<string>('TODOS');
  const [selectedType, setSelectedType] = useState<string>('TODOS');

  // Filtro em memória das movimentações já ordenadas deterministicamente pelo backend
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (selectedProductId !== 'TODOS' && m.produto_id !== selectedProductId) {
        return false;
      }
      if (selectedType !== 'TODOS' && m.tipo !== selectedType) {
        return false;
      }
      return true;
    });
  }, [movements, selectedProductId, selectedType]);

  const getTypeBadge = (tipo: MovementType | string) => {
    switch (tipo) {
      case 'ENTRADA_INICIAL':
        return <Badge variant="accent" size="sm">Carga Inicial</Badge>;
      case 'ENTRADA':
        return <Badge variant="success" size="sm">📥 Entrada</Badge>;
      case 'SAIDA':
        return <Badge variant="danger" size="sm">📤 Saída</Badge>;
      case 'AJUSTE_POSITIVO':
        return <Badge variant="info" size="sm">➕ Ajuste (+)</Badge>;
      case 'AJUSTE_NEGATIVO':
        return <Badge variant="warning" size="sm">➖ Ajuste (-)</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{tipo}</Badge>;
    }
  };

  return (
    <div style={{ padding: '1.5rem', maxWidth: 1200, margin: '0 auto' }}>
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
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Histórico de Movimentações</h1>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
            Livro de auditoria contábil com saldos cronológicos anteriores e resultantes
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigateTo('dashboard')}
          >
            ← Painel Geral
          </Button>

          <Button
            variant="primary"
            onClick={() => navigateTo('movements')}
            icon={<span>🔄</span>}
          >
            Nova Movimentação
          </Button>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '1rem',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)',
          padding: '1rem',
          marginBottom: '1.5rem',
        }}
      >
        {/* Filtro por Produto */}
        <div style={{ flex: '1 1 250px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '0.25rem' }}>
            Filtrar por Produto:
          </label>
          <select
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem 0.85rem',
              backgroundColor: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="TODOS">Todos os Produtos</option>
            {products.map((p) => (
              <option key={p.produto_id} value={p.produto_id}>
                {p.nome}{p.tamanho ? ` (${p.tamanho})` : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Filtro por Tipo */}
        <div style={{ minWidth: '180px' }}>
          <label style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-text-muted)', marginBottom: '0.25rem' }}>
            Filtrar por Tipo:
          </label>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem 0.85rem',
              backgroundColor: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-text-primary)',
              fontSize: '0.85rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="TODOS">Todos os Tipos</option>
            <option value="ENTRADA">Entrada</option>
            <option value="SAIDA">Saída</option>
            <option value="AJUSTE_POSITIVO">Ajuste (+)</option>
            <option value="AJUSTE_NEGATIVO">Ajuste (-)</option>
            <option value="ENTRADA_INICIAL">Carga Inicial</option>
          </select>
        </div>

        {/* Contador */}
        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', alignSelf: 'flex-end', paddingBottom: '0.35rem' }}>
          Exibindo <strong>{filteredMovements.length}</strong> movimentação(ões)
        </div>
      </div>

      {/* Tabela do Histórico */}
      {filteredMovements.length === 0 ? (
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            padding: '3rem 1.5rem',
            textAlign: 'center',
            color: 'var(--color-text-secondary)',
          }}
        >
          <span style={{ fontSize: '2rem', display: 'block', marginBottom: '0.5rem' }}>📜</span>
          <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--color-text-primary)' }}>
            Nenhuma movimentação localizada
          </div>
          <p style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
            Ajuste os filtros de produto ou tipo para visualizar os lançamentos.
          </p>
        </div>
      ) : (
        <div
          style={{
            backgroundColor: 'var(--color-bg-surface)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            overflow: 'hidden',
          }}
        >
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr
                  style={{
                    backgroundColor: 'var(--color-bg-elevated)',
                    borderBottom: '1px solid var(--color-border)',
                    color: 'var(--color-text-secondary)',
                    fontSize: '0.78rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  <th style={{ padding: '0.75rem 0.6rem', textAlign: 'center', whiteSpace: 'nowrap' }}>#Seq</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Data / Hora</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Tipo</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Produto</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Tam</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Entrada</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Saída</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Saldo Result.</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Responsável / Obs</th>
                </tr>
              </thead>
              <tbody>
                {filteredMovements.map((m) => {
                  const isDeduction = m.tipo === 'SAIDA' || m.tipo === 'AJUSTE_NEGATIVO';
                  const dateFormatted = new Date(m.data_hora).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={m.movimentacao_id}
                      style={{
                        borderBottom: '1px solid var(--color-border)',
                        transition: 'background-color var(--transition-fast)',
                      }}
                    >
                      {/* Data / Hora */}
                      <td style={{ padding: '0.75rem 0.6rem', textAlign: 'center', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>
                        {m.ordem_registro > 0 ? `#${m.ordem_registro}` : '—'}
                      </td>
                      <td style={{ padding: '0.75rem 1rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                        <div>{dateFormatted}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {m.movimentacao_id}
                        </div>
                      </td>

                      {/* Tipo */}
                      <td style={{ padding: '0.75rem 1rem', whiteSpace: 'nowrap' }}>
                        {getTypeBadge(m.tipo)}
                      </td>

                      {/* Produto */}
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <div style={{ fontWeight: 600 }}>{m.produto_nome || m.produto_id}</div>
                      </td>

                      {/* Tamanho */}
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                        {m.tamanho ? (
                          <span
                            style={{
                              backgroundColor: 'var(--color-bg-elevated)',
                              padding: '0.15rem 0.45rem',
                              borderRadius: 'var(--radius-sm)',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              color: 'var(--color-accent-light)',
                            }}
                          >
                            {m.tamanho}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </td>

                      {/* Entrada */}
                      <td
                        style={{
                          padding: '0.75rem 1rem',
                          textAlign: 'right',
                          fontWeight: 700,
                          fontSize: '0.95rem',
                          color: isDeduction ? 'var(--color-text-muted)' : 'var(--color-success)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isDeduction ? '—' : `+${m.quantidade}`}
                      </td>

                      {/* Saída */}
                      <td
                        style={{
                          padding: '0.75rem 1rem',
                          textAlign: 'right',
                          fontWeight: 700,
                          fontSize: '0.95rem',
                          color: isDeduction ? 'var(--color-danger)' : 'var(--color-text-muted)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isDeduction ? `-${m.quantidade}` : '—'}
                      </td>

                      {/* Saldo Resultante */}
                      <td style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        {m.saldo_resultante}
                      </td>

                      {/* Responsável e Observação */}
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                          {m.responsavel || 'Sistema'}
                        </div>
                        {m.observacao && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '0.15rem', fontStyle: 'italic' }}>
                            &quot;{m.observacao}&quot;
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
