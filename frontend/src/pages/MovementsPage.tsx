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
    clearPendingMovement,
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
  const isFormLocked = isPending || isActionLoading;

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

    // CORREÇÃO 1: Se há operação pendente, reutilizar EXATAMENTE o payload original
    // (incluindo o request_id original). Nunca gerar outro request_id.
    const payload: RegisterMovementPayload = isPending
      ? pendingMovement!.payload
      : {
          request_id: `REQ-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
          produto_id: selectedProductId,
          tipo,
          quantidade,
          observacao: observacao.trim() || undefined,
        };

    const res = await registerMovement(payload);
    if (res.success) {
      setQuantidade(1);
      setObservacao('');
      // Redireciona para o histórico para ver o lançamento auditado
      navigateTo('history');
    } else {
      setErrorMsg(res.message || 'Falha ao registrar movimentação.');
    }
  };

  const handleRetry = async () => {
    if (!pendingMovement) return;
    setErrorMsg('');
    const res = await registerMovement(pendingMovement.payload);
    if (res.success) {
      setQuantidade(1);
      setObservacao('');
      // Operação resolvida: o banner de pendência precisa sair, senão continua
      // aparecendo mesmo depois de a movimentação ter sido gravada com sucesso.
      clearPendingMovement();
      navigateTo('history');
    } else {
      setErrorMsg(res.message || 'Falha ao reenviar movimentação.');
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

      {/* BANNER DE OPERAÇÃO PENDENTE OU CONFLITO DE INTEGRIDADE */}
      {isPending && (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            backgroundColor: pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '#7f1d1d' : '#451a03',
            border: `2px solid ${pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '#ef4444' : '#b45309'}`,
            borderRadius: 'var(--radius-md)',
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
            <span style={{ fontSize: '1.25rem', flexShrink: 0 }}>
              {pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '🚫' : '⚠️'}
            </span>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontWeight: 700,
                  color: pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '#fca5a5' : '#fbbf24',
                  marginBottom: '0.35rem',
                }}
              >
                {pendingMovement.status === 'IDEMPOTENCY_CONFLICT'
                  ? 'Bloqueio Crítico: Conflito de Idempotência'
                  : 'Operação Pendente — Resultado Desconhecido'}
              </div>
              <div
                style={{
                  fontSize: '0.82rem',
                  color: pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '#fecaca' : '#fcd34d',
                  marginBottom: '0.5rem',
                }}
              >
                {pendingMovement.status === 'IDEMPOTENCY_CONFLICT'
                  ? 'Este identificador de requisição já foi gravado no servidor com produto, tipo, quantidade ou observação diferentes. O formulário está bloqueado para proteger a integridade do livro contábil. Acesse o Histórico para verificar a movimentação original gravada.'
                  : 'Uma movimentação foi enviada ao servidor, mas a resposta não chegou ao navegador (possível falha de rede ou timeout). O servidor pode já ter gravado os dados.'}
              </div>
              <div
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.75rem',
                  color: pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '#fca5a5' : '#fbbf24',
                  backgroundColor: 'rgba(0,0,0,0.3)',
                  padding: '0.4rem 0.6rem',
                  borderRadius: 'var(--radius-sm)',
                  marginBottom: '0.6rem',
                  wordBreak: 'break-all',
                }}
              >
                request_id: <strong>{pendingMovement.payload.request_id}</strong>
              </div>
              {pendingMovement.errorMessage && (
                <div
                  style={{
                    fontSize: '0.78rem',
                    color: pendingMovement.status === 'IDEMPOTENCY_CONFLICT' ? '#fed7aa' : '#fed7aa',
                    marginBottom: '0.75rem',
                  }}
                >
                  {pendingMovement.errorMessage}
                </div>
              )}
              {pendingMovement.status !== 'IDEMPOTENCY_CONFLICT' && (
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={isActionLoading}
                    onClick={handleRetry}
                  >
                    🔄 Reenviar Operação (mesmo request_id)
                  </Button>
                </div>
              )}
              {pendingMovement.status === 'IDEMPOTENCY_CONFLICT' && (
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigateTo('history')}
                  >
                    📜 Ver Histórico de Movimentações
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isActionLoading}
                    onClick={() => clearPendingMovement()}
                    style={{ color: '#fca5a5', borderColor: '#b91c1c' }}
                  >
                    🔓 Reconciliar e Liberar Formulário
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Formulário Principal */}
      <div
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          border: `1px solid ${isPending ? '#b45309' : 'var(--color-border)'}`,
          borderRadius: 'var(--radius-lg)',
          padding: '1.75rem',
          opacity: isPending ? 0.75 : 1,
        }}
      >
        {isPending && (
          <div
            style={{
              fontSize: '0.8rem',
              color: '#fbbf24',
              marginBottom: '1rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
            }}
          >
            🔒 <strong>Formulário bloqueado</strong> — campos preservados da operação pendente.
            Reenvie ou descarte antes de registrar uma nova movimentação.
          </div>
        )}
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
            onChange={(e) => !isPending && setQuantidade(parseInt(e.target.value, 10) || 0)}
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
            onChange={(e) => !isPending && setObservacao(e.target.value)}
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

          {/* Botões de Submissão — ocultar quando operação pendente (os botões ficam no banner) */}
          {!isPending && (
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
          )}
        </form>
      </div>
    </div>
  );
};
