// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/components/Products/ProductFormModal.tsx
// Formulário modal para cadastro e edição de produtos, com seletor de tamanhos.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect } from 'react';
import type { Category, CreateProductPayload, Product, ShirtSize, UpdateProductPayload } from '../../types';
import { COMPANY_CONFIG } from '../../config/company.config';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  productToEdit?: Product | null;
  onSubmitCreate: (payload: CreateProductPayload) => Promise<boolean>;
  onSubmitEdit: (id: string, payload: UpdateProductPayload) => Promise<boolean>;
  /** Cria uma categoria nova e devolve true quando deu certo. */
  onCreateCategory?: (nome: string) => Promise<boolean>;
  isLoading?: boolean;
}

const SHIRT_SIZES: ShirtSize[] = ['P', 'M', 'G', 'GG', 'XG'];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  categories,
  productToEdit,
  onSubmitCreate,
  onSubmitEdit,
  isLoading = false,
  onCreateCategory,
}) => {
  const isEditing = Boolean(productToEdit);

  // Form states
  const [nome, setNome] = useState('');
  const [categoriaId, setCategoriaId] = useState('');
  const [tamanho, setTamanho] = useState<ShirtSize | ''>('');
  const [unidade, setUnidade] = useState(COMPANY_CONFIG.defaults.unit);
  const [estoqueInicial, setEstoqueInicial] = useState<number>(0);
  const [estoqueMinimo, setEstoqueMinimo] = useState<number>(COMPANY_CONFIG.defaults.minStock);
  const [preco, setPreco] = useState<number>(0);
  const [mostrarNovaCategoria, setMostrarNovaCategoria] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState('');
  const [salvandoCategoria, setSalvandoCategoria] = useState(false);

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Reset or populate fields when opening or changing productToEdit
  useEffect(() => {
    if (!isOpen) {
      setErrors({});
      return;
    }

    if (productToEdit) {
      setNome(productToEdit.nome);
      setCategoriaId(productToEdit.categoria_id);
      setTamanho(productToEdit.tamanho as ShirtSize || '');
      setUnidade(productToEdit.unidade || COMPANY_CONFIG.defaults.unit);
      setEstoqueMinimo(productToEdit.estoque_minimo);
      setPreco(productToEdit.preco || 0);
      setEstoqueInicial(0); // Não editável diretamente
    } else {
      setNome('');
      const firstCat = categories[0]?.categoria_id || '';
      setCategoriaId(firstCat);
      setTamanho(firstCat && isShirtCategory(firstCat) ? 'M' : '');
      setUnidade(COMPANY_CONFIG.defaults.unit);
      setEstoqueInicial(0);
      setEstoqueMinimo(COMPANY_CONFIG.defaults.minStock);
    }
    setErrors({});
  }, [isOpen, productToEdit, categories]);

  function isShirtCategory(catId: string): boolean {
    const cat = categories.find((c) => c.categoria_id === catId);
    return Boolean(cat && (cat.exige_tamanho || cat.nome.toLowerCase() === 'camisetas'));
  }

  const selectedCategoryRequiresSize = isShirtCategory(categoriaId);

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newCatId = e.target.value;
    setCategoriaId(newCatId);
    if (isShirtCategory(newCatId)) {
      if (!tamanho) setTamanho('M');
    } else {
      setTamanho('');
    }
  };

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!nome.trim()) {
      errs.nome = 'O nome do produto é obrigatório.';
    }

    if (!categoriaId) {
      errs.categoriaId = 'Selecione uma categoria válida.';
    }

    if (selectedCategoryRequiresSize && !tamanho) {
      errs.tamanho = 'Para Camisetas, o tamanho é obrigatório (P, M, G, GG, XG).';
    }

    if (!isEditing) {
      if (estoqueInicial < 0 || !Number.isInteger(Number(estoqueInicial))) {
        errs.estoqueInicial = 'O estoque inicial deve ser um número inteiro maior ou igual a zero.';
      }
    }

    if (estoqueMinimo < 0 || !Number.isInteger(Number(estoqueMinimo))) {
      errs.estoqueMinimo = 'O estoque mínimo deve ser um número inteiro maior ou igual a zero.';
    }

    if (preco < 0 || Number.isNaN(Number(preco))) {
      errs.preco = 'O preço deve ser um valor maior ou igual a zero.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCriarCategoria = async () => {
    const nome = novaCategoriaNome.trim();
    if (!nome || !onCreateCategory) return;
    setSalvandoCategoria(true);
    const ok = await onCreateCategory(nome);
    setSalvandoCategoria(false);
    if (ok) {
      setNovaCategoriaNome('');
      setMostrarNovaCategoria(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    if (isEditing && productToEdit) {
      const payload: UpdateProductPayload = {
        nome: nome.trim(),
        categoria_id: categoriaId,
        tamanho: selectedCategoryRequiresSize ? tamanho : '',
        unidade: unidade.trim() || COMPANY_CONFIG.defaults.unit,
        estoque_minimo: Number(estoqueMinimo),
      };
      const ok = await onSubmitEdit(productToEdit.produto_id, payload);
      if (ok) onClose();
    } else {
      const payload: CreateProductPayload = {
        nome: nome.trim(),
        categoria_id: categoriaId,
        tamanho: selectedCategoryRequiresSize ? tamanho : '',
        unidade: unidade.trim() || COMPANY_CONFIG.defaults.unit,
        estoque_inicial: Number(estoqueInicial),
        estoque_minimo: Number(estoqueMinimo),
        preco: Number(preco) || 0,
      };
      const ok = await onSubmitCreate(payload);
      if (ok) onClose();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar Produto' : 'Novo Produto'}
      maxWidth={520}
    >
      <form onSubmit={handleSubmit} noValidate>
        {/* Nome do Produto */}
        <Input
          label="Nome do Produto *"
          placeholder="Ex: Camiseta Caveira Rock Clássico, Cerveja IPA..."
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          error={errors.nome}
          disabled={isLoading}
          autoFocus
        />

        {/* Categoria */}
        <Select
          label="Categoria *"
          value={categoriaId}
          onChange={handleCategoryChange}
          options={categories.map((c) => ({
            value: c.categoria_id,
            label: c.nome,
          }))}
          error={errors.categoriaId}
          disabled={isLoading}
        />

        {/* Cadastro rápido de categoria, sem sair do formulário */}
        <div style={{ marginTop: '-0.5rem', marginBottom: '1rem' }}>
          {!mostrarNovaCategoria ? (
            <button
              type="button"
              onClick={() => setMostrarNovaCategoria(true)}
              disabled={isLoading}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--color-accent-light)',
                cursor: 'pointer',
                fontSize: '0.8rem',
                padding: 0,
              }}
            >
              ➕ Nova categoria
            </button>
          ) : (
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                type="text"
                autoFocus
                value={novaCategoriaNome}
                onChange={(e) => setNovaCategoriaNome(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCriarCategoria();
                  }
                  if (e.key === 'Escape') setMostrarNovaCategoria(false);
                }}
                placeholder="Nome da categoria"
                maxLength={40}
                style={{
                  flex: '1 1 180px',
                  padding: '0.45rem 0.6rem',
                  backgroundColor: 'var(--color-bg-elevated)',
                  color: 'var(--color-text-primary)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '0.85rem',
                }}
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCriarCategoria}
                disabled={salvandoCategoria || !novaCategoriaNome.trim()}
              >
                {salvandoCategoria ? 'Salvando...' : 'Criar'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMostrarNovaCategoria(false);
                  setNovaCategoriaNome('');
                }}
              >
                Cancelar
              </Button>
            </div>
          )}
        </div>

        {/* Seletor de Tamanho: Exibido EXCLUSIVAMENTE para a categoria Camisetas */}
        {selectedCategoryRequiresSize && (
          <div style={{ marginBottom: '1rem' }}>
            <label
              style={{
                display: 'block',
                fontSize: '0.85rem',
                fontWeight: 600,
                color: errors.tamanho ? 'var(--color-danger)' : 'var(--color-accent-light)',
                marginBottom: '0.4rem',
              }}
            >
              Tamanho da Camiseta *
            </label>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {SHIRT_SIZES.map((size) => {
                const isSelected = tamanho === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setTamanho(size)}
                    disabled={isLoading}
                    style={{
                      flex: 1,
                      minWidth: '54px',
                      padding: '0.55rem 0.5rem',
                      borderRadius: 'var(--radius-md)',
                      border: isSelected
                        ? '2px solid var(--color-accent)'
                        : '1px solid var(--color-border)',
                      backgroundColor: isSelected
                        ? 'var(--color-accent)'
                        : 'var(--color-bg-elevated)',
                      color: isSelected ? '#ffffff' : 'var(--color-text-primary)',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      cursor: isLoading ? 'not-allowed' : 'pointer',
                      transition: 'all var(--transition-fast)',
                    }}
                  >
                    {size}
                  </button>
                );
              })}
            </div>

            {errors.tamanho ? (
              <span style={{ fontSize: '0.75rem', color: 'var(--color-danger)', marginTop: '0.25rem', display: 'block' }}>
                {errors.tamanho}
              </span>
            ) : (
              <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', marginTop: '0.25rem', display: 'block' }}>
                Variação obrigatória para a categoria Camisetas
              </span>
            )}
          </div>
        )}

        {/* Unidade de Medida */}
        <Input
          label="Unidade de Medida"
          placeholder="Ex: unidade, garrafa, lata..."
          value={unidade}
          onChange={(e) => setUnidade(e.target.value)}
          disabled={isLoading}
          helperText="Ex: unidade, lata, garrafa, pacote."
        />

        <div style={{ display: 'grid', gridTemplateColumns: isEditing ? '1fr' : '1fr 1fr', gap: '1rem' }}>
          {/* Estoque Inicial (apenas no cadastro) */}
          {!isEditing && (
            <Input
              label="Estoque Inicial"
              type="number"
              min="0"
              step="1"
              value={estoqueInicial}
              onChange={(e) => setEstoqueInicial(parseInt(e.target.value, 10) || 0)}
              error={errors.estoqueInicial}
              disabled={isLoading}
              helperText="Estoque na criação. Reposições depois: aba Movimentações."
            />
          )}

          {/* Estoque Mínimo para Alerta */}
          <Input
            label="Estoque Mínimo *"
            type="number"
            min="0"
            step="1"
            value={estoqueMinimo}
            onChange={(e) => setEstoqueMinimo(parseInt(e.target.value, 10) || 0)}
            error={errors.estoqueMinimo}
            disabled={isLoading}
            helperText="Gera alerta de reposição."
          />

          {/* Preço unitário: alimenta o valor vendido na aba Vendas */}
          <Input
            label="Preço Unitário (R$)"
            type="number"
            min="0"
            step="0.01"
            value={preco}
            onChange={(e) => setPreco(parseFloat(e.target.value) || 0)}
            error={errors.preco}
            disabled={isLoading}
            helperText="Usado para calcular o valor vendido na aba Vendas."
          />
        </div>

        {/* Botões de Ação */}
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
            onClick={onClose}
            disabled={isLoading}
          >
            Cancelar
          </Button>

          <Button
            type="submit"
            variant="primary"
            isLoading={isLoading}
          >
            {isEditing ? 'Salvar Alterações' : 'Cadastrar Produto'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
