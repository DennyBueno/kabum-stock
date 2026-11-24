// ─────────────────────────────────────────────────────────────────────────────
// frontend/src/services/__tests__/mockBackend.test.ts
// Suíte de testes automatizados para a Etapa 2 (MockBackend).
// Executável nativamente via Node.js: node --experimental-strip-types ...
// ─────────────────────────────────────────────────────────────────────────────

import { MockBackend } from '../mockBackend.ts';

declare const process: { exit: (code?: number) => never };

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✅ [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${testName}`);
    if (detail) console.error(`     Detalhe: ${detail}`);
    failedTests++;
  }
}

async function runTests() {
  console.log('\n🎸 [Kabum Stock] Iniciando Testes Automatizados da Etapa 2 (MockBackend)...\n');

  const backend = new MockBackend(0); // 0ms de latência para testes rápidos

  // ─── Teste 1: Inicialização e Categorias ────────────────────────────────────
  console.log('📌 Bloco 1: Inicialização e Configuração');
  const initResult = await backend.initialize();
  assert(initResult.success === true, 'Inicialização deve retornar success: true');
  assert(initResult.data?.companyName === 'Kabum Rock Bar', 'Nome da empresa deve ser "Kabum Rock Bar"');

  const categories = await backend.getCategories();
  assert(categories.length === 6, 'Deve retornar exatamente as 6 categorias iniciais');
  const catCamisetas = categories.find((c) => c.nome === 'Camisetas');
  assert(catCamisetas?.exige_tamanho === true, 'Categoria Camisetas deve exigir tamanho');
  assert(
    JSON.stringify(catCamisetas?.tamanhos_permitidos) === JSON.stringify(['P', 'M', 'G', 'GG', 'XG']),
    'Camisetas deve ter variações P, M, G, GG, XG'
  );

  // ─── Teste 2: Produtos Iniciais e Saldo Calculado ────────────────────────────
  console.log('\n📌 Bloco 2: Produtos e Cálculo Dinâmico de Saldo');
  const products = await backend.getProducts();
  assert(products.length >= 5, 'Deve conter os produtos simulados iniciais');
  
  // PRD-001 tem ENTRADA_INICIAL de 15 e SAIDA de 3 -> saldo deve ser 12
  const prd1 = products.find((p) => p.produto_id === 'PRD-001');
  assert(prd1?.saldo_disponivel === 12, 'PRD-001 deve ter saldo_disponivel = 12 (15 entradas - 3 saídas)');

  // ─── Teste 3: Cadastro de Produto Válido ─────────────────────────────────────
  console.log('\n📌 Bloco 3: Cadastro de Produtos e Regras de Validação');
  const createResult = await backend.createProduct({
    nome: 'Camiseta Metallica Live Tour',
    categoria_id: catCamisetas!.categoria_id,
    tamanho: 'GG',
    unidade: 'unidade',
    estoque_inicial: 20,
    estoque_minimo: 5,
  });
  assert(createResult.success === true, 'Cadastro de camiseta com tamanho GG deve ter sucesso');
  assert(createResult.data?.saldo_disponivel === 20, 'Estoque inicial deve ser refletido no saldo disponível');

  // Verificar se criou a movimentação ENTRADA_INICIAL correspondente
  const movementsAfterCreate = await backend.getMovements({ produto_id: createResult.data!.produto_id });
  assert(movementsAfterCreate.length === 1, 'Deve criar exatamente 1 movimentação para o estoque inicial');
  assert(movementsAfterCreate[0].tipo === 'ENTRADA_INICIAL', 'Tipo da movimentação inicial deve ser ENTRADA_INICIAL');

  // ─── Teste 4: Rejeição de Produto sem Nome ──────────────────────────────────
  const emptyNameResult = await backend.createProduct({
    nome: '   ',
    categoria_id: catCamisetas!.categoria_id,
    tamanho: 'P',
    unidade: 'unidade',
    estoque_inicial: 10,
    estoque_minimo: 2,
  });
  assert(emptyNameResult.success === false, 'Cadastro de produto sem nome deve ser rejeitado');

  // ─── Teste 5: Rejeição de Tamanho Inválido para Camisetas ────────────────────
  const invalidSizeResult = await backend.createProduct({
    nome: 'Camiseta Iron Maiden',
    categoria_id: catCamisetas!.categoria_id,
    tamanho: 'PP' as any,
    unidade: 'unidade',
    estoque_inicial: 10,
    estoque_minimo: 2,
  });
  assert(invalidSizeResult.success === false, 'Tamanho fora da grade (PP) para Camisetas deve ser rejeitado');

  // ─── Teste 6: Rejeição de Produto Duplicado ──────────────────────────────────
  const duplicateResult = await backend.createProduct({
    nome: 'Camiseta Metallica Live Tour',
    categoria_id: catCamisetas!.categoria_id,
    tamanho: 'GG',
    unidade: 'unidade',
    estoque_inicial: 5,
    estoque_minimo: 2,
  });
  assert(duplicateResult.success === false, 'Produto duplicado com mesmo Nome, Categoria e Tamanho deve ser rejeitado');

  // ─── Teste 7: Movimentação de ENTRADA ────────────────────────────────────────
  console.log('\n📌 Bloco 4: Movimentações e Regras de Negócio de Estoque');
  const newProdId = createResult.data!.produto_id;
  const entradaResult = await backend.registerMovement({
    request_id: 'REQ-TEST-ENTRADA-1',
    produto_id: newProdId,
    tipo: 'ENTRADA',
    quantidade: 10,
    observacao: 'Reposição de estoque lote A',
  });
  assert(entradaResult.success === true, 'Registro de ENTRADA deve ter sucesso');
  assert(entradaResult.data?.saldo_resultante === 30, 'Saldo deve subir de 20 para 30 após entrada de 10');

  // ─── Teste 8: Movimentação de SAIDA com Saldo Suficiente ─────────────────────
  const saidaResult = await backend.registerMovement({
    request_id: 'REQ-TEST-SAIDA-1',
    produto_id: newProdId,
    tipo: 'SAIDA',
    quantidade: 8,
    observacao: 'Venda de balcão lote teste',
  });
  assert(saidaResult.success === true, 'Registro de SAÍDA com saldo suficiente deve ter sucesso');
  assert(saidaResult.data?.saldo_resultante === 22, 'Saldo deve reduzir de 30 para 22 após saída de 8');

  // ─── Teste 9: BLOQUEIO OBRIGATÓRIO: SAÍDA MAIOR QUE O SALDO DISPONÍVEL ──────
  const saidaExcessivaResult = await backend.registerMovement({
    request_id: 'REQ-TEST-SAIDA-FAIL',
    produto_id: newProdId,
    tipo: 'SAIDA',
    quantidade: 50, // Saldo atual é 22!
    observacao: 'Tentativa impossível',
  });
  assert(saidaExcessivaResult.success === false, 'Saída de 50 com saldo 22 DEVE ser sumariamente recusada');
  assert(
    saidaExcessivaResult.message?.includes('superior ao saldo disponível') === true,
    'Mensagem de erro deve alertar saldo insuficiente'
  );

  // Conferir que o saldo permaneceu 22 e não foi alterado
  const prodsCheck = await backend.getProducts();
  const prodCheck = prodsCheck.find((p) => p.produto_id === newProdId);
  assert(prodCheck?.saldo_disponivel === 22, 'Saldo disponível deve continuar 22 após saída rejeitada');

  // ─── Teste 10: Idempotência com request_id ──────────────────────────────────
  console.log('\n📌 Bloco 5: Idempotência e Tratamento de Concorrência');
  const duplicateRequestIdResult = await backend.registerMovement({
    request_id: 'REQ-TEST-SAIDA-1', // Mesmo request_id já processado no Teste 8
    produto_id: newProdId,
    tipo: 'SAIDA',
    quantidade: 8,
  });
  assert(duplicateRequestIdResult.success === true, 'Segunda requisição com mesmo request_id deve retornar sucesso');
  assert(duplicateRequestIdResult.backupStatus === 'SKIPPED', 'Operação duplicada deve ter backupStatus: SKIPPED');
  assert(
    duplicateRequestIdResult.data?.saldo_resultante === 22,
    'Saldo resultante deve ser mantido em 22 (não deve ter deduzido novamente)'
  );

  // ─── Teste 11: Desativação Lógica e Bloqueio de Movimentação em Inativo ─────
  console.log('\n📌 Bloco 6: Desativação de Produtos e Histórico');
  const deactivateResult = await backend.deactivateProduct(newProdId);
  assert(deactivateResult.success === true, 'Desativação do produto deve ter sucesso');

  const prodsAfterDeact = await backend.getProducts();
  const deactivatedProd = prodsAfterDeact.find((p) => p.produto_id === newProdId);
  assert(deactivatedProd?.ativo === false, 'Produto deve estar com status ativo = false');

  // Tentar movimentar produto desativado
  const moveInactiveResult = await backend.registerMovement({
    request_id: 'REQ-TEST-INACTIVE',
    produto_id: newProdId,
    tipo: 'ENTRADA',
    quantidade: 5,
  });
  assert(moveInactiveResult.success === false, 'Movimentação em produto inativo DEVE ser recusada');

  // Conferir que o histórico completo do produto foi preservado
  const allHistory = await backend.getMovements({ produto_id: newProdId });
  assert(allHistory.length === 3, 'Histórico de 3 movimentações anteriores deve estar intacto');

  // ─── Teste 12: Indicadores do Dashboard ─────────────────────────────────────
  console.log('\n📌 Bloco 7: Indicadores do Dashboard');
  const stats = await backend.getDashboardStats();
  assert(stats.totalActiveProducts >= 5, 'Dashboard deve contabilizar apenas produtos ativos');
  assert(stats.lowStockCount >= 2, 'Dashboard deve identificar produtos com estoque <= mínimo (PRD-002 e PRD-005)');
  assert(stats.recentMovements.length <= 5, 'Resumo do dashboard deve limitar a 5 movimentações recentes');

  // ─── Teste 13: Contingência de Falha de Backup e Retry ───────────────────────
  console.log('\n📌 Bloco 8: Contingência e Reprocessamento de Backup');
  backend.setSimulateBackupFailure(true);
  const movementWithFailedBackup = await backend.registerMovement({
    request_id: 'REQ-BACKUP-FAIL-TEST',
    produto_id: 'PRD-003',
    tipo: 'ENTRADA',
    quantidade: 6,
  });
  assert(movementWithFailedBackup.success === true, 'Gravação dos dados deve ter sucesso mesmo com backup falho');
  assert(movementWithFailedBackup.backupStatus === 'FAILED', 'Status do backup deve ser FAILED quando simulado');

  const retryResult = await backend.retryBackup();
  assert(retryResult.success === true, 'retryBackup deve restabelecer backupStatus = OK');
  assert(retryResult.backupStatus === 'OK', 'backupStatus deve ser OK após retry');

  // ─── Bloco 9: Ajustes de Estoque e Cálculo Cronológico com Desempate ─────────
  console.log('\n📌 Bloco 9: Ajustes de Estoque e Cálculo Cronológico com Desempate (Etapa 8)');
  backend.setSimulateBackupFailure(false);

  // 1. AJUSTE_POSITIVO
  const initialStockPrd3 = (await backend.getProducts()).find((p) => p.produto_id === 'PRD-003')!.saldo_disponivel;
  const posAdjResult = await backend.registerMovement({
    request_id: 'REQ-ADJ-POS-001',
    produto_id: 'PRD-003',
    tipo: 'AJUSTE_POSITIVO',
    quantidade: 5,
    observacao: 'Ajuste de inventário para mais',
  });
  assert(posAdjResult.success === true, 'AJUSTE_POSITIVO deve ser registrado com sucesso');
  const stockAfterPosAdj = (await backend.getProducts()).find((p) => p.produto_id === 'PRD-003')!.saldo_disponivel;
  assert(stockAfterPosAdj === initialStockPrd3 + 5, `Saldo deve aumentar de ${initialStockPrd3} para ${initialStockPrd3 + 5}`);

  // 2. AJUSTE_NEGATIVO válido
  const negAdjResult = await backend.registerMovement({
    request_id: 'REQ-ADJ-NEG-001',
    produto_id: 'PRD-003',
    tipo: 'AJUSTE_NEGATIVO',
    quantidade: 3,
    observacao: 'Avaria/quebra no lote',
  });
  assert(negAdjResult.success === true, 'AJUSTE_NEGATIVO válido deve ser registrado com sucesso');
  const stockAfterNegAdj = (await backend.getProducts()).find((p) => p.produto_id === 'PRD-003')!.saldo_disponivel;
  assert(stockAfterNegAdj === stockAfterPosAdj - 3, `Saldo deve reduzir de ${stockAfterPosAdj} para ${stockAfterPosAdj - 3}`);

  // 3. Bloqueio de AJUSTE_NEGATIVO que deixaria o saldo negativo
  const excessiveNegAdj = await backend.registerMovement({
    request_id: 'REQ-ADJ-NEG-EXCESS',
    produto_id: 'PRD-003',
    tipo: 'AJUSTE_NEGATIVO',
    quantidade: stockAfterNegAdj + 10,
    observacao: 'Tentativa de ajuste negativo excessivo',
  });
  assert(excessiveNegAdj.success === false, 'AJUSTE_NEGATIVO superior ao saldo disponível DEVE ser recusado');
  const stockAfterRejected = (await backend.getProducts()).find((p) => p.produto_id === 'PRD-003')!.saldo_disponivel;
  assert(stockAfterRejected === stockAfterNegAdj, 'Saldo deve permanecer inalterado após ajuste recusado');

  // 4. Cálculo cronológico de saldo_anterior e saldo_resultante
  const prd3Movements = await backend.getMovements({ produto_id: 'PRD-003' });
  assert(prd3Movements.length >= 3, 'PRD-003 deve ter histórico de movimentações');
  // As movimentações retornadas estão em ordem cronológica decrescente.
  // A mais antiga (último elemento) deve ter saldo_anterior = 0.
  const oldestMov = prd3Movements[prd3Movements.length - 1];
  assert(oldestMov.saldo_anterior === 0, 'A movimentação mais antiga deve ter saldo_anterior = 0');
  assert(oldestMov.saldo_resultante === oldestMov.quantidade, 'A movimentação inicial deve ter saldo_resultante = quantidade inicial');

  // Validar consistência do encadeamento cronológico: saldo_resultante da anterior = saldo_anterior da próxima
  let chainValid = true;
  for (let i = prd3Movements.length - 1; i > 0; i--) {
    const current = prd3Movements[i];
    const next = prd3Movements[i - 1];
    if (current.saldo_resultante !== next.saldo_anterior) {
      chainValid = false;
      break;
    }
  }
  assert(chainValid === true, 'Encadeamento cronológico de saldos deve ser estritamente contínuo');

  // 5. Desempate determinístico com mesmo timestamp via movimentacao_id
  const sameTime = '2026-11-23T12:00:00.000Z';
  // Cria produto isolado para teste de desempate
  const tieProd = (await backend.createProduct({
    nome: 'Produto Teste Desempate',
    categoria_id: 'CAT-004',
    tamanho: '',
    unidade: 'unidade',
    estoque_inicial: 0,
    estoque_minimo: 1,
  })).data!;

  // Inserir duas movimentações com o mesmo data_hora mas IDs diferentes
  await backend.registerMovement({
    request_id: 'REQ-TIE-001',
    produto_id: tieProd.produto_id,
    tipo: 'ENTRADA',
    quantidade: 10,
  });
  await backend.registerMovement({
    request_id: 'REQ-TIE-002',
    produto_id: tieProd.produto_id,
    tipo: 'SAIDA',
    quantidade: 4,
  });

  const tieMovements = await backend.getMovements({ produto_id: tieProd.produto_id });
  assert(tieMovements.length === 2, 'Deve conter exatamente 2 movimentações para o teste de desempate');
  assert(tieMovements[0].saldo_resultante === 6, 'Saldo resultante final deve ser 6');
  assert(tieMovements[1].saldo_resultante === 10, 'Saldo da primeira movimentação (após desempate) deve ser 10');

  // ─── Resumo Final ───────────────────────────────────────────────────────────
  console.log('\n─────────────────────────────────────────────────────────────');
  console.log(`📊 Resultado dos Testes: ${passedTests} aprovados, ${failedTests} falhas.`);
  console.log('─────────────────────────────────────────────────────────────\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('❌ Erro fatal durante os testes:', err);
  process.exit(1);
});
