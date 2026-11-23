// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/services/index.ts
// Ponto de entrada da camada de serviços com injeção automática de dependência.
//
// Detecta se a aplicação está rodando dentro do Google Apps Script HTMLService
// (presença de `google.script.run`) ou no ambiente de desenvolvimento local (Vite).
// ─────────────────────────────────────────────────────────────────────────────

import type { IBackend } from './backend';
import { GasBackend } from './gasBackend';
import { MockBackend } from './mockBackend';

export * from './backend';
export * from './gasAdapter';
export * from './gasBackend';
export * from './mockBackend';

/**
 * Detecta se o ambiente de execução atual é o Google Apps Script.
 */
export function isRunningInAppsScript(): boolean {
  return typeof google !== 'undefined' && Boolean(google?.script?.run);
}

/**
 * Instância singleton compartilhada do backend.
 * - No Apps Script: utiliza GasBackend (chama .gs via google.script.run).
 * - No Vite Local: utiliza MockBackend (memória, dados realistas, regras ativas).
 */
export const backendService: IBackend = isRunningInAppsScript()
  ? new GasBackend()
  : new MockBackend();
