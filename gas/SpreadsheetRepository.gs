// ─────────────────────────────────────────────────────────────────────────────
// gas/SpreadsheetRepository.gs
// Camada de acesso e abstração das planilhas Google Sheets.
// ─────────────────────────────────────────────────────────────────────────────

var SpreadsheetRepository = {
  // Nomes oficiais das abas
  SHEET_CATEGORIAS: 'Categorias',
  SHEET_PRODUTOS: 'Produtos',
  SHEET_MOVIMENTACOES: 'Movimentacoes',
  SHEET_CONFIGURACOES: 'Configuracoes',

  // Cabeçalhos contratuais definidos na arquitetura
  CATEGORIAS_HEADERS: ['categoria_id', 'nome', 'variacoes', 'status', 'criado_em'],
  PRODUTOS_HEADERS: ['produto_id', 'nome', 'categoria_id', 'tamanho_variacao', 'estoque_minimo', 'status', 'criado_em', 'atualizado_em'],
  MOVIMENTACOES_HEADERS: ['ordem_registro', 'movimentacao_id', 'request_id', 'data_hora', 'produto_id', 'tipo', 'quantidade', 'responsavel', 'observacao'],
  CONFIGURACOES_HEADERS: ['chave', 'valor'],

  /**
   * Obtém a instância da planilha principal utilizando o ID gravado em ScriptProperties.
   */
  getSpreadsheet: function() {
    var props = PropertiesService.getScriptProperties();
    var spreadsheetId = props.getProperty('SPREADSHEET_ID');
    if (!spreadsheetId) {
      throw new Error('Planilha não encontrada. Execute initialize() previamente.');
    }
    return SpreadsheetApp.openById(spreadsheetId);
  },

  /**
   * Garante a presença das 4 abas estruturadas, com cabeçalhos formatados e linha congelada.
   */
  ensureSheetsStructure: function(ss) {
    var requiredSheets = [
      { name: this.SHEET_CATEGORIAS, headers: this.CATEGORIAS_HEADERS },
      { name: this.SHEET_PRODUTOS, headers: this.PRODUTOS_HEADERS },
      { name: this.SHEET_MOVIMENTACOES, headers: this.MOVIMENTACOES_HEADERS },
      { name: this.SHEET_CONFIGURACOES, headers: this.CONFIGURACOES_HEADERS }
    ];

    for (var i = 0; i < requiredSheets.length; i++) {
      var sheetDef = requiredSheets[i];
      var sheet = ss.getSheetByName(sheetDef.name);

      if (!sheet) {
        sheet = ss.insertSheet(sheetDef.name);
      }

      // Se a aba estiver vazia, grava os cabeçalhos
      if (sheet.getLastRow() === 0) {
        var headerRange = sheet.getRange(1, 1, 1, sheetDef.headers.length);
        headerRange.setValues([sheetDef.headers]);
        headerRange.setFontWeight('bold');
        headerRange.setBackground('#7c3aed'); // Roxo Kabum
        headerRange.setFontColor('#ffffff');
        sheet.setFrozenRows(1);
      } else if (sheetDef.name === this.SHEET_MOVIMENTACOES) {
        // Migração defensiva e idempotente da aba Movimentacoes
        this.migrateMovimentacoesIfNeeded(sheet);
      }
    }

    // Remove a aba padrão inicial criada pelo Google (ex: "Página1" ou "Sheet1") se vazia
    var allSheets = ss.getSheets();
    for (var j = 0; j < allSheets.length; j++) {
      var s = allSheets[j];
      var sName = s.getName();
      if ((sName === 'Página1' || sName === 'Sheet1') && allSheets.length > 4) {
        try {
          ss.deleteSheet(s);
        } catch (e) {
          // Ignora se não for possível deletar
        }
      }
    }
  },

  /**
   * Lê todas as linhas de uma aba e converte para uma lista de objetos baseados nos cabeçalhos.
   */
  readAllRows: function(sheetName) {
    var ss = this.getSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) return [];

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2 || lastCol < 1) return [];

    var data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = data[0];
    var rows = [];

    for (var i = 1; i < data.length; i++) {
      var rowData = data[i];
      var rowObj = {};
      var hasData = false;
      for (var c = 0; c < headers.length; c++) {
        var val = rowData[c];
        rowObj[headers[c]] = val !== undefined && val !== null ? val : '';
        if (val !== '' && val !== null && val !== undefined) {
          hasData = true;
        }
      }
      if (hasData) {
        rows.push(rowObj);
      }
    }
    return rows;
  },

  /**
   * Adiciona uma linha em uma aba a partir de um objeto mapeado para os cabeçalhos da aba.
   */
  appendRow: function(sheetName, rowObj) {
    var ss = this.getSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) throw new Error('Aba "' + sheetName + '" não existe.');

    var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    var rowArray = [];
    for (var i = 0; i < headers.length; i++) {
      var key = headers[i];
      rowArray.push(rowObj[key] !== undefined ? rowObj[key] : '');
    }

    sheet.appendRow(rowArray);
  },

  /**
   * Atualiza uma linha existente localizando pelo valor de uma coluna identificadora.
   */
  updateRowById: function(sheetName, idColumnName, idValue, updateFields) {
    var ss = this.getSpreadsheet();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) throw new Error('Aba "' + sheetName + '" não existe.');

    var lastRow = sheet.getLastRow();
    var lastCol = sheet.getLastColumn();
    if (lastRow < 2) return false;

    var data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
    var headers = data[0];
    var idColIdx = headers.indexOf(idColumnName);
    if (idColIdx === -1) throw new Error('Coluna ID "' + idColumnName + '" não encontrada.');

    for (var r = 1; r < data.length; r++) {
      if (String(data[r][idColIdx]) === String(idValue)) {
        for (var key in updateFields) {
          if (Object.prototype.hasOwnProperty.call(updateFields, key)) {
            var colIdx = headers.indexOf(key);
            if (colIdx !== -1) {
              sheet.getRange(r + 1, colIdx + 1).setValue(updateFields[key]);
            }
          }
        }
        return true;
      }
    }
    return false;
  },

  /**
   * Obtém o valor de uma chave na aba Configuracoes.
   */
  getConfigValue: function(key) {
    var rows = this.readAllRows(this.SHEET_CONFIGURACOES);
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].chave === key) {
        return rows[i].valor;
      }
    }
    return null;
  },

  /**
   * Define ou atualiza uma chave na aba Configuracoes.
   */
  setConfigValue: function(key, value) {
    var ss = this.getSpreadsheet();
    var sheet = ss.getSheetByName(this.SHEET_CONFIGURACOES);
    if (!sheet) return;

    var lastRow = sheet.getLastRow();
    if (lastRow >= 2) {
      var data = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
      for (var i = 0; i < data.length; i++) {
        if (data[i][0] === key) {
          sheet.getRange(i + 2, 2).setValue(value);
          return;
        }
      }
    }

    sheet.appendRow([key, value]);
  },

  /**
   * Executa a migração não destrutiva da aba Movimentacoes para incluir ordem_registro se ausente.
   * Sequência obrigatória em 5 etapas estritas com backup duplo (pré e pós-migração).
   */
  migrateMovimentacoesIfNeeded: function(sheet) {
    var lastCol = sheet.getLastColumn();
    var lastRow = sheet.getLastRow();
    if (lastCol < 1 || lastRow < 1) return;

    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    var colIdx = headers.indexOf('ordem_registro');
    if (colIdx !== -1) {
      return; // Já migrado
    }

    // Se houver apenas 1 linha (somente cabeçalhos legados sem dados)
    if (lastRow === 1) {
      var headerRange = sheet.getRange(1, 1, 1, this.MOVIMENTACOES_HEADERS.length);
      headerRange.setValues([this.MOVIMENTACOES_HEADERS]);
      headerRange.setFontWeight('bold');
      headerRange.setBackground('#7c3aed');
      headerRange.setFontColor('#ffffff');
      sheet.setFrozenRows(1);
      return;
    }

    // Caso a aba já contenha dados legados:
    // 1. Gerar e confirmar backup pré-migração
    var preBackup = BackupService.updateBackup();
    if (!preBackup.success) {
      Utils.logError('Migração abortada: falha ao gerar backup pré-migração.', preBackup.error);
      return;
    }

    // 2. Inserir coluna A não destrutivamente
    sheet.insertColumnBefore(1);
    sheet.getRange(1, 1).setValue('ordem_registro').setFontWeight('bold').setBackground('#7c3aed').setFontColor('#ffffff');

    // 3. Preencher sequencialmente as linhas 2..lastRow com números ordinais baseados na ordem física
    var dataRows = lastRow - 1;
    var orderValues = [];
    for (var r = 1; r <= dataRows; r++) {
      orderValues.push([r]);
    }
    sheet.getRange(2, 1, dataRows, 1).setValues(orderValues);
    SpreadsheetApp.flush();

    // 4. Gerar snapshot completo pós-migração com a nova coluna
    var postBackup = BackupService.updateBackup();

    // 5. Atualizar ScriptProperties somente após confirmação do backup pós-migração
    var props = PropertiesService.getScriptProperties();
    props.setProperty('ULTIMA_ORDEM_REGISTRO', String(dataRows));
    if (postBackup.success) {
      props.setProperty('ULTIMO_BACKUP_ORDEM_REGISTRO', String(dataRows));
      props.setProperty('ULTIMO_BACKUP_STATUS', 'OK');
      Utils.logInfo('Migração da aba Movimentacoes concluída e confirmada no backup com sucesso (' + dataRows + ' linhas).');
    } else {
      props.setProperty('ULTIMO_BACKUP_STATUS', 'FAILED');
      Utils.logError('Migração física realizada, mas backup pós-migração falhou.', postBackup.error);
    }
  },

  /**
   * Calcula o próximo número de ordem_registro com base em Math.max(cachedVal, maxSheetVal) + 1.
   *
   * DEVE ser chamado DENTRO de uma região já protegida pelo LockService externo do chamador.
   * NÃO adquire lock internamente para evitar aninhamento de locks.
   * NÃO atualiza ScriptProperties prematuramente; a persistência da propriedade ocorre
   * apenas após appendRow() e SpreadsheetApp.flush() através de commitOrdemRegistro().
   */
  getNextOrdemRegistro: function() {
    var props = PropertiesService.getScriptProperties();
    var cachedVal = parseInt(props.getProperty('ULTIMA_ORDEM_REGISTRO') || '0', 10);
    if (isNaN(cachedVal)) cachedVal = 0;

    var rows = this.readAllRows(this.SHEET_MOVIMENTACOES);
    var maxSheetVal = 0;
    for (var i = 0; i < rows.length; i++) {
      var ordemVal = parseInt(String(rows[i].ordem_registro || '0'), 10);
      if (!isNaN(ordemVal) && ordemVal > maxSheetVal) {
        maxSheetVal = ordemVal;
      }
    }

    var nextVal = Math.max(cachedVal, maxSheetVal) + 1;
    return nextVal;
  },

  /**
   * Confirma e persiste o contador ULTIMA_ORDEM_REGISTRO em ScriptProperties.
   * DEVE ser invocado sob o mesmo lock ativo SOMENTE APÓS SpreadsheetApp.flush().
   */
  commitOrdemRegistro: function(ordem) {
    if (typeof ordem === 'number' && !isNaN(ordem) && ordem > 0) {
      PropertiesService.getScriptProperties().setProperty('ULTIMA_ORDEM_REGISTRO', String(ordem));
    }
  }
};
