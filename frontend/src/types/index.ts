// ─────────────────────────────────────────────────────────────────────────────
// Tipos de Domínio do Kabum Stock
// Protótipo acadêmico · Atividade Extensionista II (ADS)
// ─────────────────────────────────────────────────────────────────────────────

// ─── Navegação por Estado Local ───────────────────────────────────────────────

/** Páginas da aplicação controladas via estado local (sem biblioteca de rotas) */
export type AppPage =
  | 'loading'
  | 'dashboard'
  | 'products'
  | 'movements'
  | 'history'
  | 'settings';

// ─── Categorias ───────────────────────────────────────────────────────────────

/** Tamanhos permitidos para a categoria Camisetas */
export type ShirtSize = 'P' | 'M' | 'G' | 'GG' | 'XG';

/** Nomes oficiais das 6 categorias do sistema */
export type CategoryName =
  | 'Camisetas'
  | 'Vestuário geral'
  | 'Acessórios'
  | 'Cerveja'
  | 'Refrigerante'
  | 'Água';

export interface Category {
  categoria_id: string;
  nome: CategoryName | string;
  /** TRUE apenas para Camisetas no MVP */
  exige_tamanho: boolean;
  /** Lista de variações permitidas (ex.: ['P', 'M', 'G', 'GG', 'XG']) */
  tamanhos_permitidos: ShirtSize[] | string[];
  ativo: boolean;
  criado_em: string; // ISO 8601
}

// ─── Produtos ─────────────────────────────────────────────────────────────────

export interface Product {
  produto_id: string;
  nome: string;
  categoria_id: string;
  categoria_nome: string;
  /**
   * Variação de tamanho. Preenchido obrigatoriamente para Camisetas.
   * Vazio ('') para as demais categorias no MVP.
   */
  tamanho: ShirtSize | string;
  unidade: string;
  /**
   * Saldo disponível derivado matematicamente do somatório das movimentações:
   * Saldo = (Entradas + Entradas Iniciais) - Saídas + Ajustes.
   * Não é gravado como valor estático independente na aba Produtos.
   */
  saldo_disponivel: number;
  /** Nível de alerta para estoque baixo */
  estoque_minimo: number;
  /** Preço unitário de venda, em reais. Usado no valor vendido da aba Vendas. */
  preco: number;
  ativo: boolean;
  criado_em: string;   // ISO 8601
  atualizado_em: string; // ISO 8601
}

// ─── Movimentações de Estoque ─────────────────────────────────────────────────

export type MovementType =
  | 'ENTRADA_INICIAL'
  | 'ENTRADA'
  | 'SAIDA'
  | 'AJUSTE_POSITIVO'
  | 'AJUSTE_NEGATIVO'
  | 'AJUSTE';

export interface Movement {
  movimentacao_id: string;
  /**
   * Identificador único gerado pelo frontend no momento do envio.
   * Validado no backend dentro da região crítica do lock para garantir idempotência.
   */
  request_id: string;
  data_hora: string; // ISO 8601
  produto_id: string;
  produto_nome: string;
  categoria_nome: string;
  tamanho: string;
  tipo: MovementType;
  /** Quantidade movimentada (inteiro positivo) */
  quantidade: number;
  saldo_anterior: number;
  saldo_resultante: number;
  /**
   * Número sequencial monotônico crescente atribuído sob LockService na gravação.
   * Utilizado como critério determinístico de ordenação cronológica real.
   * Substitui o desempate por movimentacao_id (UUID aleatório).
   */
  ordem_registro: number;
  /** E-mail da conta Google conectada, quando disponível */
  responsavel?: string;
  observacao?: string;
}

// ─── Operação Pendente (Idempotência após Timeout) ────────────────────────────

export type PendingMovementStatus = 'DISPATCHING' | 'TIMEOUT_UNKNOWN' | 'IDEMPOTENCY_CONFLICT';

/**
 * Representa uma movimentação cujo resultado é desconhecido (timeout/falha de rede)
 * ou que se encontra em trânsito com persistência prévia no sessionStorage.
 * Enquanto existir, o frontend deve bloquear edição do formulário e reutilizar
 * o mesmo request_id + payload em qualquer nova tentativa.
 */
export interface PendingMovement {
  /** Payload exato enviado — imutável enquanto a operação estiver pendente. */
  payload: RegisterMovementPayload;
  /** Timestamp ISO da criação e persistência pré-voo no sessionStorage. */
  createdAt: string;
  /** Timestamp ISO da primeira tentativa malsucedida ou timeout. */
  failedAt?: string;
  /** Status da pendência de envio. */
  status: PendingMovementStatus;
  /** Mensagem de erro para exibição no banner de alerta. */
  errorMessage: string;
}

// ─── Resultados de Operações e Backup ─────────────────────────────────────────

export type BackupStatus = 'OK' | 'FAILED' | 'SKIPPED';

/**
 * Resposta padronizada para operações de escrita.
 * A gravação na planilha é a fonte principal da verdade.
 * `backupStatus` indica de forma independente o status do backup no Drive.
 */
export interface OperationResult<T = void> {
  success: boolean;
  data?: T;
  message?: string;
  /** Código de erro estruturado para diferenciação de conflitos (ex: IDEMPOTENCY_CONFLICT) */
  code?: 'IDEMPOTENCY_CONFLICT' | 'VALIDATION_ERROR' | string;
  backupStatus?: BackupStatus;
  backupMessage?: string;
}

// ─── Indicadores do Dashboard ─────────────────────────────────────────────────

export interface DashboardStats {
  /** Total de produtos ativos no cadastro */
  totalActiveProducts: number;
  /** Somatório de todas as unidades físicas disponíveis no estoque */
  totalStockUnits: number;
  /** Quantidade de produtos com saldo_disponivel <= estoque_minimo */
  lowStockCount: number;
  /** Lista das movimentações mais recentes para resumo visual */
  recentMovements: Movement[];
}

// ─── Configuração e Metadados do Ambiente ──────────────────────────────────────

export interface AppConfig {
  spreadsheetId: string;
  spreadsheetName: string;
  backupFileId: string;
  folderId?: string;
  schemaVersion: string;
  initializedAt: string;  // ISO 8601
  lastBackupAt: string;   // ISO 8601 | ''
  userEmail: string;      // E-mail da conta Google ou "Conta Google Conectada"
  companyName: string;
}

// ─── Payloads de Entrada ──────────────────────────────────────────────────────

export interface CreateProductPayload {
  nome: string;
  categoria_id: string;
  tamanho: ShirtSize | '';
  unidade: string;
  estoque_inicial: number;
  estoque_minimo: number;
  preco?: number;
}

export interface CreateCategoryPayload {
  nome: string;
  /** Variações permitidas separadas por | (ex.: P|M|G). Vazio = sem tamanho. */
  variacoes?: string;
}

export interface UpdateProductPayload {
  nome?: string;
  categoria_id?: string;
  tamanho?: ShirtSize | '';
  unidade?: string;
  estoque_minimo?: number;
  preco?: number;
}

export interface RegisterMovementPayload {
  request_id: string;
  produto_id: string;
  tipo: MovementType;
  quantidade: number;
  observacao?: string;
}

export interface MovementFilters {
  produto_id?: string;
  tipo?: MovementType;
  data_inicio?: string;
  data_fim?: string;
}
