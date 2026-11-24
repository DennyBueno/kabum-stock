// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Products/ConfirmDeactivateModal.tsx
// Modal de confirmação visual para desativação lógica de produtos.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import type { Product } from '../../types';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface ConfirmDeactivateModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onConfirm: (productId: string) => Promise<boolean>;
  isLoading?: boolean;
}

export const ConfirmDeactivateModal: React.FC<ConfirmDeactivateModalProps> = ({
  isOpen,
  onClose,
  product,
  onConfirm,
  isLoading = false,
}) => {
  if (!product) return null;

  const handleConfirm = async () => {
    const ok = await onConfirm(product.produto_id);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirmar Desativação"
      maxWidth={450}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
          <span style={{ fontSize: '1.75rem', lineHeight: 1 }}>⚠️</span>
          <div>
            <p style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-text-primary)' }}>
              Deseja realmente desativar o produto &quot;{product.nome}&quot;{product.tamanho ? ` (${product.tamanho})` : ''}?
            </p>
            <p style={{ fontSize: '0.825rem', color: 'var(--color-text-secondary)', marginTop: '0.35rem', lineHeight: 1.4 }}>
              Esta ação realiza uma <strong>desativação lógica</strong>. O produto deixará de aparecer para novas
              movimentações, mas todo o seu histórico contábil e de movimentações será <strong>100% preservado</strong>.
            </p>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--color-bg-elevated)',
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.825rem',
            color: 'var(--color-text-secondary)',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>Saldo Disponível Atual:</span>
          <span style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
            {product.saldo_disponivel} {product.unidade}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '0.75rem',
            marginTop: '0.5rem',
            paddingTop: '1rem',
            borderTop: '1px solid var(--color-border)',
          }}
        >
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={isLoading}
          >
            Cancelar
          </Button>

          <Button
            variant="danger"
            onClick={handleConfirm}
            isLoading={isLoading}
          >
            Confirmar Desativação
          </Button>
        </div>
      </div>
    </Modal>
  );
};
