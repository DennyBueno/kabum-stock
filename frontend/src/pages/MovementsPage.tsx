// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/MovementsPage.tsx
// Formulário de registro de movimentações de estoque (entradas, saídas e ajustes).
// CORREÇÃO 1: Idempotência após timeout — preserva pendingMovement no AppContext
//             para sobreviver à navegação interna e reutilizar o mesmo request_id.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import { useApp } from '../contexts/AppContext';
import type { MovementType, RegisterMovementPayload } from '../types';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';

export const MovementsPage: React.FC = () => {
  const {
    products,
    registerMovement,
    isActionLoading,
    navigateTo,
    pendingMovement,
    stats,
  } = useApp();

  const activeProducts = products.filter((p) => p.ativo);

  // Itens no mínimo ou abaixo: sinalizados também aqui para não passarem
  // despercebidos na hora de registrar entradas.
  const lowStockCount = stats?.lowStockCount ?? 0;

  // Se há operação pendente, pré-preencher o formulário com o payload original (bloqueado)
  const isPending = pendingMovement !== null;

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [tipo, setTipo] = useState<MovementType>('ENTRADA');
  const [quantidade, setQuantidade] = useState<number>(1);
  const [observacao, setObservacao] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Selecionar primeiro produto automaticamente se disponível
  useEffect(() => {
    if (!selectedProductId && activeProducts.length > 0 && !isPending) {
      setSelectedProductId(activeProducts[0].produto_id);
    }
  }, [activeProducts, selectedProductId, isPending]);

  // Sincronizar campos com o payload pendente quando ele existir
  useEffect(() => {
    if (pendingMovement) {
      setSelectedProductId(pendingMovement.payload.produto_id);
      setTipo(pendingMovement.payload.tipo);
      setQuantidade(pendingMovement.payload.quantidade);
      setObservacao(pendingMovement.payload.observacao ?? '');
    }
  }, [pendingMovement]);

  const selectedProduct = activeProducts.find((p) => p.produto_id === selectedProductId);
  const currentStock = selectedProduct ? selectedProduct.saldo_disponivel : 0;

  // Cálculo da projeção de saldo resultante
  const isDeduction = tipo === 'SAIDA' || tipo === 'AJUSTE_NEGATIVO';
  const projectedStock = isDeduction ? currentStock - quantidade : currentStock + quantidade;
  const isExcessiveDeduction = isDeduction && quantidade > currentStock;

  // Bloquear todo o formulário enquanto houver operação pendente OU enquanto uma ação está em andamento
  const isFormLocked = isActionLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!selectedProductId) {
      setErrorMsg('Selecione um produto.');
      return;
    }

    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      setErrorMsg('A quantidade deve ser um número inteiro maior que zero.');
      return;
    }

    if (isExcessiveDeduction) {
      setErrorMsg(
        `Operação recusada: a saída/ajuste de ${quantidade} item(ns) é superior ao saldo disponível (${currentStock}).`
      );
      return;
    }

    const observacaoFinal = observacao.trim() || undefined;

    // Reaproveita o request_id de uma tentativa anterior APENAS se o formulário
    // não mudou. Se o usuário ajustou produto, tipo, quantidade ou observação,
    // é outra operação e precisa de um identificador novo — reaproveitar o
    // antigo gravaria os valores velhos.
    const anterior = isPending && pendingMovement ? pendingMovement.payload : null;
    const mudou =
      !!anterior &&
      (anterior.produto_id !== selectedProductId ||
        anterior.tipo !== tipo ||
        anterior.quantidade !== quantidade ||
        (anterior.observacao || '') !== (observacaoFinal || ''));

    const payload: RegisterMovementPayload =
      anterior && !mudou
        ? anterior
        : {
            request_id: `REQ-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
            produto_id: selectedProductId,
            tipo,
            quantidade,
            observacao: observacaoFinal,
          };

    const res = await registerMovement(payload);
    if (res.success) {
      // Permanece na aba Movimentações: quem registra várias entradas/saídas
      // seguidas não deve ser jogado para o Histórico a cada lançamento.
      setQuantidade(1);
      setObservacao('');
    } else {
      setErrorMsg(res.message || 'Falha ao registrar movimentação.');
    }
  };

  return (
    <div style={{ padding: '1.5rem', maxWidth: 800, margin: '0 auto' }}>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Movimentação de Estoque</h1>
            {lowStockCount > 0 && (
              <span
                title={`${lowStockCount} produto(s) com saldo no mínimo ou abaixo do estoque mínimo`}
                style={{
                  backgroundColor: '#78350f',
                  color: '#fde68a',
                  border: '1px solid #b45309',
                  borderRadius: '9999px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  padding: '0.15rem 0.6rem',
                }}
              >
                ⚠️ {lowStockCount} em nível crítico
              </span>
            )}
          </div>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem' }}>
            Registro auditável de entradas, saídas e ajustes no inventário
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigateTo('dashboard')}
          disabled={isActionLoading}
        >
          ← Painel Geral
        </Button>
      </div>

      {/* Formulário Principal */}
      <div
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.75rem',
        }}
      >
        <form onSubmit={handleSubmit} noValidate>
          {/* Seleção do Produto */}
          <Select
            label="Produto *"
            value={selectedProductId}
            onChange={(e) => setSelectedProductId(e.target.value)}
            disabled={isFormLocked}
            options={activeProducts.map((p) => ({
              value: p.produto_id,
              label: `${p.nome}${p.tamanho ? ` (${p.tamanho})` : ''} — Saldo: ${p.saldo_disponivel} ${p.unidade}`,
            }))}
            helperText="Selecione o item do catálogo a ser movimentado."
          />

          {/* Card com Detalhes do Saldo Atual do Produto Selecionado */}
          {selectedProduct && (
            <div
              style={{
                backgroundColor: 'var(--color-bg-elevated)',
                border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-md)',
                padding: '0.85rem 1.15rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                  Categoria: <strong>{selectedProduct.categoria_nome}</strong>
                  {selectedProduct.tamanho ? ` · Tamanho: ${selectedProduct.tamanho}` : ''}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', marginTop: '0.15rem' }}>
                  Estoque Mínimo de Alerta: {selectedProduct.estoque_minimo} {selectedProduct.unidade}
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)' }}>
                  Saldo Disponível:
                </span>
                <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-accent-light)' }}>
                  {currentStock}{' '}
                  <span style={{ fontSize: '0.85rem', fontWeight: 400 }}>{selectedProduct.unidade}</span>
                </div>
              </div>
            </div>
          )}

          {/* Tipo de Movimentação */}
          <div style={{ marginBottom: '1.25rem' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
                marginBottom: '0.5rem',
              }}
            >
              Tipo de Movimentação *
            </label>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                gap: '0.5rem',
              }}
            >
              {[
                { id: 'ENTRADA' as MovementType, label: '📥 Entrada', desc: 'Compra / Reposição' },
                { id: 'SAIDA' as MovementType, label: '📤 Saída', desc: 'Balcão / Consumo' },
                { id: 'AJUSTE_POSITIVO' as MovementType, label: '➕ Ajuste (+)', desc: 'Inventário para mais' },
                { id: 'AJUSTE_NEGATIVO' as MovementType, label: '➖ Ajuste (-)', desc: 'Perda / Avaria' },
              ].map((opt) => {
                const isSelected = tipo === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => !isFormLocked && setTipo(opt.id)}
                    disabled={isFormLocked}
                    aria-pressed={isSelected}
                    style={{
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: isSelected
                        ? '2px solid var(--color-accent)'
                        : '1px solid var(--color-border)',
                      backgroundColor: isSelected
                        ? 'rgba(124, 58, 237, 0.18)'
                        : 'var(--color-bg-elevated)',
                      color: isSelected ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                      textAlign: 'left',
                      cursor: isFormLocked ? 'not-allowed' : 'pointer',
                      transition: 'all var(--transition-fast)',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{opt.label}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: '0.2rem' }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantidade */}
          <Input
            label="Quantidade a Movimentar *"
            type="number"
            min="1"
            step="1"
            value={quantidade}
            onChange={(e) => setQuantidade(parseInt(e.target.value, 10) || 0)}
            disabled={isFormLocked}
            error={isExcessiveDeduction ? 'A quantidade não pode ser superior ao saldo disponível.' : undefined}
            helperText="Informe um número inteiro estritamente positivo."
          />

          {/* Projeção Visual do Saldo Resultante */}
          {selectedProduct && (
            <div
              style={{
                backgroundColor: isExcessiveDeduction ? '#451a03' : 'var(--color-bg-base)',
                border: `1px solid ${isExcessiveDeduction ? '#b45309' : 'var(--color-border)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '0.85rem 1.15rem',
                marginBottom: '1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <div style={{ fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--color-text-muted)' }}>Projeção do Estoque: </span>
                <span style={{ fontWeight: 600 }}>{currentStock}</span>
                <span style={{ color: isDeduction ? 'var(--color-danger)' : 'var(--color-success)', fontWeight: 700 }}>
                  {' '}{isDeduction ? `-${quantidade}` : `+${quantidade}`}{' '}
                </span>
                <span>= </span>
                <span
                  style={{
                    fontWeight: 800,
                    fontSize: '1rem',
                    color: isExcessiveDeduction
                      ? 'var(--color-danger)'
                      : projectedStock <= selectedProduct.estoque_minimo
                      ? 'var(--color-warning)'
                      : 'var(--color-success)',
                  }}
                >
                  {projectedStock} {selectedProduct.unidade}
                </span>
              </div>

              {isExcessiveDeduction && (
                <Badge variant="danger" size="sm">
                  🚫 Saldo Negativo Bloqueado
                </Badge>
              )}
            </div>
          )}

          {/* Observação Opcional */}
          <Input
            label="Observação (Opcional)"
            placeholder="Ex: Nota fiscal 1234, avaria identificada na contagem, evento de sábado..."
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            disabled={isFormLocked}
            helperText="Justificativa contábil ou detalhamento da movimentação."
          />

          {/* Alerta de Erro Geral */}
          {errorMsg && (
            <div
              style={{
                backgroundColor: '#7f1d1d',
                color: '#fca5a5',
                border: '1px solid #b91c1c',
                borderRadius: 'var(--radius-md)',
                padding: '0.75rem 1rem',
                fontSize: '0.85rem',
                marginBottom: '1.25rem',
              }}
            >
              ⚠️ {errorMsg}
            </div>
          )}

          {/* Botões de Submissão */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              marginTop: '1.5rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--color-border)',
            }}
          >
            <Button
              type="button"
              variant="ghost"
              onClick={() => navigateTo('dashboard')}
              disabled={isActionLoading}
            >
              Cancelar
            </Button>

            <Button
              type="submit"
              variant="primary"
              isLoading={isActionLoading}
              disabled={isExcessiveDeduction || quantidade <= 0}
            >
              Confirmar Movimentação
            </Button>
          </div>
        
        </form>
      </div>
    </div>
  );
};
