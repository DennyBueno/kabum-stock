// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/services/gasAdapter.ts
// Adaptador de comunicação que encapsula google.script.run em Promises tipadas.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Timeout padrão para chamadas ao Google Apps Script (em milissegundos).
 * O limite máximo de execução de scripts server-side é 6 minutos, mas operações
 * de leitura e gravação no Sheets devem responder em poucos segundos.
 */
const DEFAULT_GAS_TIMEOUT_MS = 30_000;

/**
 * Executa uma função no backend Google Apps Script via `google.script.run`,
 * retornando uma Promise com o resultado tipado.
 *
 * @param functionName Nome da função global definida nos arquivos .gs
 * @param args Argumentos passados para a função no GAS (devem ser JSON-serializáveis)
 * @param timeoutMs Timeout opcional em ms (padrão: 30 segundos)
 */
export function callGasFunction<T = unknown>(
  functionName: string,
  args: unknown[] = [],
  timeoutMs: number = DEFAULT_GAS_TIMEOUT_MS
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    // 1. Verificar se o ambiente GAS está disponível
    if (typeof google === 'undefined' || !google.script || !google.script.run) {
      reject(
        new Error(
          `[GasAdapter] Objeto google.script.run não está disponível. ` +
          `A aplicação parece estar executando fora do Google Apps Script HTMLService.`
        )
      );
      return;
    }

    let isCompleted = false;

    // 2. Timeout de segurança para evitar travamento infinito da interface
    const timer = setTimeout(() => {
      if (!isCompleted) {
        isCompleted = true;
        reject(
          new Error(
            `[GasAdapter] Tempo limite esgotado (${timeoutMs / 1000}s) ao chamar "${functionName}". ` +
            `Verifique a conexão ou tente novamente.`
          )
        );
      }
    }, timeoutMs);

    try {
      // 3. Configurar handlers de sucesso e falha
      const runner = google.script.run
        .withSuccessHandler((response: unknown) => {
          if (!isCompleted) {
            isCompleted = true;
            clearTimeout(timer);
            resolve(response as T);
          }
        })
        .withFailureHandler((error: Error | string) => {
          if (!isCompleted) {
            isCompleted = true;
            clearTimeout(timer);
            // O erro vem de dentro do iframe do Apps Script e perde o protótipo
            // de Error ao cruzar a fronteira: `instanceof Error` falha mesmo com
            // .message presente. Por isso lemos a mensagem explicitamente.
            const comoObjeto = error as unknown as { message?: string; name?: string } | null;
            let mensagem: string;
            if (typeof error === 'string') {
              mensagem = error;
            } else if (comoObjeto && typeof comoObjeto.message === 'string' && comoObjeto.message) {
              mensagem = comoObjeto.message;
            } else if (error instanceof Error) {
              mensagem = error.message;
            } else {
              try {
                mensagem = JSON.stringify(error);
              } catch {
                mensagem = String(error);
              }
            }
            reject(new Error(`[GasAdapter] ${functionName}: ${mensagem || 'erro sem mensagem'}`));
          }
        });

      // 4. Invocar a função do backend
      const targetFunction = (runner as unknown as Record<string, unknown>)[functionName];
      if (typeof targetFunction !== 'function') {
        clearTimeout(timer);
        isCompleted = true;
        reject(
          new Error(
            `[GasAdapter] Função "${functionName}" não encontrada no objeto google.script.run.`
          )
        );
        return;
      }

      (targetFunction as (...params: unknown[]) => void).apply(runner, args);
    } catch (invocationError) {
      clearTimeout(timer);
      isCompleted = true;
      reject(
        invocationError instanceof Error
          ? invocationError
          : new Error(`[GasAdapter] Erro ao invocar "${functionName}": ${String(invocationError)}`)
      );
    }
  });
}
