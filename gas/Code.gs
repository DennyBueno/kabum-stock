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
 * Cadastra um novo produto ou variação de tamanho.
 */
/**
 * Cria uma nova categoria no catálogo. Aceita nome, se exige tamanho e as
 * variações permitidas (separadas por |).
 */
function createCategory(payload) {
  return ProductService.createCategory(payload);
}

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
