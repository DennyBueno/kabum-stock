// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/contexts/AppContext.tsx
// Provedor de contexto global para estado da aplicação, dados e navegação.
// ─────────────────────────────────────────────────────────────────────────────

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { backendService } from '../services';
import { COMPANY_CONFIG } from '../config/company.config';
import type {
  AppConfig,
  AppPage,
  Category,
  DashboardStats,
  Movement,
  OperationResult,
  PendingMovement,
  Product,
  RegisterMovementPayload,
  CreateCategoryPayload,
  CreateProductPayload,
  UpdateProductPayload,
} from '../types';

interface ToastData {
  text: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  currentPage: AppPage;
  navigateTo: (page: AppPage) => void;
  config: AppConfig | null;
  categories: Category[];
  products: Product[];
  movements: Movement[];
  stats: DashboardStats | null;
  isLoading: boolean;
  isActionLoading: boolean;
  initMessage: string;
  backupWarning: string | null;
  toast: ToastData | null;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;
  hideToast: () => void;
  refreshData: () => Promise<void>;
  retryBackup: () => Promise<void>;
  createProduct: (payload: CreateProductPayload) => Promise<OperationResult<Product>>;
  createCategory: (payload: CreateCategoryPayload) => Promise<OperationResult<Category>>;
  reactivateProduct: (produtoId: string) => Promise<OperationResult<null>>;
  consolidateDuplicates: () => Promise<
    OperationResult<{ removidos: number; grupos: number; movimentacoes: number }>
  >;
  reprocessarAbas: () => Promise<OperationResult<null>>;
  updateProduct: (id: string, payload: UpdateProductPayload) => Promise<OperationResult<Product>>;
  deactivateProduct: (id: string) => Promise<OperationResult>;
  registerMovement: (payload: RegisterMovementPayload) => Promise<OperationResult<Movement>>;
  /**
   * Movimentação com resultado desconhecido (timeout/falha de rede).
   * Enquanto existir, o formulário de movimentação deve bloquear alterações
   * e reutilizar o mesmo payload + request_id na próxima tentativa.
   */
  pendingMovement: PendingMovement | null;
  /** Descarta a operação pendente, permitindo uma nova movimentação. */
  clearPendingMovement: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const PENDING_STORAGE_KEY = 'kabum_stock_pending_movement_v1';

/** Rótulos legíveis para os tipos de movimentação (o enum não vai para a tela). */
const ROTULO_MOVIMENTO: Record<string, string> = {
  ENTRADA: 'Entrada',
  ENTRADA_INICIAL: 'Entrada inicial',
  SAIDA: 'Saída',
  AJUSTE_POSITIVO: 'Ajuste positivo',
  AJUSTE_NEGATIVO: 'Ajuste negativo',
  AJUSTE: 'Ajuste',
};

/**
 * Recupera o envelope de operação pendente persistido previamente no sessionStorage.
 * Limitação documentada: recupera após recarregamento (F5) na mesma sessão/aba,
 * mas não recupera se a aba for fechada ou os dados de navegação forem limpos.
 */
function readStoredPendingMovement(): PendingMovement | null {
  try {
    const raw = sessionStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingMovement;
  } catch {
    return null;
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPage, setCurrentPage] = useState<AppPage>('loading');
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isActionLoading, setIsActionLoading] = useState<boolean>(false);
  const [initMessage, setInitMessage] = useState<string>('Conectando ao banco de dados...');
  const [backupWarning, setBackupWarning] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);
  const toastTimer = React.useRef<number | null>(null);
  /**
   * CORREÇÃO 1: Operação pendente com resultado desconhecido ou em trânsito.
   * Persistida no sessionStorage antes do voo para sobreviver à navegação interna e a F5.
   */
  const [pendingMovement, setPendingMovement] = useState<PendingMovement | null>(readStoredPendingMovement);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ text, type });
    // Sem este timer o toast nunca sai da tela: ele apenas era substituído
    // pelo próximo. Cada nova mensagem reinicia a contagem.
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current);
    }
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4500);
  }, []);

  const hideToast = useCallback(() => {
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current);
      toastTimer.current = null;
    }
    setToast(null);
  }, []);

  // Limpa o timer pendente ao desmontar o provider
  React.useEffect(() => {
    return () => {
      if (toastTimer.current !== null) {
        window.clearTimeout(toastTimer.current);
      }
    };
  }, []);

  /**
   * Categorias iniciais do company.config.ts no formato do domínio.
   * Usadas como contingência quando o backend devolve a aba Categorias vazia,
   * para que o formulário de produto nunca fique sem opções de categoria.
   */
  const fallbackCategories = React.useMemo<Category[]>(
    () =>
      COMPANY_CONFIG.initialCategories.map((cat, index) => ({
        categoria_id: `CAT-00${index + 1}`,
        nome: cat.nome,
        exige_tamanho: cat.exige_tamanho,
        tamanhos_permitidos: cat.tamanhos_permitidos,
        ativo: true,
        criado_em: new Date().toISOString(),
      })),
    []
  );

  // Atualização em lote dos dados de produtos, estatísticas e categorias.
  // Usa allSettled: a falha de uma chamada não descarta as demais.
  const refreshData = useCallback(async () => {
    const [catsR, prodsR, movsR, stR] = await Promise.allSettled([
      backendService.getCategories(),
      backendService.getProducts(),
      backendService.getMovements(),
      backendService.getDashboardStats(),
    ]);

    const falhas: string[] = [];

    const cats = catsR.status === 'fulfilled' ? catsR.value : (falhas.push('categorias'), [] as Category[]);
    const prods = prodsR.status === 'fulfilled' ? prodsR.value : (falhas.push('produtos'), [] as Product[]);
    const movs = movsR.status === 'fulfilled' ? movsR.value : (falhas.push('movimentações'), [] as Movement[]);
    const st = stR.status === 'fulfilled' ? stR.value : (falhas.push('indicadores'), null);

    const listaCategorias = Array.isArray(cats) && cats.length > 0 ? cats : fallbackCategories;
    if (!Array.isArray(cats) || cats.length === 0) {
      console.warn(
        '[AppContext] Backend retornou a aba Categorias vazia. Usando as categorias do company.config.ts como contingência.'
      );
    }

    setCategories(listaCategorias);
    setProducts(prods);
    setMovements(movs);
    setStats(st);

    if (falhas.length > 0) {
      const motivo = (r: PromiseSettledResult<unknown>): string => {
        if (r.status !== 'rejected') return '';
        const x = r.reason as { message?: string; error?: string } | null | undefined;
        if (x && typeof x === 'object') return String(x.message || x.error || JSON.stringify(x));
        return String(x);
      };
      const detalhe = motivo(catsR) || motivo(prodsR) || motivo(movsR) || motivo(stR);
      console.error('[AppContext] Chamadas com falha ao atualizar dados:', falhas,
        { categorias: catsR, produtos: prodsR, movimentacoes: movsR, indicadores: stR });
      showToast(`Falha ao carregar: ${falhas.join(', ')} — ${detalhe || 'sem detalhe'}`, 'error');
    }
  }, [showToast, fallbackCategories]);

  // Inicialização inicial do ambiente
  useEffect(() => {
    async function init() {
      let initErro = '';
      try {
        setIsLoading(true);
        setInitMessage('Inicializando ambiente e validando planilhas...');
        const initResult = await backendService.initialize();

        if (initResult.success && initResult.data) {
          setConfig(initResult.data);
          if (initResult.backupStatus === 'FAILED') {
            setBackupWarning(initResult.backupMessage || 'Atenção: A cópia de segurança inicial no Drive falhou.');
          }
        } else {
          initErro = `Inicialização: ${initResult.message || 'não retornou sucesso'}`;
          setInitMessage(`Aviso: ${initResult.message || 'Falha ao inicializar.'}`);
          console.warn('[AppContext] initialize() não retornou sucesso:', initResult);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        initErro = `Inicialização falhou: ${msg}`;
        setInitMessage(`Falha na inicialização: ${msg}`);
        console.error('[AppContext] Exceção em initialize():', err);
      } finally {
        // Carrega os dados em QUALQUER desfecho. Sem isso, uma falha na
        // inicialização deixa categorias, produtos e indicadores vazios na tela.
        await refreshData();
        setCurrentPage('dashboard');
        setIsLoading(false);
        // Exibido por último para não ser sobrescrito pelo aviso do refreshData.
        if (initErro) showToast(initErro, 'error');
      }
    }

    init();
  }, [refreshData, showToast]);

  const navigateTo = useCallback((page: AppPage) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleRetryBackup = useCallback(async () => {
    try {
      setIsActionLoading(true);
      const res = await backendService.retryBackup();
      if (res.success && res.backupStatus === 'OK') {
        setBackupWarning(null);
        showToast('Backup reprocessado com sucesso no Google Drive!', 'success');
        const updatedConfig = await backendService.getConfig();
        setConfig(updatedConfig);
      } else {
        showToast('Falha no backup: ' + (res.message || 'Erro desconhecido'), 'error');
      }
    } catch (err) {
      showToast('Erro ao reprocessar backup: ' + String(err), 'error');
    } finally {
      setIsActionLoading(false);
    }
  }, [showToast]);

  /**
   * Cria uma categoria nova e recarrega a lista usada pelo formulário.
   */
  /**
   * Devolve um produto INATIVO ao catálogo principal.
   */
  const handleReactivateProduct = useCallback(
    async (produtoId: string): Promise<OperationResult<null>> => {
      setIsActionLoading(true);
      try {
        const result = await backendService.reactivateProduct(produtoId);
        if (result.success) {
          await refreshData();
          showToast(result.message || 'Produto reativado com sucesso.', 'success');
        } else {
          showToast(result.message || 'Falha ao reativar produto.', 'error');
        }
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        showToast(`Falha ao reativar produto: ${msg}`, 'error');
        return { success: false, message: msg };
      } finally {
        setIsActionLoading(false);
      }
    },
    [refreshData, showToast]
  );

  /**
   * Consolida produtos duplicados: mantém um registro por identidade,
   * reponta o histórico e remove as linhas órfãs.
   */
  /**
   * Força o recálculo das abas derivadas (Vendas, Vendas Dia, totais).
   */
  const handleReprocessarAbas = useCallback(async () => {
    setIsActionLoading(true);
    try {
      const result = await backendService.reprocessarAbas();
      if (result.success) {
        await refreshData();
        showToast(result.message || 'Abas reprocessadas com sucesso.', 'success');
      } else {
        showToast(result.message || 'Falha ao reprocessar as abas.', 'error');
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Falha ao reprocessar as abas: ${msg}`, 'error');
      return { success: false, message: msg };
    } finally {
      setIsActionLoading(false);
    }
  }, [refreshData, showToast]);

  const handleConsolidateDuplicates = useCallback(async () => {
    setIsActionLoading(true);
    try {
      const result = await backendService.consolidateDuplicates();
      if (result.success) {
        await refreshData();
        showToast(result.message || 'Produtos duplicados consolidados.', 'success');
      } else {
        showToast(result.message || 'Falha ao consolidar duplicados.', 'error');
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showToast(`Falha ao consolidar duplicados: ${msg}`, 'error');
      return { success: false, message: msg };
    } finally {
      setIsActionLoading(false);
    }
  }, [refreshData, showToast]);

  const handleCreateCategory = useCallback(
    async (payload: CreateCategoryPayload): Promise<OperationResult<Category>> => {
      setIsActionLoading(true);
      try {
        const result = await backendService.createCategory(payload);
        if (result.success) {
          const cats = await backendService.getCategories();
          setCategories(Array.isArray(cats) && cats.length > 0 ? cats : fallbackCategories);
          showToast(result.message || 'Categoria criada com sucesso.', 'success');
        } else {
          showToast(result.message || 'Falha ao criar categoria.', 'error');
        }
        return result;
      } finally {
        setIsActionLoading(false);
      }
    },
    [fallbackCategories, showToast]
  );

  const handleCreateProduct = useCallback(
    async (payload: CreateProductPayload): Promise<OperationResult<Product>> => {
      try {
        setIsActionLoading(true);
        const result = await backendService.createProduct(payload);
        if (result.success) {
          showToast(`Produto "${payload.nome}" cadastrado com sucesso!`, 'success');
          if (result.backupStatus === 'FAILED') {
            setBackupWarning('Aviso: O produto foi salvo na planilha, mas a cópia no Drive falhou.');
          }
          await refreshData();
        } else {
          showToast(result.message || 'Falha ao cadastrar produto.', 'error');
        }
        return result;
      } finally {
        setIsActionLoading(false);
      }
    },
    [refreshData, showToast]
  );

  const handleUpdateProduct = useCallback(
    async (id: string, payload: UpdateProductPayload): Promise<OperationResult<Product>> => {
      // Atualização otimista: aplica no estado local na hora e só então envia.
      // Sem isso o usuário espera o round-trip inteiro para ver o novo preço.
      const anterior = products.find((p) => p.produto_id === id);
      const soPreco =
        payload.preco !== undefined &&
        payload.nome === undefined &&
        payload.categoria_id === undefined &&
        payload.tamanho === undefined &&
        payload.unidade === undefined &&
        payload.estoque_minimo === undefined;

      if (soPreco && anterior) {
        setProducts((atuais) =>
          atuais.map((p) =>
            p.produto_id === id ? { ...p, preco: Number(payload.preco) || 0 } : p
          )
        );
      }

      try {
        setIsActionLoading(true);
        const result = await backendService.updateProduct(id, payload);
        if (result.success) {
          showToast('Produto atualizado com sucesso!', 'success');
          if (result.backupStatus === 'FAILED') {
            setBackupWarning('Aviso: O produto foi atualizado, mas o backup no Drive falhou.');
          }
          // Na edição de preço a tela já está correta: evita recarregar tudo.
          if (!soPreco) {
            await refreshData();
          }
        } else {
          // Desfaz a alteração otimista quando o servidor recusa.
          if (soPreco && anterior) {
            setProducts((atuais) =>
              atuais.map((p) => (p.produto_id === id ? { ...p, preco: anterior.preco } : p))
            );
          }
          showToast(result.message || 'Falha ao atualizar produto.', 'error');
        }
        return result;
      } catch (err) {
        if (soPreco && anterior) {
          setProducts((atuais) =>
            atuais.map((p) => (p.produto_id === id ? { ...p, preco: anterior.preco } : p))
          );
        }
        throw err;
      } finally {
        setIsActionLoading(false);
      }
    },
    [products, refreshData, showToast]
  );

  const handleDeactivateProduct = useCallback(
    async (id: string): Promise<OperationResult> => {
      try {
        setIsActionLoading(true);
        const result = await backendService.deactivateProduct(id);
        if (result.success) {
          showToast('Produto desativado com sucesso. Histórico preservado.', 'success');
          await refreshData();
        } else {
          showToast(result.message || 'Falha ao desativar produto.', 'error');
        }
        return result;
      } finally {
        setIsActionLoading(false);
      }
    },
    [refreshData, showToast]
  );

  const handleRegisterMovement = useCallback(
    async (payload: RegisterMovementPayload): Promise<OperationResult<Movement>> => {
      // 1. Portão de segurança pré-voo: persistência do envelope no sessionStorage
      // antes de disparar qualquer chamada de rede ao backend
      let envelope: PendingMovement;

      if (pendingMovement && pendingMovement.payload.request_id === payload.request_id) {
        // Reenvio legítimo da operação pendente
        envelope = pendingMovement;
      } else {
        // Nova operação: cria e valida persistência prévia obrigatória
        envelope = {
          payload,
          createdAt: new Date().toISOString(),
          status: 'DISPATCHING',
          errorMessage: '',
        };

        try {
          sessionStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(envelope));
          const verify = sessionStorage.getItem(PENDING_STORAGE_KEY);
          if (!verify) {
            throw new Error('Falha de verificação na gravação do armazenamento.');
          }
        } catch (storageErr) {
          showToast(
            '⚠️ Armazenamento de sessão indisponível no navegador. Para proteger a integridade do estoque contra duplicações acidentais em falhas de rede, a movimentação não foi enviada. Habilite o armazenamento local.',
            'error'
          );
          return {
            success: false,
            code: 'STORAGE_UNAVAILABLE',
            message: 'Armazenamento de sessão indisponível no navegador. Operação abortada para segurança.',
          };
        }

        setPendingMovement(envelope);
      }

      try {
        setIsActionLoading(true);
        const result = await backendService.registerMovement(payload);

        if (result.success) {
          // Confirmação definitiva de sucesso: remove envelope do storage e libera o formulário
          try {
            sessionStorage.removeItem(PENDING_STORAGE_KEY);
          } catch {}
          setPendingMovement(null);

          showToast(
            result.backupStatus === 'SKIPPED'
              ? 'Movimentação já registrada anteriormente (idempotência preservada).'
              : `Movimentação de ${ROTULO_MOVIMENTO[payload.tipo] || payload.tipo} registrada com sucesso!`,
            'success'
          );
          if (result.backupStatus === 'FAILED') {
            setBackupWarning('Aviso: Movimentação gravada, mas o backup no Drive falhou.');
          }
          await refreshData();
        } else {
          // Diferenciação crítica:
          // Se for CONFLITO DE IDEMPOTÊNCIA (request_id reutilizado com payload divergente):
          // NÃO pode limpar o envelope nem liberar o formulário!
          const isConflict =
            result.code === 'IDEMPOTENCY_CONFLICT' ||
            (result.message && result.message.includes('Violação de integridade'));

          if (isConflict) {
            const conflictEnv: PendingMovement = {
              payload,
              createdAt: envelope.createdAt,
              status: 'IDEMPOTENCY_CONFLICT',
              errorMessage: result.message || 'Conflito de integridade detectado para este request_id.',
            };
            try {
              sessionStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(conflictEnv));
            } catch {}
            setPendingMovement(conflictEnv);
            showToast(result.message || 'Conflito de integridade no request_id.', 'error');
          } else {
            // Rejeição definitiva de negócio (ex.: saldo insuficiente, produto inativo):
            // O backend atesta categoricamente que a operação não foi nem será gravada.
            // Limpa o envelope do storage e libera o formulário para correção dos dados.
            try {
              sessionStorage.removeItem(PENDING_STORAGE_KEY);
            } catch {}
            setPendingMovement(null);
            showToast(result.message || 'Falha ao registrar movimentação.', 'error');
          }
        }
        return result;
      } catch (err) {
        // Falha de transporte, timeout ou resposta ambígua:
        // O backend PODE ter gravado a movimentação sem que a resposta chegasse ao cliente.
        const errorMessage = err instanceof Error ? err.message : String(err);

        // Reconciliação: antes de alarmar o usuário, verifique se a operação
        // realmente chegou ao servidor. O timeout do navegador não é prova de
        // falha — em geral a gravação concluiu e só a resposta atrasou.
        let reconciliado = false;
        try {
          const movs = await backendService.getMovements();
          reconciliado =
            Array.isArray(movs) &&
            movs.some((m) => (m as { request_id?: string }).request_id === payload.request_id);
        } catch {
          // Leitura também falhou: mantém o comportamento conservador abaixo.
        }

        if (reconciliado) {
          try {
            sessionStorage.removeItem(PENDING_STORAGE_KEY);
          } catch {}
          setPendingMovement(null);
          showToast(
            `Movimentação de ${ROTULO_MOVIMENTO[payload.tipo] || payload.tipo} registrada com sucesso!`,
            'success'
          );
          await refreshData();
          return {
            success: true,
            message: 'Operação confirmada no servidor após reconciliação.',
          };
        }

        const timeoutEnv: PendingMovement = {
          payload,
          createdAt: envelope.createdAt,
          failedAt: new Date().toISOString(),
          status: 'TIMEOUT_UNKNOWN',
          errorMessage,
        };

        try {
          sessionStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(timeoutEnv));
        } catch {}
        setPendingMovement(timeoutEnv);

        showToast(
          'Falha de comunicação ao registrar. Tente novamente — o sistema evita duplicar.',
          'error'
        );

        return { success: false, message: errorMessage };
      } finally {
        setIsActionLoading(false);
      }
    },
    [pendingMovement, refreshData, showToast]
  );

  const clearPendingMovement = useCallback(() => {
    try {
      sessionStorage.removeItem(PENDING_STORAGE_KEY);
    } catch {}
    setPendingMovement(null);
  }, []);

  const value: AppContextValue = {
    currentPage,
    navigateTo,
    config,
    categories,
    products,
    movements,
    stats,
    isLoading,
    isActionLoading,
    initMessage,
    backupWarning,
    toast,
    showToast,
    hideToast,
    refreshData,
    retryBackup: handleRetryBackup,
    createProduct: handleCreateProduct,
    createCategory: handleCreateCategory,
    reactivateProduct: handleReactivateProduct,
    consolidateDuplicates: handleConsolidateDuplicates,
    reprocessarAbas: handleReprocessarAbas,
    updateProduct: handleUpdateProduct,
    deactivateProduct: handleDeactivateProduct,
    registerMovement: handleRegisterMovement,
    pendingMovement,
    clearPendingMovement,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp deve ser utilizado dentro de um AppProvider.');
  }
  return ctx;
}
