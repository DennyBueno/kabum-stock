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
 * Endpoint de manutenção via POST (rotinas de correção da base).
 */
function doPost(e) {
  var saida = { success: false, message: 'Ação não suportada.' };

  try {
    var params = (e && e.parameter) || {};
    var acao = String(params.action || '').trim();
    // A implantação roda como o usuário que acessa, então quem chama só
    // alcança a própria base. Exigimos apenas uma conta Google autenticada:
    // sem sessão, nada executa. Não há segredo no código.
    var quemChamou = String(Session.getActiveUser().getEmail() || '').trim();

    if (!quemChamou) {
      saida = { success: false, message: 'Não autorizado.' };
    } else if (acao === 'consolidar') {
      saida = ProductService.consolidateDuplicateProducts();
    } else if (acao === 'atualizar') {
      SpreadsheetRepository.refreshDerivedSheets();
      saida = { success: true, message: 'Abas reprocessadas.', backupStatus: 'OK' };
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
