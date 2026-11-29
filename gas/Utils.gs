// ─────────────────────────────────────────────────────────────────────────────
// gas/Utils.gs
// Utilitários auxiliares do ecossistema Google Apps Script.
// ─────────────────────────────────────────────────────────────────────────────

var Utils = {
  /**
   * Gera um identificador único com prefixo (ex: PRD-A1B2C3D4, MOV-X1Y2Z3W4).
   */
  generateId: function(prefix) {
    var rawUuid = Utilities.getUuid().replace(/-/g, '').substring(0, 8).toUpperCase();
    return (prefix || 'ID') + '-' + rawUuid;
  },

  /**
   * Retorna a data e hora atual em formato ISO 8601 (UTC).
   */
  nowIso: function() {
    return new Date().toISOString();
  },

  /**
   * Obtém o e-mail do usuário ativo autenticado.
   */
  getUserEmail: function() {
    try {
      var active = Session.getActiveUser().getEmail();
      if (active) return active;
      var effective = Session.getEffectiveUser().getEmail();
      if (effective) return effective;
    } catch (e) {
      // Ignora falha de permissão e retorna padrão
    }
    return 'usuario@kabumstock.com';
  },

  /**
   * Propriedades por USUÁRIO.
   *
   * Cada conta que abre o app tem a própria base: a planilha é criada no Drive
   * de quem acessa. ScriptProperties é compartilhado por todos os usuários do
   * script (o primeiro que inicializa "contamina" os demais), então não serve
   * para um app multiempresa.
   *
   * Migração: a primeira execução depois desta mudança copia a base antiga
   * (dono único, em ScriptProperties) para as propriedades do dono. A flag fica
   * em ScriptProperties, logo só roda uma vez, na conta que já tinha os dados.
   */
  props: function() {
    var user = PropertiesService.getUserProperties();

    try {
      var script = PropertiesService.getScriptProperties();
      if (!script.getProperty('MIGRACAO_USERPROPS_CONCLUIDA')) {
        var chaves = [
          'SPREADSHEET_ID',
          'BACKUP_FILE_ID',
          'FOLDER_ID',
          'INICIALIZADO_EM',
          'ULTIMA_ORDEM_REGISTRO',
          'ULTIMO_BACKUP_ORDEM_REGISTRO',
          'ULTIMO_BACKUP_EM',
          'ULTIMO_BACKUP_STATUS',
          'WORKSPACE_CONFIG_VERSION'
        ];
        for (var i = 0; i < chaves.length; i++) {
          var valor = script.getProperty(chaves[i]);
          if (valor && !user.getProperty(chaves[i])) {
            user.setProperty(chaves[i], valor);
          }
        }
        script.setProperty('MIGRACAO_USERPROPS_CONCLUIDA', 'true');
      }
    } catch (e) {
      // Sem acesso às propriedades do script: segue apenas com as do usuário.
    }

    return user;
  },

  /**
   * Constrói resposta padronizada de sucesso.
   */
  /**
   * Adquire um LockService.Lock de forma segura.
   *
   * ATENÇÃO: Lock.waitLock() NÃO retorna booleano — ele lança exceção quando
   * estoura o tempo. Quem faz `hasLock = lock.waitLock(ms)` recebe undefined
   * (sempre falso) e o lock nunca é liberado no finally, travando as execuções
   * seguintes. tryLock() devolve false sem lançar.
   */
  acquireLock: function(lock, timeoutMs) {
    try {
      return lock.tryLock(timeoutMs || 8000) === true;
    } catch (e) {
      return false;
    }
  },

  responseSuccess: function(data, message, backupStatus, backupMessage) {
    return {
      success: true,
      data: data !== undefined ? data : null,
      message: message || 'Operação realizada com sucesso.',
      backupStatus: backupStatus || 'OK',
      backupMessage: backupMessage || ''
    };
  },

  /**
   * Constrói resposta padronizada de erro.
   */
  responseError: function(message, backupStatus, backupMessage) {
    return {
      success: false,
      data: null,
      message: message || 'Ocorreu um erro inesperado.',
      backupStatus: backupStatus || 'FAILED',
      backupMessage: backupMessage || ''
    };
  },

  /**
   * Localiza ou cria uma pasta no nível raiz do Google Drive.
   */
  getOrCreateFolder: function(folderName) {
    var folders = DriveApp.getRootFolder().getFoldersByName(folderName);
    if (folders.hasNext()) {
      return folders.next();
    }
    return DriveApp.createFolder(folderName);
  },

  /**
   * Move um arquivo para uma pasta específica no Google Drive.
   */
  moveFileToFolder: function(file, targetFolder) {
    try {
      if (typeof file.moveTo === 'function') {
        file.moveTo(targetFolder);
      } else {
        targetFolder.addFile(file);
        DriveApp.getRootFolder().removeFile(file);
      }
    } catch (e) {
      console.warn('[KabumStock] Aviso ao mover arquivo de pasta:', e);
    }
  },

  /**
   * Log de auditoria e informação.
   */
  logInfo: function(message, context) {
    if (context) {
      console.log('[KabumStock INFO] ' + message, JSON.stringify(context));
    } else {
      console.log('[KabumStock INFO] ' + message);
    }
  },

  /**
   * Log de erro.
   */
  logError: function(message, error) {
    console.error('[KabumStock ERROR] ' + message, error ? (error.stack || error.message || error) : '');
  }
};
