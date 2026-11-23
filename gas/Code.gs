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
    .setTitle('Kabum Stock — Rock Bar')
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
 * Reprocessa a geração de cópia de segurança backup.json caso a última tenha falhado.
 */
function retryBackup() {
  var result = BackupService.updateBackup();
  if (result.success) {
    return Utils.responseSuccess(null, 'Backup reprocessado com sucesso.', 'OK');
  }
  return Utils.responseError('Falha ao reprocessar backup: ' + (result.error || ''), 'FAILED');
}
