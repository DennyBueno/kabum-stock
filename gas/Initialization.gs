// ─────────────────────────────────────────────────────────────────────────────
// gas/Initialization.gs
// Inicialização e provisionamento idempotente do ambiente Kabum Stock.
// ─────────────────────────────────────────────────────────────────────────────

var Initialization = {
  FOLDER_NAME: 'Kabum Stock',
  SPREADSHEET_NAME: 'Kabum Stock - Banco de Dados',
  SCHEMA_VERSION: '1.0.0',
  COMPANY_NAME: 'Kabum Stock',

  /**
   * Categorias iniciais da Kabum Stock (espelho fiel de company.config.ts).
   */
  INITIAL_CATEGORIES: [
    { nome: 'Camisetas', exige_tamanho: true, variacoes: 'P|M|G|GG|XG' },
    { nome: 'Vestuário geral', exige_tamanho: false, variacoes: '' },
    { nome: 'Acessórios', exige_tamanho: false, variacoes: '' },
    { nome: 'Cerveja', exige_tamanho: false, variacoes: '' },
    { nome: 'Refrigerante', exige_tamanho: false, variacoes: '' },
    { nome: 'Água', exige_tamanho: false, variacoes: '' }
  ],

  /**
   * Monta o objeto de configuração AppConfig a partir do estado atual.
   */
  getConfigData: function(spreadsheetId, backupFileId, folderId, initializedAt) {
    var props = PropertiesService.getScriptProperties();
    var ssId = spreadsheetId || props.getProperty('SPREADSHEET_ID') || '';
    var bFileId = backupFileId || props.getProperty('BACKUP_FILE_ID') || '';
    var fId = folderId || props.getProperty('FOLDER_ID') || '';
    var initAt = initializedAt || props.getProperty('INICIALIZADO_EM') || Utils.nowIso();
    var lastBackup = props.getProperty('ULTIMO_BACKUP_EM') || '';

    return {
      spreadsheetId: ssId,
      spreadsheetName: this.SPREADSHEET_NAME,
      backupFileId: bFileId,
      folderId: fId,
      schemaVersion: this.SCHEMA_VERSION,
      initializedAt: initAt,
      lastBackupAt: lastBackup,
      userEmail: Utils.getUserEmail(),
      companyName: this.COMPANY_NAME
    };
  },

  /**
   * Semeia as categorias iniciais se a aba Categorias estiver vazia.
   * Idempotente: não duplica nada se já houver linhas.
   * Retorna quantas categorias foram criadas.
   */
  seedCategoriesIfEmpty: function(ss) {
    var catSheet = ss.getSheetByName(SpreadsheetRepository.SHEET_CATEGORIAS);
    if (!catSheet) return 0;
    if (catSheet.getLastRow() > 1) return 0;

    var now = Utils.nowIso();
    for (var i = 0; i < this.INITIAL_CATEGORIES.length; i++) {
      var cat = this.INITIAL_CATEGORIES[i];
      var catId = 'CAT-00' + (i + 1);
      catSheet.appendRow([catId, cat.nome, cat.variacoes, 'ATIVO', now]);
    }
    SpreadsheetApp.flush();
    Utils.logInfo('Categorias iniciais semeadas na aba Categorias.', {
      quantidade: this.INITIAL_CATEGORIES.length
    });
    return this.INITIAL_CATEGORIES.length;
  },

  /**
   * Inicializa ou valida a infraestrutura no Google Drive e Google Sheets.
   * Totalmente idempotente e protegido por LockService.getScriptLock().
   */
  setupIfNeeded: function() {
    var lock = LockService.getScriptLock();
    var hasLock = false;

    try {
      // Bloqueio de concorrência com timeout de 30 segundos
      hasLock = lock.waitLock(30000);
      if (!hasLock) {
        throw new Error('Tempo limite excedido aguardando liberação do lock de inicialização.');
      }

      var props = PropertiesService.getScriptProperties();
      var spreadsheetId = props.getProperty('SPREADSHEET_ID');
      var backupFileId = props.getProperty('BACKUP_FILE_ID');

      // 1. Verificar se os arquivos já existem fisicamente no Google Drive
      if (spreadsheetId && backupFileId) {
        try {
          var existingSS = DriveApp.getFileById(spreadsheetId);
          var existingBackup = DriveApp.getFileById(backupFileId);

          if (existingSS && existingBackup) {
            Utils.logInfo('Ambiente já configurado e ativo. Reutilizando recursos existentes.');
            var ssInstance = SpreadsheetApp.openById(spreadsheetId);
            SpreadsheetRepository.ensureSheetsStructure(ssInstance);
            this.seedCategoriesIfEmpty(ssInstance);
            return Utils.responseSuccess(
              this.getConfigData(spreadsheetId, backupFileId, props.getProperty('FOLDER_ID')),
              'Ambiente já inicializado e recursos validados com sucesso.',
              'OK'
            );
          }
        } catch (checkErr) {
          Utils.logInfo('Recursos prévios não encontrados ou inacessíveis. Provisionando nova base.', checkErr);
        }
      }

      // 2. Localizar ou criar a pasta no Google Drive
      var folder = Utils.getOrCreateFolder(this.FOLDER_NAME);
      var folderId = folder.getId();

      // 3. Criar ou abrir a planilha de banco de dados
      var ss = SpreadsheetApp.create(this.SPREADSHEET_NAME);
      var ssId = ss.getId();
      var ssFile = DriveApp.getFileById(ssId);
      Utils.moveFileToFolder(ssFile, folder);

      // 4. Estruturar as 4 abas com cabeçalhos formatados
      SpreadsheetRepository.ensureSheetsStructure(ss);

      // 5. Popular a aba Categorias com as 6 categorias iniciais
      this.seedCategoriesIfEmpty(ss);
      var now = Utils.nowIso();

      // 6. Popular a aba Configuracoes
      var configSheet = ss.getSheetByName(SpreadsheetRepository.SHEET_CONFIGURACOES);
      configSheet.appendRow(['EMPRESA_NOME', this.COMPANY_NAME]);
      configSheet.appendRow(['ESQUEMA_VERSAO', this.SCHEMA_VERSION]);
      configSheet.appendRow(['INICIALIZADO_EM', now]);
      configSheet.appendRow(['ULTIMO_BACKUP_EM', '']);

      // 7. Forçar gravação no Sheets antes de criar backup
      SpreadsheetApp.flush();

      // 8. Salvar propriedades de infraestrutura no escopo ScriptProperties
      props.setProperty('SPREADSHEET_ID', ssId);
      props.setProperty('FOLDER_ID', folderId);
      props.setProperty('WORKSPACE_INITIALIZED', 'true');
      props.setProperty('WORKSPACE_CONFIG_VERSION', this.SCHEMA_VERSION);
      props.setProperty('INICIALIZADO_EM', now);

      // 9. Criar o arquivo inicial de backup e gerar o primeiro snapshot
      var backupResult = BackupService.updateBackup(folder);
      var finalBackupFileId = props.getProperty('BACKUP_FILE_ID') || '';

      var configData = this.getConfigData(ssId, finalBackupFileId, folderId, now);

      Utils.logInfo('Ambiente Kabum Stock inicializado com sucesso!', {
        spreadsheetId: ssId,
        backupFileId: finalBackupFileId,
        folderId: folderId
      });

      return Utils.responseSuccess(
        configData,
        'Ambiente e infraestrutura inicializados com sucesso no Google Drive.',
        backupResult.backupStatus,
        backupResult.error || ''
      );
    } catch (err) {
      Utils.logError('Erro crítico durante inicialização do ambiente:', err);
      return Utils.responseError('Falha ao inicializar ambiente: ' + (err.message || String(err)));
    } finally {
      if (hasLock) {
        lock.releaseLock();
      }
    }
  }
};
