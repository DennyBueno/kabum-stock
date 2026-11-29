// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/pages/ProductsPage.tsx
// Tela de listagem, pesquisa, filtros e gestão de produtos do Kabum Stock.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useMemo } from 'react';
import { useApp } from '../contexts/AppContext';
import type { CreateProductPayload, Product, UpdateProductPayload } from '../types';
import { ProductTable } from '../components/Products/ProductTable';
import { ProductFormModal } from '../components/Products/ProductFormModal';
import { ConfirmDeactivateModal } from '../components/Products/ConfirmDeactivateModal';
import { Button } from '../components/ui/Button';

export const ProductsPage: React.FC = () => {
  const {
    products,
    categories,
    createProduct,
    createCategory,
    reactivateProduct,
    updateProduct,
    deactivateProduct,
    isActionLoading,
    navigateTo,
  } = useApp();

  // Filtros de busca
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('TODAS');
  const [showInactive, setShowInactive] = useState(false);

  // Estados dos modais
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);

  const [isConfirmDeactivateOpen, setIsConfirmDeactivateOpen] = useState(false);
  const [productToDeactivate, setProductToDeactivate] = useState<Product | null>(null);

  // Filtro computado em memória
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Filtro de ativos vs inativos
      if (!showInactive && !p.ativo) return false;
      if (showInactive && p.ativo) return false;

      // Filtro de categoria
      if (selectedCategory !== 'TODAS' && p.categoria_id !== selectedCategory) {
        return false;
      }

      // Filtro de texto por nome ou ID
      if (searchTerm.trim()) {
        const term = searchTerm.trim().toLowerCase();
        const matchesName = p.nome.toLowerCase().includes(term);
        const matchesId = p.produto_id.toLowerCase().includes(term);
        const matchesSize = p.tamanho.toLowerCase().includes(term);
        if (!matchesName && !matchesId && !matchesSize) return false;
      }

      return true;
    });
  }, [products, searchTerm, selectedCategory, showInactive]);

  // Handlers para ações
  const handleOpenCreateModal = () => {
    setProductToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (product: Product) => {
    setProductToEdit(product);
    setIsFormModalOpen(true);
  };

  const handleOpenDeactivateModal = (product: Product) => {
    setProductToDeactivate(product);
    setIsConfirmDeactivateOpen(true);
  };

  const handleSubmitCreate = async (payload: CreateProductPayload): Promise<boolean> => {
    const res = await createProduct(payload);
    return res.success;
  };

  const handleSubmitEdit = async (id: string, payload: UpdateProductPayload): Promise<boolean> => {
    const res = await updateProduct(id, payload);
    return res.success;
  };

  const handleConfirmDeactivate = async (id: string): Promise<boolean> => {
    const res = await deactivateProduct(id);
    return res.success;
  };

  const activeCount = products.filter((p) => p.ativo).length;
  const lowStockCount = products.filter((p) => p.ativo && p.saldo_disponivel <= p.estoque_minimo).length;

  /**
   * Altera só o preço unitário, direto na tabela. Evita reabrir o modal a cada
   * mudança de valor ou promoção.
   */
  const handlePriceChange = async (produtoId: string, preco: number) => {
    await updateProduct(produtoId, { preco });
  };

  return (
    <div style={{ padding: '1.5rem', maxWidth: 1200, margin: '0 auto' }}>
      {/* Cabeçalho da Página */}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Catálogo de Produtos</h1>
            {lowStockCount > 0 && (
              <span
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
            Gerenciamento de produtos, variações de camisetas e níveis de estoque mínimo
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigateTo('dashboard')}
          >
            ← Painel Geral
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigateTo('movements')}
            icon={<span>🔄</span>}
          >
            Entrada de Estoque
          </Button>

          <Button
            variant="primary"
            onClick={handleOpenCreateModal}
            icon={<span>➕</span>}
          >
            Cadastrar Produto
          </Button>
        </div>
      </div>

      {/* Barra de Filtros e Pesquisa */}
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
        {/* Campo de Busca Textual */}
        <div style={{ flex: '1 1 280px', position: 'relative' }}>
          <input
            type="text"
            placeholder="Pesquisar por nome, tamanho ou ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.85rem 0.55rem 2.2rem',
              backgroundColor: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-text-primary)',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
          <span
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-text-muted)',
              fontSize: '0.9rem',
            }}
          >
            🔍
          </span>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              style={{
                position: 'absolute',
                right: '0.75rem',
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--color-text-muted)',
                cursor: 'pointer',
                fontSize: '0.85rem',
              }}
            >
              ✕
            </button>
          )}
        </div>

        {/* Filtro Dropdown por Categoria */}
        <div style={{ minWidth: '180px' }}>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.85rem',
              backgroundColor: 'var(--color-bg-elevated)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--color-text-primary)',
              fontSize: '0.875rem',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="TODAS">Todas as Categorias</option>
            {categories.map((c) => (
              <option key={c.categoria_id} value={c.categoria_id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>

        {/* Alternância Ativos / Inativos */}
        <div>
          <button
            onClick={() => setShowInactive(!showInactive)}
            style={{
              background: 'none',
              border: `1px solid ${showInactive ? 'var(--color-accent)' : 'var(--color-border)'}`,
              backgroundColor: showInactive ? 'rgba(124, 58, 237, 0.2)' : 'transparent',
              color: showInactive ? 'var(--color-accent-light)' : 'var(--color-text-secondary)',
              padding: '0.5rem 0.85rem',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.8rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {showInactive ? 'Visualizando Inativos' : 'Ver Inativos'}
          </button>
        </div>
      </div>

      {/* Contadores de exibição */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '0.8rem',
          color: 'var(--color-text-muted)',
          marginBottom: '0.75rem',
          padding: '0 0.25rem',
        }}
      >
        <span>
          Exibindo <strong>{filteredProducts.length}</strong> de <strong>{activeCount}</strong> produtos ativos
        </span>
        {searchTerm && (
          <span>
            Filtrado por: <em>&quot;{searchTerm}&quot;</em>
          </span>
        )}
      </div>

      {/* Tabela de Produtos */}
      <ProductTable
        products={filteredProducts}
        onEdit={handleOpenEditModal}
        onDeactivate={handleOpenDeactivateModal}
        onReactivate={async (p) => {
          await reactivateProduct(p.produto_id);
        }}
        onPriceChange={handlePriceChange}
      />

      {/* Modal de Criação / Edição */}
      <ProductFormModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        categories={categories}
        productToEdit={productToEdit}
        onSubmitCreate={handleSubmitCreate}
        onSubmitEdit={handleSubmitEdit}
        onCreateCategory={async (nome) => {
          const res = await createCategory({ nome });
          return res.success === true;
        }}
        isLoading={isActionLoading}
      />

      {/* Modal de Confirmação de Desativação */}
      <ConfirmDeactivateModal
        isOpen={isConfirmDeactivateOpen}
        onClose={() => setIsConfirmDeactivateOpen(false)}
        product={productToDeactivate}
        onConfirm={handleConfirmDeactivate}
        isLoading={isActionLoading}
      />
    </div>
  );
};
