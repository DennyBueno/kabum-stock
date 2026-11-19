// ─────────────────────────────────────────────────────────────────────────────
// Declarações de tipo para o ambiente Google Apps Script no lado do cliente.
//
// O objeto `google.script.run` está disponível SOMENTE quando a aplicação
// é servida pelo HTMLService do Apps Script. Em desenvolvimento local (Vite),
// ele não existe — use o guarda `typeof google !== 'undefined'`.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Funções exportadas pelo backend Apps Script que podem ser chamadas
 * via google.script.run. Adicione aqui a assinatura de cada função GAS
 * que o frontend precise chamar.
 *
 * Restrições do google.script.run:
 * - Somente valores JSON-serializáveis podem ser passados/retornados.
 * - Objetos Date voltam como string; instâncias de classe não são suportadas.
 * - undefined é convertido para null na resposta.
 */
interface GasServerFunctions {
  initialize(): void;
  getCategories(): unknown;
  getProducts(): unknown;
  createProduct(payload: unknown): unknown;
  updateProduct(id: string, payload: unknown): unknown;
  deactivateProduct(id: string): unknown;
  getMovements(filters?: unknown): unknown;
  registerMovement(payload: unknown): unknown;
  getDashboardStats(): unknown;
  retryBackup(): unknown;
  getConfig(): unknown;
}

/**
 * Runner com handlers encadeáveis retornado por google.script.run.
 * Deve-se chamar withSuccessHandler e withFailureHandler ANTES do método.
 */
interface GasRunner extends GasServerFunctions {
  withSuccessHandler(callback: (value: unknown) => void): GasRunner;
  withFailureHandler(callback: (error: Error) => void): GasRunner;
  withUserObject(object: unknown): GasRunner;
}

interface GasScript {
  run: GasRunner;
  history: {
    push(stateObject: unknown, title?: string, url?: string): void;
  };
  host: {
    close(): void;
    setHeight(height: number): void;
    setWidth(width: number): void;
    editor: { focus(): void };
  };
  url: {
    location: {
      hash: string;
      href: string;
      parameter: Record<string, string>;
      parameters: Record<string, string[]>;
    };
    getLocation(callback: (location: unknown) => void): void;
  };
}

declare global {
  // eslint-disable-next-line no-var
  var google: {
    script: GasScript;
  } | undefined;
}

export {};
