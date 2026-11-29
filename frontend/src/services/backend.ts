// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/services/backend.ts
// Contrato abstrato de comunicação do backend (IBackend).
//
// Permite que qualquer componente ou hook do frontend consuma serviços
// sem saber se está rodando no Google Apps Script (produção/homologação)
// ou com o MockBackend (desenvolvimento local).
// ─────────────────────────────────────────────────────────────────────────────

import type {
  CreateCategoryPayload,
  AppConfig,
  Category,
  CreateProductPayload,
  DashboardStats,
  Movement,
  MovementFilters,
  OperationResult,
  Product,
  RegisterMovementPayload,
  UpdateProductPayload,
} from '../types';

export interface IBackend {
  /**
   * Inicializa o ambiente.
   * No Apps Script: verifica ScriptProperties, cria pasta, planilha, abas e backup se necessário.
   * No MockBackend: inicializa dados simulados em memória.
   */
  initialize(): Promise<OperationResult<AppConfig>>;

  /**
   * Obtém as configurações e metadados do ambiente atual.
   */
  getConfig(): Promise<AppConfig>;

  /**
   * Lista todas as categorias cadastradas e ativas.
   */
  getCategories(): Promise<Category[]>;
  createCategory(payload: CreateCategoryPayload): Promise<OperationResult<Category>>;
  reactivateProduct(produtoId: string): Promise<OperationResult<null>>;
  consolidateDuplicates(): Promise<OperationResult<{ removidos: number; grupos: number; movimentacoes: number }>>;
  reprocessarAbas(): Promise<OperationResult<null>>;

  /**
   * Lista todos os produtos cadastrados com seus saldos dinâmicos computados.
   */
  getProducts(): Promise<Product[]>;

  /**
   * Cadastra um novo produto ou variação de tamanho.
   * Se informado estoque_inicial > 0, registra a movimentação ENTRADA_INICIAL atomicamente.
   */
  createProduct(payload: CreateProductPayload): Promise<OperationResult<Product>>;

  /**
   * Atualiza dados cadastrais de um produto (nome, categoria, tamanho, estoque mínimo).
   */
  updateProduct(id: string, payload: UpdateProductPayload): Promise<OperationResult<Product>>;

  /**
   * Desativa logicamente um produto (status = INATIVO).
   * Nunca exclui o produto fisicamente para preservar o histórico.
   */
  deactivateProduct(id: string): Promise<OperationResult>;

  /**
   * Consulta o histórico de movimentações, com filtros opcionais.
   */
  getMovements(filters?: MovementFilters): Promise<Movement[]>;

  /**
   * Registra uma movimentação de estoque (ENTRADA, SAIDA, AJUSTE).
   * Valida saldo disponível, bloqueia estoque negativo e protege concorrência e idempotência.
   */
  registerMovement(payload: RegisterMovementPayload): Promise<OperationResult<Movement>>;

  /**
   * Obtém os indicadores calculados para o Dashboard.
   */
  getDashboardStats(): Promise<DashboardStats>;

  /**
   * Reprocessa a geração do arquivo backup.json caso a última tentativa tenha falhado.
   * Não reexecuta nenhuma movimentação.
   */
  retryBackup(): Promise<OperationResult>;
}
