// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/services/gasBackend.ts
// Implementação de IBackend para o ambiente de produção/homologação no Apps Script.
// Encaminha todas as chamadas para o backend .gs via gasAdapter.
// ─────────────────────────────────────────────────────────────────────────────

import type { IBackend } from './backend';
import { callGasFunction } from './gasAdapter';
import type { AppConfig, Category, CreateCategoryPayload, CreateProductPayload, DashboardStats, Movement, MovementFilters, OperationResult, Product, RegisterMovementPayload, UpdateProductPayload } from '../types';

export class GasBackend implements IBackend {
  async initialize(): Promise<OperationResult<AppConfig>> {
    return callGasFunction<OperationResult<AppConfig>>('initialize');
  }

  async getConfig(): Promise<AppConfig> {
    return callGasFunction<AppConfig>('getConfig');
  }

  async getCategories(): Promise<Category[]> {
    return callGasFunction<Category[]>('getCategories');
  }

  async getProducts(): Promise<Product[]> {
    return callGasFunction<Product[]>('getProducts');
  }

  async createProduct(payload: CreateProductPayload): Promise<OperationResult<Product>> {
    return callGasFunction<OperationResult<Product>>('createProduct', [payload]);
  }

  async updateProduct(id: string, payload: UpdateProductPayload): Promise<OperationResult<Product>> {
    return callGasFunction<OperationResult<Product>>('updateProduct', [id, payload]);
  }

  async deactivateProduct(id: string): Promise<OperationResult> {
    return callGasFunction<OperationResult>('deactivateProduct', [id]);
  }

  async getMovements(filters?: MovementFilters): Promise<Movement[]> {
    return callGasFunction<Movement[]>('getMovements', [filters]);
  }

  async reprocessarAbas(): Promise<OperationResult<null>> {
    return callGasFunction<OperationResult<null>>('reprocessarAbas', []);
  }

  async consolidateDuplicates(): Promise<
    OperationResult<{ removidos: number; grupos: number; movimentacoes: number }>
  > {
    return callGasFunction('consolidateDuplicateProducts', []);
  }

  async reactivateProduct(produtoId: string): Promise<OperationResult<null>> {
    return callGasFunction<OperationResult<null>>('reactivateProduct', [{ produto_id: produtoId }]);
  }

  async createCategory(payload: CreateCategoryPayload): Promise<OperationResult<Category>> {
    return callGasFunction<OperationResult<Category>>('createCategory', [payload]);
  }

  async registerMovement(payload: RegisterMovementPayload): Promise<OperationResult<Movement>> {
    return callGasFunction<OperationResult<Movement>>('registerMovement', [payload]);
  }

  async getDashboardStats(): Promise<DashboardStats> {
    return callGasFunction<DashboardStats>('getDashboardStats');
  }

  async retryBackup(): Promise<OperationResult> {
    return callGasFunction<OperationResult>('retryBackup');
  }
}
