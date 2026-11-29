// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Products/ProductTable.tsx
// Tabela de exibição de produtos com indicadores visuais de estoque baixo e ações.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import type { Product } from '../../types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

interface ProductTableProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onDeactivate: (product: Product) => void;
  /** Devolve um produto inativo ao catálogo principal. */
  onReactivate: (product: Product) => void;
  /** Grava o novo preço unitário direto da tabela, sem abrir o modal. */
  onPriceChange: (produtoId: string, preco: number) => void;
}

const formatarBRL = (valor: number): string =>
  (Number.isFinite(valor) ? valor : 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  onEdit,
  onDeactivate,
  onReactivate,
  onPriceChange,
}) => {
  const [editandoPrecoId, setEditandoPrecoId] = useState<string | null>(null);
  const [precoTemp, setPrecoTemp] = useState<string>('');

  const confirmarPreco = (produto: Product) => {
    const novo = Math.max(0, Number(precoTemp) || 0);
    setEditandoPrecoId(null);
    if (novo !== (produto.preco || 0)) {
      onPriceChange(produto.produto_id, novo);
    }
  };

  if (products.length === 0) {
    return (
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
        <span style={{ fontSize: '2rem', display: 'block', marginBottom: '0.5rem' }}>🔍</span>
        <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--color-text-primary)' }}>
          Nenhum produto encontrado
        </div>
        <p style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
          Tente ajustar os termos de pesquisa ou o filtro de categoria selecionado.
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--color-bg-surface)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
      }}
    >
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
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
              <th style={{ padding: '0.75rem 1rem' }}>Produto</th>
              <th style={{ padding: '0.75rem 1rem' }}>Categoria</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Tamanho</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Saldo Atual</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Estoque Mínimo</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Valor</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Situação</th>
              <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Ações</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const isLowStock = p.ativo && p.saldo_disponivel <= p.estoque_minimo;
              const isOutOfStock = p.ativo && p.saldo_disponivel === 0;

              return (
                <tr
                  key={p.produto_id}
                  style={{
                    borderBottom: '1px solid var(--color-border)',
                    backgroundColor: !p.ativo
                      ? 'rgba(0, 0, 0, 0.2)'
                      : isLowStock
                      ? 'rgba(127, 29, 29, 0.12)'
                      : 'transparent',
                    transition: 'background-color var(--transition-fast)',
                  }}
                >
                  {/* Nome do Produto */}
                  <td style={{ padding: '0.85rem 1rem' }}>
                    <div style={{ fontWeight: 600, color: p.ativo ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
                      {p.nome}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontFamily: 'var(--font-mono)' }}>
                      {p.produto_id}
                    </div>
                  </td>

                  {/* Categoria */}
                  <td style={{ padding: '0.85rem 1rem', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                    <Badge variant="neutral" size="sm">
                      {p.categoria_nome}
                    </Badge>
                  </td>

                  {/* Tamanho */}
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'center' }}>
                    {p.tamanho ? (
                      <span
                        style={{
                          backgroundColor: 'var(--color-bg-elevated)',
                          padding: '0.2rem 0.55rem',
                          borderRadius: 'var(--radius-sm)',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          color: 'var(--color-accent-light)',
                        }}
                      >
                        {p.tamanho}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                    )}
                  </td>

                  {/* Saldo Atual */}
                  <td
                    style={{
                      padding: '0.85rem 1rem',
                      textAlign: 'right',
                      fontWeight: 700,
                      fontSize: '1rem',
                      color: isOutOfStock
                        ? 'var(--color-danger)'
                        : isLowStock
                        ? 'var(--color-warning)'
                        : 'var(--color-text-primary)',
                    }}
                  >
                    {p.saldo_disponivel}{' '}
                    <span style={{ fontSize: '0.72rem', fontWeight: 400, color: 'var(--color-text-muted)' }}>
                      {p.unidade}
                    </span>
                  </td>

                  {/* Estoque Mínimo */}
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'right', color: 'var(--color-text-secondary)' }}>
                    {p.estoque_minimo}
                  </td>

                  {/* Valor unitário — edição direta na tabela */}
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {editandoPrecoId === p.produto_id ? (
                      <input
                        autoFocus
                        type="number"
                        min="0"
                        step="0.01"
                        value={precoTemp}
                        onChange={(e) => setPrecoTemp(e.target.value)}
                        onBlur={() => confirmarPreco(p)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            confirmarPreco(p);
                          }
                          if (e.key === 'Escape') {
                            setEditandoPrecoId(null);
                          }
                        }}
                        style={{
                          width: '95px',
                          padding: '0.3rem 0.45rem',
                          textAlign: 'right',
                          backgroundColor: 'var(--color-bg-elevated)',
                          color: 'var(--color-text-primary)',
                          border: '1px solid var(--color-accent)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.85rem',
                          fontFamily: 'var(--font-mono)',
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditandoPrecoId(p.produto_id);
                          setPrecoTemp(String(p.preco ?? 0));
                        }}
                        title="Clique para alterar o valor"
                        style={{
                          background: 'none',
                          border: '1px dashed transparent',
                          borderRadius: 'var(--radius-sm)',
                          color: p.preco > 0 ? 'var(--color-text-primary)' : 'var(--color-text-muted)',
                          cursor: 'pointer',
                          padding: '0.2rem 0.4rem',
                          fontSize: '0.85rem',
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {formatarBRL(p.preco || 0)} ✎
                      </button>
                    )}
                  </td>

                  {/* Indicador Visual de Situação */}
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                    {!p.ativo ? (
                      <Badge variant="neutral" size="sm">
                        Inativo
                      </Badge>
                    ) : isOutOfStock ? (
                      <Badge variant="danger" size="sm">
                        🚫 Esgotado
                      </Badge>
                    ) : isLowStock ? (
                      <Badge variant="warning" size="sm">
                        ⚠️ Estoque Baixo
                      </Badge>
                    ) : (
                      <Badge variant="success" size="sm">
                        ✓ Normal
                      </Badge>
                    )}
                  </td>

                  {/* Ações */}
                  <td style={{ padding: '0.85rem 1rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {p.ativo ? (
                      <div style={{ display: 'inline-flex', gap: '0.4rem' }}>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onEdit(p)}
                          title="Editar dados do produto"
                        >
                          ✏️ Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeactivate(p)}
                          title="Desativar produto"
                          style={{ color: 'var(--color-danger)' }}
                        >
                          🗑️
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onReactivate(p)}
                        title="Devolver este produto ao catálogo ativo"
                      >
                        ♻️ Reativar
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
