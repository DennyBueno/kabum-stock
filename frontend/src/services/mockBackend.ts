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
  Category,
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
      userEmail: 'dev.local@kabumrockbar.com',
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
        ativo: true,
        criado_em: now,
        atualizado_em: now,
      },
      {
        produto_id: 'PRD-004',
        nome: 'Palheta Kabum Rock Bar',
        categoria_id: catAcessorios.categoria_id,
        categoria_nome: catAcessorios.nome,
        tamanho: '',
        unidade: 'unidade',
        estoque_minimo: 15,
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
        responsavel: this.config.userEmail,
        observacao: 'Lote 1 (MOCK)',
      },
      {
        movimentacao_id: 'MOV-005',
        request_id: 'REQ-INIT-005',
        data_hora: now,
        produto_id: 'PRD-004',
        produto_nome: 'Palheta Kabum Rock Bar',
        categoria_nome: 'Acessórios',
        tamanho: '',
        tipo: 'ENTRADA_INICIAL',
        quantidade: 50,
        saldo_anterior: 0,
        saldo_resultante: 50,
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
        responsavel: this.config.userEmail,
        observacao: 'Carga inicial (MOCK - Estoque Crítico)',
      },
    ];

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
        message: `Já existe um produto ativo com a mesma combinação de Nome, Categoria e Tamanho ("${payload.nome}" / "${finalTamanho}").`,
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
      ativo: true,
      criado_em: now,
      atualizado_em: now,
    };

    this.products.push(newProduct);

    // 6. Se informado estoque_inicial > 0, registrar movimentação inicial atomicamente
    if (payload.estoque_inicial > 0) {
      const movementId = `MOV-${String(this.movements.length + 1).padStart(3, '0')}`;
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
        responsavel: this.config.userEmail,
        observacao: 'Estoque inicial registrado no cadastro do produto.',
      });
    }

    // 7. Simular atualização do backup
    this.config.lastBackupAt = now;
    const backupStatus = this.simulateBackupFailures ? 'FAILED' : 'OK';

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
      // Ordenação determinística ascendente (data_hora asc, desempate por movimentacao_id asc)
      pMovements.sort((a, b) => {
        const timeDiff = new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime();
        if (timeDiff !== 0) return timeDiff;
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

    // Retorna ordenado determinístico em ordem decrescente de data (desempate por movimentacao_id desc)
    return list.sort((a, b) => {
      const timeDiff = new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.movimentacao_id.localeCompare(a.movimentacao_id);
    });
  }

  async registerMovement(payload: RegisterMovementPayload): Promise<OperationResult<Movement>> {
    await delay(this.latencyMs);

    // 1. Idempotência: verificar se request_id já foi processado
    const existingMovement = this.movements.find((m) => m.request_id === payload.request_id);
    if (existingMovement) {
      return {
        success: true,
        data: existingMovement,
        message: 'Movimentação já processada anteriormente (idempotência preservada).',
        backupStatus: 'SKIPPED',
      };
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
      responsavel: this.config.userEmail,
      observacao: payload.observacao?.trim() || '',
    };

    this.movements.push(newMovement);
    product.saldo_disponivel = resultingStock;
    product.atualizado_em = now;

    this.config.lastBackupAt = now;
    const backupStatus = this.simulateBackupFailures ? 'FAILED' : 'OK';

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
}
