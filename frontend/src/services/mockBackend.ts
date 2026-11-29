// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/services/mockBackend.ts
// Implementação em memória de IBackend para desenvolvimento e testes locais.
//
// Regras obrigatórias:
// 1. Armazenamento 100% em memória (SEM localStorage/sessionStorage).
// 2. Categorias carregadas a partir de company.config.ts.
// 3. Regras de saldo estritas: Saldo = Entradas - Saídas + Ajustes.
// 4. Bloqueio absoluto de saída maior que o saldo e bloqueio de estoque negativo.
// 5. Idempotência por request_id.
// 6. Simulação de latência artificial configurável.
// ─────────────────────────────────────────────────────────────────────────────

import type { IBackend } from './backend.ts';
import { COMPANY_CONFIG } from '../config/company.config.ts';
import type {
  AppConfig,
  BackupStatus,
  Category,
  CreateCategoryPayload,
  CreateProductPayload,
  DashboardStats,
  Movement,
  MovementFilters,
  OperationResult,
  Product,
  RegisterMovementPayload,
  ShirtSize,
  UpdateProductPayload,
} from '../types/index.ts';

/** Simula latência de rede/Apps Script */
const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export class MockBackend implements IBackend {
  private categories: Category[] = [];
  private products: Product[] = [];
  private movements: Movement[] = [];
  private config: AppConfig;
  private latencyMs: number;
  private simulateBackupFailures: boolean = false;
  /**
   * Contador monotônico de ordem_registro.
   * Inicializado com 6 para refletir as 6 movimentações de seed (ordens 1–6).
   * CORREÇÃO 2: substitui o desempate por movimentacao_id (UUID aleatório).
   */
  private lastOrdemRegistro: number = 0;
  /** Watermark da última ordem de movimentação contemplada com sucesso no backup. */
  private lastBackupOrdemRegistro: number = 0;
  private backupFileExists: boolean = true;
  private backupFileTrashed: boolean = false;
  private simulateTimeout: boolean = false;

  constructor(latencyMs: number = 250) {
    this.latencyMs = latencyMs;
    this.config = {
      spreadsheetId: 'MOCK_SPREADSHEET_ID_LOCAL',
      spreadsheetName: 'Kabum Stock - Banco de Dados (MOCK LOCAL)',
      backupFileId: 'MOCK_BACKUP_FILE_ID_LOCAL',
      folderId: 'MOCK_FOLDER_ID_LOCAL',
      schemaVersion: '1.0.0',
      initializedAt: new Date().toISOString(),
      lastBackupAt: new Date().toISOString(),
      userEmail: 'dev.local@kabumstock.com',
      companyName: COMPANY_CONFIG.companyName,
    };

    this.initializeDefaultData();
  }

  /**
   * Popula dados iniciais simulados em memória baseados no company.config.ts.
   */
  private initializeDefaultData(): void {
    const now = new Date().toISOString();

    // 1. Categorias do company.config.ts
    this.categories = COMPANY_CONFIG.initialCategories.map((cat, index) => ({
      categoria_id: `CAT-${String(index + 1).padStart(3, '0')}`,
      nome: cat.nome,
      exige_tamanho: cat.exige_tamanho,
      tamanhos_permitidos: cat.tamanhos_permitidos as ShirtSize[],
      ativo: true,
      criado_em: now,
    }));

    const catCamisetas = this.categories.find((c) => c.nome === 'Camisetas')!;
    const catCerveja = this.categories.find((c) => c.nome === 'Cerveja')!;
    const catAcessorios = this.categories.find((c) => c.nome === 'Acessórios')!;
    const catAgua = this.categories.find((c) => c.nome === 'Água')!;

    // 2. Produtos iniciais simulados (sem saldo fixo; saldo calculado pelas movimentações)
    const baseProducts: Omit<Product, 'saldo_disponivel'>[] = [
      {
        produto_id: 'PRD-001',
        nome: 'Camiseta Caveira Rock Clássico',
        categoria_id: catCamisetas.categoria_id,
        categoria_nome: catCamisetas.nome,
        tamanho: 'M',
        unidade: 'unidade',
        estoque_minimo: 5,
        preco: 89.9,
        ativo: true,
        criado_em: now,
        atualizado_em: now,
      },
      {
        produto_id: 'PRD-002',
        nome: 'Camiseta Caveira Rock Clássico',
        categoria_id: catCamisetas.categoria_id,
        categoria_nome: catCamisetas.nome,
        tamanho: 'G',
        unidade: 'unidade',
        estoque_minimo: 5,
        preco: 89.9,
        ativo: true,
        criado_em: now,
        atualizado_em: now,
      },
      {
        produto_id: 'PRD-003',
        nome: 'Cerveja IPA Artesanal 500ml',
        categoria_id: catCerveja.categoria_id,
        categoria_nome: catCerveja.nome,
        tamanho: '',
        unidade: 'garrafa',
        estoque_minimo: 10,
        preco: 18.5,
        ativo: true,
        criado_em: now,
        atualizado_em: now,
      },
      {
        produto_id: 'PRD-004',
        nome: 'Palheta Kabum Stock',
        categoria_id: catAcessorios.categoria_id,
        categoria_nome: catAcessorios.nome,
        tamanho: '',
        unidade: 'unidade',
        estoque_minimo: 15,
        preco: 7.0,
        ativo: true,
        criado_em: now,
        atualizado_em: now,
      },
      {
        produto_id: 'PRD-005',
        nome: 'Água Mineral sem Gás 500ml',
        categoria_id: catAgua.categoria_id,
        categoria_nome: catAgua.nome,
        tamanho: '',
        unidade: 'garrafa',
        estoque_minimo: 8,
        preco: 4.0,
        ativo: true,
        criado_em: now,
        atualizado_em: now,
      },
    ];

    // 3. Movimentações iniciais que dão origem aos saldos
    this.movements = [
      {
        movimentacao_id: 'MOV-001',
        request_id: 'REQ-INIT-001',
        data_hora: now,
        produto_id: 'PRD-001',
        produto_nome: 'Camiseta Caveira Rock Clássico',
        categoria_nome: 'Camisetas',
        tamanho: 'M',
        tipo: 'ENTRADA_INICIAL',
        quantidade: 15,
        saldo_anterior: 0,
        saldo_resultante: 15,
        ordem_registro: 1,
        responsavel: this.config.userEmail,
        observacao: 'Carga inicial de estoque (MOCK)',
      },
      {
        movimentacao_id: 'MOV-002',
        request_id: 'REQ-INIT-002',
        data_hora: now,
        produto_id: 'PRD-001',
        produto_nome: 'Camiseta Caveira Rock Clássico',
        categoria_nome: 'Camisetas',
        tamanho: 'M',
        tipo: 'SAIDA',
        quantidade: 3,
        saldo_anterior: 15,
        saldo_resultante: 12,
        ordem_registro: 2,
        responsavel: this.config.userEmail,
        observacao: 'Saída de teste (MOCK)',
      },
      {
        movimentacao_id: 'MOV-003',
        request_id: 'REQ-INIT-003',
        data_hora: now,
        produto_id: 'PRD-002',
        produto_nome: 'Camiseta Caveira Rock Clássico',
        categoria_nome: 'Camisetas',
        tamanho: 'G',
        tipo: 'ENTRADA_INICIAL',
        quantidade: 4, // Abaixo do mínimo de 5 -> Alerta de estoque baixo!
        saldo_anterior: 0,
        saldo_resultante: 4,
        ordem_registro: 3,
        responsavel: this.config.userEmail,
        observacao: 'Carga inicial (MOCK - Estoque Crítico)',
      },
      {
        movimentacao_id: 'MOV-004',
        request_id: 'REQ-INIT-004',
        data_hora: now,
        produto_id: 'PRD-003',
        produto_nome: 'Cerveja IPA Artesanal 500ml',
        categoria_nome: 'Cerveja',
        tamanho: '',
        tipo: 'ENTRADA_INICIAL',
        quantidade: 24,
        saldo_anterior: 0,
        saldo_resultante: 24,
        ordem_registro: 4,
        responsavel: this.config.userEmail,
        observacao: 'Lote 1 (MOCK)',
      },
      {
        movimentacao_id: 'MOV-005',
        request_id: 'REQ-INIT-005',
        data_hora: now,
        produto_id: 'PRD-004',
        produto_nome: 'Palheta Kabum Stock',
        categoria_nome: 'Acessórios',
        tamanho: '',
        tipo: 'ENTRADA_INICIAL',
        quantidade: 50,
        saldo_anterior: 0,
        saldo_resultante: 50,
        ordem_registro: 5,
        responsavel: this.config.userEmail,
        observacao: 'Pacote promocional (MOCK)',
      },
      {
        movimentacao_id: 'MOV-006',
        request_id: 'REQ-INIT-006',
        data_hora: now,
        produto_id: 'PRD-005',
        produto_nome: 'Água Mineral sem Gás 500ml',
        categoria_nome: 'Água',
        tamanho: '',
        tipo: 'ENTRADA_INICIAL',
        quantidade: 3, // Abaixo do mínimo de 8 -> Alerta de estoque baixo!
        saldo_anterior: 0,
        saldo_resultante: 3,
        ordem_registro: 6,
        responsavel: this.config.userEmail,
        observacao: 'Carga inicial (MOCK - Estoque Crítico)',
      },
    ];
    this.lastOrdemRegistro = 6;
    this.lastBackupOrdemRegistro = 6;
    this.backupFileExists = true;
    this.backupFileTrashed = false;
    this.simulateTimeout = false;

    // Montar os produtos com seus saldos dinamicamente calculados
    this.products = baseProducts.map((p) => ({
      ...p,
      saldo_disponivel: this.calculateCurrentStock(p.produto_id),
    }));
  }

  /**
   * Calcula o saldo atual de um produto somando as movimentações registradas:
   * Saldo = (Entradas + Entradas Iniciais) - Saídas + Ajustes.
   */
  private calculateCurrentStock(productId: string): number {
    return this.movements
      .filter((m) => m.produto_id === productId)
      .reduce((acc, curr) => {
        switch (curr.tipo) {
          case 'ENTRADA_INICIAL':
          case 'ENTRADA':
          case 'AJUSTE_POSITIVO':
          case 'AJUSTE':
            return acc + curr.quantidade;
          case 'SAIDA':
          case 'AJUSTE_NEGATIVO':
            return acc - curr.quantidade;
          default:
            return acc;
        }
      }, 0);
  }

  // ─── Métodos de IBackend ─────────────────────────────────────────────────────

  async initialize(): Promise<OperationResult<AppConfig>> {
    await delay(this.latencyMs);
    return {
      success: true,
      data: this.config,
      message: 'Ambiente MockBackend inicializado com sucesso.',
      backupStatus: 'OK',
    };
  }

  async getConfig(): Promise<AppConfig> {
    await delay(this.latencyMs);
    return { ...this.config };
  }

  async getCategories(): Promise<Category[]> {
    await delay(this.latencyMs);
    return this.categories.filter((c) => c.ativo);
  }

  async getProducts(): Promise<Product[]> {
    await delay(this.latencyMs);
    return this.products.map((p) => ({
      ...p,
      saldo_disponivel: this.calculateCurrentStock(p.produto_id),
    }));
  }

  async createProduct(payload: CreateProductPayload): Promise<OperationResult<Product>> {
    await delay(this.latencyMs);

    // 1. Validação de nome
    if (!payload.nome || payload.nome.trim().length === 0) {
      return {
        success: false,
        message: 'O nome do produto é obrigatório.',
      };
    }

    // 2. Validação da categoria
    const category = this.categories.find((c) => c.categoria_id === payload.categoria_id);
    if (!category || !category.ativo) {
      return {
        success: false,
        message: 'Categoria inválida ou inativa.',
      };
    }

    // 3. Regra de tamanho: obrigatório para Camisetas, vazio para as demais
    let finalTamanho = payload.tamanho || '';
    if (category.exige_tamanho) {
      const allowedSizes: ShirtSize[] = ['P', 'M', 'G', 'GG', 'XG'];
      if (!allowedSizes.includes(finalTamanho as ShirtSize)) {
        return {
          success: false,
          message: `Para a categoria Camisetas, o tamanho é obrigatório e deve ser um de: ${allowedSizes.join(', ')}.`,
        };
      }
    } else {
      finalTamanho = '';
    }

    // 4. Bloqueio de duplicidade: Nome + Categoria + Tamanho
    const isDuplicate = this.products.some(
      (p) =>
        p.ativo &&
        p.categoria_id === payload.categoria_id &&
        p.nome.trim().toLowerCase() === payload.nome.trim().toLowerCase() &&
        p.tamanho === finalTamanho
    );

    if (isDuplicate) {
      return {
        success: false,
        message: `Já existe um produto ativo com a mesma combinação de Nome, Categoria e Tamanho ("${payload.nome}" / "${finalTamanho}"). Para adicionar unidades a ele, registre uma ENTRADA na aba Movimentações.`,
      };
    }

    // 5. Validação de quantidades
    if (payload.estoque_inicial < 0 || payload.estoque_minimo < 0) {
      return {
        success: false,
        message: 'O estoque inicial e o estoque mínimo não podem ser negativos.',
      };
    }

    const now = new Date().toISOString();
    const newProductId = `PRD-${String(this.products.length + 1).padStart(3, '0')}`;

    const newProduct: Product = {
      produto_id: newProductId,
      nome: payload.nome.trim(),
      categoria_id: category.categoria_id,
      categoria_nome: category.nome,
      tamanho: finalTamanho,
      unidade: payload.unidade || COMPANY_CONFIG.defaults.unit,
      saldo_disponivel: payload.estoque_inicial,
      estoque_minimo: payload.estoque_minimo,
      preco: Math.max(0, Number(payload.preco) || 0),
      ativo: true,
      criado_em: now,
      atualizado_em: now,
    };

    this.products.push(newProduct);

    // 6. Se informado estoque_inicial > 0, registrar movimentação inicial atomicamente
    if (payload.estoque_inicial > 0) {
      const movementId = `MOV-${String(this.movements.length + 1).padStart(3, '0')}`;
      const maxExisting = this.movements.reduce((max, m) => Math.max(max, m.ordem_registro ?? 0), 0);
      const ordemRegistro = Math.max(this.lastOrdemRegistro, maxExisting) + 1;
      this.lastOrdemRegistro = ordemRegistro;

      this.movements.push({
        movimentacao_id: movementId,
        request_id: `REQ-INIT-${newProductId}`,
        data_hora: now,
        produto_id: newProductId,
        produto_nome: newProduct.nome,
        categoria_nome: newProduct.categoria_nome,
        tamanho: newProduct.tamanho,
        tipo: 'ENTRADA_INICIAL',
        quantidade: payload.estoque_inicial,
        saldo_anterior: 0,
        saldo_resultante: payload.estoque_inicial,
        ordem_registro: ordemRegistro,
        responsavel: this.config.userEmail,
        observacao: 'Estoque inicial registrado no cadastro do produto.',
      });
    }

    // 7. Simular atualização do backup
    this.config.lastBackupAt = now;
    const backupStatus = this.simulateBackupFailures ? 'FAILED' : 'OK';
    if (backupStatus === 'OK' && payload.estoque_inicial > 0) {
      this.lastBackupOrdemRegistro = this.lastOrdemRegistro;
    }

    return {
      success: true,
      data: newProduct,
      message: 'Produto cadastrado com sucesso.',
      backupStatus,
      backupMessage:
        backupStatus === 'FAILED'
          ? 'Produto salvo, mas a cópia de segurança no Drive falhou (Simulação MOCK).'
          : undefined,
    };
  }

  async reprocessarAbas(): Promise<OperationResult<null>> {
    await delay(this.latencyMs);
    return { success: true, data: null, message: 'Abas reprocessadas com sucesso.', backupStatus: 'OK' };
  }

  async consolidateDuplicates(): Promise<
    OperationResult<{ removidos: number; grupos: number; movimentacoes: number }>
  > {
    await delay(this.latencyMs);
    return {
      success: true,
      data: { removidos: 0, grupos: 0, movimentacoes: 0 },
      message: 'Nenhum produto duplicado encontrado.',
      backupStatus: 'OK',
    };
  }

  async reactivateProduct(produtoId: string): Promise<OperationResult<null>> {
    await delay(this.latencyMs);

    const alvo = this.products.find((p) => p.produto_id === produtoId);
    if (!alvo) return { success: false, message: 'Produto não encontrado.' };
    if (alvo.ativo) return { success: true, data: null, message: 'Este produto já está ativo.', backupStatus: 'OK' };

    const conflito = this.products.find(
      (p) =>
        p.produto_id !== produtoId &&
        p.ativo &&
        p.nome.trim().toLowerCase() === alvo.nome.trim().toLowerCase() &&
        p.categoria_id === alvo.categoria_id &&
        (p.tamanho || '') === (alvo.tamanho || '')
    );
    if (conflito) {
      return {
        success: false,
        message:
          'Já existe um produto ativo com este nome, categoria e tamanho. Use "Entrada de Estoque" nele.',
      };
    }

    alvo.ativo = true;
    alvo.atualizado_em = new Date().toISOString();

    return { success: true, data: null, message: 'Produto reativado com sucesso.', backupStatus: 'OK' };
  }

  async createCategory(payload: CreateCategoryPayload): Promise<OperationResult<Category>> {
    await delay(this.latencyMs);

    const nome = String(payload.nome || '').trim();
    if (!nome) {
      return { success: false, message: 'O nome da categoria é obrigatório.' };
    }

    const existente = this.categories.find(
      (c) => c.nome.trim().toLowerCase() === nome.toLowerCase()
    );
    if (existente) {
      return { success: true, data: existente, message: 'Categoria já existente.', backupStatus: 'OK' };
    }

    const variacoes = String(payload.variacoes || '').trim();
    const categoria: Category = {
      categoria_id: `CAT-${String(this.categories.length + 1).padStart(3, '0')}`,
      nome,
      exige_tamanho: variacoes !== '',
      tamanhos_permitidos: variacoes ? (variacoes.split('|') as ShirtSize[]) : [],
      ativo: true,
      criado_em: new Date().toISOString(),
    };
    this.categories.push(categoria);

    return { success: true, data: categoria, message: 'Categoria criada com sucesso.', backupStatus: 'OK' };
  }

  async updateProduct(id: string, payload: UpdateProductPayload): Promise<OperationResult<Product>> {
    await delay(this.latencyMs);

    const product = this.products.find((p) => p.produto_id === id);
    if (!product) {
      return { success: false, message: 'Produto não encontrado.' };
    }

    if (payload.nome !== undefined && payload.nome.trim().length === 0) {
      return { success: false, message: 'O nome do produto não pode ser vazio.' };
    }

    if (payload.estoque_minimo !== undefined && payload.estoque_minimo < 0) {
      return { success: false, message: 'O estoque mínimo não pode ser negativo.' };
    }

    if (payload.nome !== undefined) product.nome = payload.nome.trim();
    if (payload.unidade !== undefined) product.unidade = payload.unidade.trim();
    if (payload.estoque_minimo !== undefined) product.estoque_minimo = payload.estoque_minimo;
    if (payload.preco !== undefined) product.preco = Math.max(0, Number(payload.preco) || 0);

    product.atualizado_em = new Date().toISOString();

    const backupStatus = this.simulateBackupFailures ? 'FAILED' : 'OK';
    return {
      success: true,
      data: {
        ...product,
        saldo_disponivel: this.calculateCurrentStock(product.produto_id),
      },
      message: 'Produto atualizado com sucesso.',
      backupStatus,
    };
  }

  async deactivateProduct(id: string): Promise<OperationResult> {
    await delay(this.latencyMs);

    const product = this.products.find((p) => p.produto_id === id);
    if (!product) {
      return { success: false, message: 'Produto não encontrado.' };
    }

    // Desativação lógica (status = false), preservando todo o histórico
    product.ativo = false;
    product.atualizado_em = new Date().toISOString();

    const backupStatus = this.simulateBackupFailures ? 'FAILED' : 'OK';
    return {
      success: true,
      message: `Produto "${product.nome}" desativado com sucesso. O histórico foi preservado.`,
      backupStatus,
    };
  }

  async getMovements(filters?: MovementFilters): Promise<Movement[]> {
    await delay(this.latencyMs);

    // Agrupar movimentações por produto para cálculo cronológico dos saldos
    const movementsByProduct = new Map<string, Movement[]>();
    for (const m of this.movements) {
      const list = movementsByProduct.get(m.produto_id) || [];
      list.push({ ...m });
      movementsByProduct.set(m.produto_id, list);
    }

    const calculatedList: Movement[] = [];

    for (const [, pMovements] of movementsByProduct.entries()) {
      // CORREÇÃO 2: Ordenação ascendente por ordem_registro (critério determinístico confiável).
      // Desempate por movimentacao_id apenas para compatibilidade com movimentações de seed sem ordem.
      pMovements.sort((a, b) => {
        const ordemA = a.ordem_registro ?? 0;
        const ordemB = b.ordem_registro ?? 0;
        if (ordemA !== ordemB) return ordemA - ordemB;
        return a.movimentacao_id.localeCompare(b.movimentacao_id);
      });

      let runningBalance = 0;
      for (const m of pMovements) {
        m.saldo_anterior = runningBalance;
        let delta = 0;
        switch (m.tipo) {
          case 'ENTRADA_INICIAL':
          case 'ENTRADA':
          case 'AJUSTE_POSITIVO':
          case 'AJUSTE':
            delta = m.quantidade;
            break;
          case 'SAIDA':
          case 'AJUSTE_NEGATIVO':
            delta = -m.quantidade;
            break;
        }
        m.saldo_resultante = m.saldo_anterior + delta;
        runningBalance = m.saldo_resultante;
        calculatedList.push(m);
      }
    }

    let list = calculatedList;

    if (filters?.produto_id) {
      list = list.filter((m) => m.produto_id === filters.produto_id);
    }
    if (filters?.tipo) {
      list = list.filter((m) => m.tipo === filters.tipo);
    }
    if (filters?.data_inicio) {
      const inicio = new Date(filters.data_inicio).getTime();
      list = list.filter((m) => new Date(m.data_hora).getTime() >= inicio);
    }
    if (filters?.data_fim) {
      const fim = new Date(filters.data_fim).getTime();
      list = list.filter((m) => new Date(m.data_hora).getTime() <= fim);
    }

    // Retorna em ordem decrescente de ordem_registro (mais recente primeiro).
    // Desempate por movimentacao_id desc para seeds sem ordem_registro.
    return list.sort((a, b) => {
      const ordemA = a.ordem_registro ?? 0;
      const ordemB = b.ordem_registro ?? 0;
      if (ordemA !== ordemB) return ordemB - ordemA;
      return b.movimentacao_id.localeCompare(a.movimentacao_id);
    });
  }

  async registerMovement(payload: RegisterMovementPayload): Promise<OperationResult<Movement>> {
    await delay(this.latencyMs);

    // 1. Idempotência: verificar se request_id já foi processado
    const existingMovement = this.movements.find((m) => m.request_id === payload.request_id);
    if (existingMovement) {
      const prevObs = String(existingMovement.observacao || '').trim();
      const newObs = String(payload.observacao || '').trim();

      // CORREÇÃO 1: Validação de integridade estrita (produto, tipo, quantidade e observação)
      if (
        existingMovement.produto_id !== payload.produto_id ||
        existingMovement.tipo !== payload.tipo ||
        existingMovement.quantidade !== payload.quantidade ||
        prevObs !== newObs
      ) {
        return {
          success: false,
          code: 'IDEMPOTENCY_CONFLICT',
          message:
            `Violação de integridade: o request_id "${payload.request_id}" já foi utilizado com parâmetros divergentes. ` +
            `Não é permitido reutilizar um request_id com produto, tipo, quantidade ou observação diferentes.`,
        };
      }

      // Verificação física simulada do backup
      const isFileHealthy = this.backupFileExists && !this.backupFileTrashed;
      const watermarkCovers = this.lastBackupOrdemRegistro >= (existingMovement.ordem_registro ?? 0);
      const isBackupHealthy = !this.simulateBackupFailures && isFileHealthy && watermarkCovers;

      let finalBackupStatus: BackupStatus = 'SKIPPED';
      let backupMessage: string | undefined = undefined;

      if (!isBackupHealthy) {
        if (this.simulateBackupFailures) {
          finalBackupStatus = 'FAILED';
          backupMessage = 'Backup pendente falhou durante o reprocessamento.';
        } else {
          this.backupFileExists = true;
          this.backupFileTrashed = false;
          this.lastBackupOrdemRegistro = Math.max(
            this.lastBackupOrdemRegistro,
            existingMovement.ordem_registro ?? 0
          );
          finalBackupStatus = 'OK';
        }
      }

      return {
        success: true,
        data: existingMovement,
        message: finalBackupStatus === 'OK'
          ? 'Movimentação já processada anteriormente; backup pendente sincronizado com sucesso.'
          : 'Movimentação já processada anteriormente (idempotência preservada).',
        backupStatus: finalBackupStatus,
        backupMessage,
      };
    }

    // Se simular timeout / perda de transporte no envio:
    if (this.simulateTimeout) {
      const maxExisting = this.movements.reduce((max, m) => Math.max(max, m.ordem_registro ?? 0), 0);
      const ordemRegistro = Math.max(this.lastOrdemRegistro, maxExisting) + 1;
      this.lastOrdemRegistro = ordemRegistro;

      const movementId = `MOV-${String(this.movements.length + 1).padStart(3, '0')}`;
      const timeoutMov: Movement = {
        movimentacao_id: movementId,
        request_id: payload.request_id,
        data_hora: new Date().toISOString(),
        produto_id: payload.produto_id,
        produto_nome: this.products.find((p) => p.produto_id === payload.produto_id)?.nome || '',
        categoria_nome: '',
        tamanho: '',
        tipo: payload.tipo,
        quantidade: payload.quantidade,
        saldo_anterior: this.calculateCurrentStock(payload.produto_id),
        saldo_resultante: this.calculateCurrentStock(payload.produto_id) + (payload.tipo === 'ENTRADA' ? payload.quantidade : -payload.quantidade),
        ordem_registro: ordemRegistro,
        responsavel: this.config.userEmail,
        observacao: payload.observacao?.trim() || '',
      };
      this.movements.push(timeoutMov);

      throw new Error('[GasAdapter] Tempo limite esgotado (30s) ao chamar "registerMovement". Verifique a conexão ou tente novamente.');
    }

    // 2. Validação de quantidade inteira positiva
    if (!Number.isInteger(payload.quantidade) || payload.quantidade <= 0) {
      return {
        success: false,
        message: 'A quantidade de movimentação deve ser um número inteiro maior que zero.',
      };
    }

    // 3. Localizar produto e checar se está ativo
    const product = this.products.find((p) => p.produto_id === payload.produto_id);
    if (!product) {
      return {
        success: false,
        message: 'Produto não encontrado.',
      };
    }
    if (!product.ativo) {
      return {
        success: false,
        message: 'Produtos inativos não podem receber movimentações de estoque.',
      };
    }

    // 4. Calcular saldo atual
    const currentStock = this.calculateCurrentStock(product.produto_id);

    // 5. REGRA MANDATÓRIA: Bloqueio de saída ou ajuste negativo maior que saldo disponível (Zero estoque negativo)
    if (payload.tipo === 'SAIDA' && payload.quantidade > currentStock) {
      return {
        success: false,
        message: `Operação recusada: a saída de ${payload.quantidade} unidade(s) é superior ao saldo disponível em estoque (${currentStock} unidade(s)).`,
      };
    }

    if (payload.tipo === 'AJUSTE_NEGATIVO' && payload.quantidade > currentStock) {
      return {
        success: false,
        message: `Operação recusada: o ajuste negativo de ${payload.quantidade} unidade(s) é superior ao saldo disponível em estoque (${currentStock} unidade(s)).`,
      };
    }

    let resultingStock = currentStock;
    if (payload.tipo === 'ENTRADA' || payload.tipo === 'ENTRADA_INICIAL' || payload.tipo === 'AJUSTE_POSITIVO') {
      resultingStock = currentStock + payload.quantidade;
    } else if (payload.tipo === 'SAIDA' || payload.tipo === 'AJUSTE_NEGATIVO') {
      resultingStock = currentStock - payload.quantidade;
    } else if (payload.tipo === 'AJUSTE') {
      resultingStock = currentStock + payload.quantidade;
      if (resultingStock < 0) {
        return {
          success: false,
          message: `Ajuste recusado: resultaria em estoque negativo (${resultingStock}).`,
        };
      }
    }

    const now = new Date().toISOString();
    const movementId = `MOV-${String(this.movements.length + 1).padStart(3, '0')}`;
    const maxExisting = this.movements.reduce((max, m) => Math.max(max, m.ordem_registro ?? 0), 0);
    const ordemRegistro = Math.max(this.lastOrdemRegistro, maxExisting) + 1;
    this.lastOrdemRegistro = ordemRegistro;

    const newMovement: Movement = {
      movimentacao_id: movementId,
      request_id: payload.request_id,
      data_hora: now,
      produto_id: product.produto_id,
      produto_nome: product.nome,
      categoria_nome: product.categoria_nome,
      tamanho: product.tamanho,
      tipo: payload.tipo,
      quantidade: payload.quantidade,
      saldo_anterior: currentStock,
      saldo_resultante: resultingStock,
      ordem_registro: ordemRegistro,
      responsavel: this.config.userEmail,
      observacao: payload.observacao?.trim() || '',
    };

    this.movements.push(newMovement);
    product.saldo_disponivel = resultingStock;
    product.atualizado_em = now;

    this.config.lastBackupAt = now;
    const backupStatus = this.simulateBackupFailures ? 'FAILED' : 'OK';
    if (backupStatus === 'OK') {
      this.lastBackupOrdemRegistro = ordemRegistro;
    }

    return {
      success: true,
      data: newMovement,
      message: `Movimentação de ${payload.tipo} de ${payload.quantidade} item(ns) registrada com sucesso.`,
      backupStatus,
      backupMessage:
        backupStatus === 'FAILED'
          ? 'Dados salvos, mas a cópia de segurança no Drive falhou (Simulação MOCK).'
          : undefined,
    };
  }

  async getDashboardStats(): Promise<DashboardStats> {
    await delay(this.latencyMs);

    const activeProducts = this.products.filter((p) => p.ativo);
    const totalActiveProducts = activeProducts.length;

    let totalStockUnits = 0;
    let lowStockCount = 0;

    for (const p of activeProducts) {
      const stock = this.calculateCurrentStock(p.produto_id);
      totalStockUnits += stock;
      if (stock <= p.estoque_minimo) {
        lowStockCount++;
      }
    }

    // 5 últimas movimentações
    const recentMovements = [...this.movements]
      .sort((a, b) => new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime())
      .slice(0, 5);

    return {
      totalActiveProducts,
      totalStockUnits,
      lowStockCount,
      recentMovements,
    };
  }

  async retryBackup(): Promise<OperationResult> {
    await delay(this.latencyMs);
    this.config.lastBackupAt = new Date().toISOString();
    return {
      success: true,
      message: 'Cópia de segurança no Google Drive atualizada com sucesso (Simulação MOCK).',
      backupStatus: 'OK',
    };
  }

  // ─── Métodos Auxiliares para Testes Automatizados ────────────────────────────

  setSimulateBackupFailure(fail: boolean): void {
    this.simulateBackupFailures = fail;
  }

  resetForTesting(): void {
    this.initializeDefaultData();
    this.simulateBackupFailures = false;
  }

  /**
   * Injeta movimentações diretamente na memória interna — para testes que precisam
   * simular uma gravação prévia (ex.: idempotência após timeout).
   * Atualiza lastOrdemRegistro se a nova movimentação tiver valor maior.
   */
  injectMovementForTesting(movement: Movement): void {
    this.movements.push(movement);
    if (movement.ordem_registro > this.lastOrdemRegistro) {
      this.lastOrdemRegistro = movement.ordem_registro;
    }
  }

  setSimulateBackupFile(exists: boolean, trashed: boolean): void {
    this.backupFileExists = exists;
    this.backupFileTrashed = trashed;
  }

  setSimulateTimeout(enabled: boolean): void {
    this.simulateTimeout = enabled;
  }

  getLastBackupOrdemRegistro(): number {
    return this.lastBackupOrdemRegistro;
  }

  setLastBackupOrdemRegistro(ordem: number): void {
    this.lastBackupOrdemRegistro = ordem;
  }

  getLastOrdemRegistro(): number {
    return this.lastOrdemRegistro;
  }
}
