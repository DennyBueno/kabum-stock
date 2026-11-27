// ─────────────────────────────────────────────────────────────────────────────
// gas/BackupService.gs
// Serviço de contingência e cópia de segurança automatizada em JSON no Drive.
// ─────────────────────────────────────────────────────────────────────────────

var BackupService = {
  BACKUP_FILE_NAME: 'backup.json',

  /**
   * Obtém ou localiza o arquivo backup.json dentro da pasta Kabum Stock.
   */
  getBackupFile: function(folder) {
    var props = PropertiesService.getScriptProperties();
    var backupFileId = props.getProperty('BACKUP_FILE_ID');

    if (backupFileId) {
      try {
        return DriveApp.getFileById(backupFileId);
      } catch (e) {
        Utils.logInfo('Arquivo de backup gravado em properties não pôde ser aberto. Buscando por nome na pasta.');
      }
    }

    if (!folder) {
      var folderId = props.getProperty('FOLDER_ID');
      if (folderId) {
        try {
          folder = DriveApp.getFolderById(folderId);
        } catch (e) {
          folder = Utils.getOrCreateFolder('Kabum Stock');
        }
      } else {
        folder = Utils.getOrCreateFolder('Kabum Stock');
      }
    }

    var files = folder.getFilesByName(this.BACKUP_FILE_NAME);
    if (files.hasNext()) {
      var foundFile = files.next();
      props.setProperty('BACKUP_FILE_ID', foundFile.getId());
      return foundFile;
    }

    // Se não existir, cria o arquivo inicial
    var newFile = folder.createFile(this.BACKUP_FILE_NAME, '{}', MimeType.PLAIN_TEXT);
    props.setProperty('BACKUP_FILE_ID', newFile.getId());
    return newFile;
  },

  /**
   * Gera um snapshot consolidado de todas as abas e metadados do sistema.
   */
  generateSnapshot: function() {
    var categories = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);
    var products = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
    var movements = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_MOVIMENTACOES);
    var configs = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CONFIGURACOES);

    return {
      metadata: {
        empresa: 'Kabum Rock Bar',
        aplicacao: 'Kabum Stock',
        versao: '1.0.0',
        gerado_em: Utils.nowIso(),
        usuario_gerador: Utils.getUserEmail()
      },
      categorias: categories,
      produtos: products,
      movimentacoes: movements,
      configuracoes: configs
    };
  },

  /**
   * Atualiza o conteúdo de backup.json de forma atômica (sobrescrita setContent).
   * Não lança exceção impeditiva caso o Drive falhe, preservando a gravação no Sheets.
   */
  updateBackup: function(folder) {
    try {
      var backupFile = this.getBackupFile(folder);
      var snapshot = this.generateSnapshot();
      var jsonString = JSON.stringify(snapshot, null, 2);

      backupFile.setContent(jsonString);

      var timestamp = Utils.nowIso();
      var props = PropertiesService.getScriptProperties();
      props.setProperty('ULTIMO_BACKUP_EM', timestamp);
      props.setProperty('ULTIMO_BACKUP_STATUS', 'OK');
      SpreadsheetRepository.setConfigValue('ULTIMO_BACKUP_EM', timestamp);

      Utils.logInfo('Backup atualizado com sucesso no Google Drive: ' + backupFile.getId());
      return {
        success: true,
        backupStatus: 'OK',
        timestamp: timestamp
      };
    } catch (error) {
      Utils.logError('Falha ao atualizar backup.json no Google Drive:', error);
      try {
        PropertiesService.getScriptProperties().setProperty('ULTIMO_BACKUP_STATUS', 'FAILED');
      } catch (propErr) {}
      return {
        success: false,
        backupStatus: 'FAILED',
        error: String(error)
      };
    }
  },

  /**
   * Verifica fisicamente a existência, validade e sincronização do backup no Drive.
   * Retorna { valid: boolean, reason?: string }
   */
  verifyPhysicalBackup: function(requiredOrdem) {
    var props = PropertiesService.getScriptProperties();
    var status = props.getProperty('ULTIMO_BACKUP_STATUS');
    if (status !== 'OK') {
      return { valid: false, reason: 'Status não é OK (' + status + ')' };
    }

    var backupFileId = props.getProperty('BACKUP_FILE_ID');
    if (!backupFileId) {
      return { valid: false, reason: 'BACKUP_FILE_ID não definido' };
    }

    try {
      var file = DriveApp.getFileById(backupFileId);
      if (!file) {
        return { valid: false, reason: 'Arquivo de backup não encontrado no Drive' };
      }
      if (typeof file.isTrashed === 'function' && file.isTrashed()) {
        return { valid: false, reason: 'Arquivo de backup está na lixeira do Drive' };
      }
    } catch (e) {
      return { valid: false, reason: 'Erro ao acessar arquivo no Drive: ' + (e.message || String(e)) };
    }

    if (requiredOrdem !== undefined && requiredOrdem !== null && !isNaN(requiredOrdem)) {
      var watermark = parseInt(props.getProperty('ULTIMO_BACKUP_ORDEM_REGISTRO') || '0', 10);
      if (isNaN(watermark) || watermark < requiredOrdem) {
        return { valid: false, reason: 'Watermark (' + watermark + ') inferior à ordem requerida (' + requiredOrdem + ')' };
      }
    }

    return { valid: true };
  }
};
