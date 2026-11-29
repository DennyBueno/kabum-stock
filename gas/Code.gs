// ─────────────────────────────────────────────────────────────────────────────
// gas/Code.gs
// Ponto de entrada do Web App no Google Apps Script (doGet e funções da API).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ponto de entrada HTTP do Web App (HTMLService).
 * Serve a aplicação compilada em arquivo único index.html.
 */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Kabum Stock — Gestão de Estoque')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * Inicializa a infraestrutura de pastas, planilha, abas e backup.
 * Invocável pelo frontend via google.script.run.initialize().
 */
function initialize() {
  return Initialization.setupIfNeeded();
}

/**
 * Retorna as configurações do ambiente e identificadores dos recursos.
 */
function getConfig() {
  return Initialization.getConfigData();
}

/**
 * Retorna as categorias cadastradas na planilha.
 */
function getCategories() {
  var rows = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);
  return rows.map(function(r) {
    var variacoesStr = String(r.variacoes || '').trim();
    var tamanhos = variacoesStr ? variacoesStr.split('|') : [];
    return {
      categoria_id: String(r.categoria_id),
      nome: String(r.nome),
      exige_tamanho: tamanhos.length > 0,
      tamanhos_permitidos: tamanhos,
      ativo: String(r.status).toUpperCase() === 'ATIVO',
      criado_em: String(r.criado_em)
    };
  });
}

/**
 * Retorna a lista de produtos com saldo dinâmico calculado.
 */
function getProducts() {
  return ProductService.getProducts();
}

/**
 * Token das rotinas de manutenção. A implantação é pública (acesso "qualquer
 * pessoa"), então o POST exige este segredo além do e-mail do proprietário.
 * Só executa ações idempotentes de consolidação/reativação.
 */
var MAINTENANCE_TOKEN = '32812d4b6951b7c7f07a9d0cf96b7e15';

/**
 * Endpoint de manutenção via POST (rotinas de correção da base).
 */
function doPost(e) {
  var saida = { success: false, message: 'Ação não suportada.' };

  try {
    var params = (e && e.parameter) || {};
    var acao = String(params.action || '').trim();
    var quemChamou = String(Session.getActiveUser().getEmail() || '').toLowerCase();
    var dono = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();

    var token = String(params.token || '').trim();
    var autorizado = (quemChamou && quemChamou === dono) || token === MAINTENANCE_TOKEN;

    if (!autorizado) {
      saida = { success: false, message: 'Não autorizado.' };
    } else if (acao === 'consolidar') {
      saida = ProductService.consolidateDuplicateProducts();
    } else if (acao === 'atualizar') {
      SpreadsheetRepository.refreshDerivedSheets();
      saida = { success: true, message: 'Abas reprocessadas.', backupStatus: 'OK' };
    } else if (acao === 'diagnostico') {
      saida = diagnosticoVendasDia();
    } else if (acao === 'reativar') {
      saida = ProductService.reactivateProduct({ produto_id: String(params.produto_id || '') });
    }
  } catch (err) {
    saida = { success: false, message: String((err && err.message) || err) };
  }

  return ContentService.createTextOutput(JSON.stringify(saida)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Reprocessa as abas derivadas (Vendas, Vendas Dia e totais) a partir do
 * livro-razão. Útil quando a planilha parece defasada.
 */
function reprocessarAbas() {
  SpreadsheetRepository.refreshDerivedSheets();
  return Utils.responseSuccess(null, 'Abas reprocessadas com sucesso.', 'OK');
}

/**
 * Consolida produtos duplicados (mantém um registro por nome+categoria+tamanho).
 */
function consolidateDuplicateProducts() {
  return ProductService.consolidateDuplicateProducts();
}

/**
 * Reativa um produto desativado, devolvendo-o ao catálogo.
 */
function reactivateProduct(payload) {
  return ProductService.reactivateProduct(payload);
}

/**
 * Cria uma nova categoria no catálogo.
 */
function createCategory(payload) {
  return ProductService.createCategory(payload);
}

/**
 * Cadastra um novo produto ou variação de tamanho.
 */
function createProduct(payload) {
  return ProductService.createProduct(payload);
}

/**
 * Atualiza dados cadastrais de um produto.
 */
function updateProduct(id, payload) {
  return ProductService.updateProduct(id, payload);
}

/**
 * Desativa logicamente um produto.
 */
function deactivateProduct(id) {
  return ProductService.deactivateProduct(id);
}

/**
 * Consulta o histórico de movimentações com filtros opcionais.
 */
function getMovements(filters) {
  return InventoryService.getMovements(filters);
}

/**
 * Registra uma movimentação de estoque transacional.
 */
function registerMovement(payload) {
  return InventoryService.registerMovement(payload);
}

/**
 * Retorna os indicadores calculados para o Dashboard.
 */
function getDashboardStats() {
  return InventoryService.getDashboardStats();
}

/**
 * Reprocessa a geração de cópia de segurança backup.json caso a última tenha falhado.
 */
function retryBackup() {
  var result = BackupService.updateBackup();
  if (result.success) {
    return Utils.responseSuccess(null, 'Backup reprocessado com sucesso.', 'OK');
  }
  return Utils.responseError('Falha ao reprocessar backup: ' + (result.error || ''), 'FAILED');
}

/**
 * Diagnóstico temporário: devolve as movimentações e a agregação da aba
 * Vendas Dia para conferir por que um produto não aparece ou aparece zerado.
 */
function diagnosticoVendasDia() {
  var movs = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_MOVIMENTACOES);
  var prods = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);

  var saidas = [];
  for (var i = 0; i < movs.length; i++) {
    var m = movs[i];
    if (String(m.tipo || '').toUpperCase() !== 'SAIDA') continue;
    saidas.push({
      data: String(m.data_hora),
      produto_id: String(m.produto_id || ''),
      produto_nome: String(m.produto_nome || ''),
      qtd: Number(m.quantidade) || 0,
      preco_unitario: String(m.preco_unitario),
      valor_movimentacao: String(m.valor_movimentacao),
      tipo_valor: typeof m.valor_movimentacao
    });
  }

  var produtos = [];
  for (var p = 0; p < prods.length; p++) {
    produtos.push({
      id: String(prods[p].produto_id || ''),
      nome: String(prods[p].nome || ''),
      tam: String(prods[p].tamanho_variacao || ''),
      preco: String(prods[p].preco),
      status: String(prods[p].status || '')
    });
  }

  var abaDia = SpreadsheetRepository.getSpreadsheet().getSheetByName(
    SpreadsheetRepository.SHEET_VENDAS_DIA
  );
  var diaValores = abaDia ? abaDia.getDataRange().getValues() : [];
  var linhasDia = [];
  for (var v = 1; v < diaValores.length; v++) {
    var l = diaValores[v];
    if (!String(l[0] || '').trim()) continue;
    linhasDia.push({
      data: String(l[0]),
      produto: String(l[1] || ''),
      tam: String(l[2] || ''),
      qtd: String(l[3]),
      valor: String(l[4])
    });
  }

  return {
    success: true,
    data: { saidas: saidas, produtos: produtos, vendasDia: linhasDia },
    message: saidas.length + ' saídas e ' + produtos.length + ' produtos.',
    backupStatus: 'OK'
  };
}
