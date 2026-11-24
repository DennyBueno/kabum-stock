// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/contexts/AppContext.tsx
// Provedor de contexto global para estado da aplicação, dados e navegação.
// ─────────────────────────────────────────────────────────────────────────────

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { backendService } from '../services';
import type {
  AppConfig,
  AppPage,
  Category,
  DashboardStats,
  Movement,
  OperationResult,
  Product,
  RegisterMovementPayload,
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
  updateProduct: (id: string, payload: UpdateProductPayload) => Promise<OperationResult<Product>>;
  deactivateProduct: (id: string) => Promise<OperationResult>;
  registerMovement: (payload: RegisterMovementPayload) => Promise<OperationResult<Movement>>;
}

const AppContext = createContext<AppContextValue | null>(null);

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

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ text, type });
  }, []);

  const hideToast = useCallback(() => {
    setToast(null);
  }, []);

  // Atualização em lote dos dados de produtos, estatísticas e categorias
  const refreshData = useCallback(async () => {
    try {
      const [cats, prods, movs, st] = await Promise.all([
        backendService.getCategories(),
        backendService.getProducts(),
        backendService.getMovements(),
        backendService.getDashboardStats(),
      ]);
      setCategories(cats);
      setProducts(prods);
      setMovements(movs);
      setStats(st);
    } catch (err) {
      console.error('[AppContext] Erro ao atualizar dados:', err);
      showToast('Erro ao atualizar dados: ' + (err instanceof Error ? err.message : String(err)), 'error');
    }
  }, [showToast]);

  // Inicialização inicial do ambiente
  useEffect(() => {
    async function init() {
      try {
        setIsLoading(true);
        setInitMessage('Inicializando ambiente e validando planilhas...');
        const initResult = await backendService.initialize();

        if (initResult.success && initResult.data) {
          setConfig(initResult.data);
          if (initResult.backupStatus === 'FAILED') {
            setBackupWarning(initResult.backupMessage || 'Atenção: A cópia de segurança inicial no Drive falhou.');
          }
          await refreshData();
          setCurrentPage('dashboard');
        } else {
          setInitMessage(`Aviso: ${initResult.message || 'Falha ao inicializar.'}`);
          setCurrentPage('dashboard');
        }
      } catch (err) {
        setInitMessage(`Falha na inicialização: ${err instanceof Error ? err.message : String(err)}`);
        setCurrentPage('dashboard');
      } finally {
        setIsLoading(false);
      }
    }

    init();
  }, [refreshData]);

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
      try {
        setIsActionLoading(true);
        const result = await backendService.updateProduct(id, payload);
        if (result.success) {
          showToast('Produto atualizado com sucesso!', 'success');
          if (result.backupStatus === 'FAILED') {
            setBackupWarning('Aviso: O produto foi atualizado, mas o backup no Drive falhou.');
          }
          await refreshData();
        } else {
          showToast(result.message || 'Falha ao atualizar produto.', 'error');
        }
        return result;
      } finally {
        setIsActionLoading(false);
      }
    },
    [refreshData, showToast]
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
      try {
        setIsActionLoading(true);
        const result = await backendService.registerMovement(payload);
        if (result.success) {
          showToast(
            result.backupStatus === 'SKIPPED'
              ? 'Movimentação já registrada anteriormente (idempotência preservada).'
              : `Movimentação de ${payload.tipo} registrada com sucesso!`,
            'success'
          );
          if (result.backupStatus === 'FAILED') {
            setBackupWarning('Aviso: Movimentação gravada, mas o backup no Drive falhou.');
          }
          await refreshData();
        } else {
          showToast(result.message || 'Falha ao registrar movimentação.', 'error');
        }
        return result;
      } finally {
        setIsActionLoading(false);
      }
    },
    [refreshData, showToast]
  );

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
    updateProduct: handleUpdateProduct,
    deactivateProduct: handleDeactivateProduct,
    registerMovement: handleRegisterMovement,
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
