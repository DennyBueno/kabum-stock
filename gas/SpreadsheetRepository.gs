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
  SHEET_VENDAS: 'Vendas',

  // Cabeçalhos contratuais definidos na arquitetura
  CATEGORIAS_HEADERS: ['categoria_id', 'nome', 'variacoes', 'status', 'criado_em'],
  PRODUTOS_HEADERS: ['produto_id', 'nome', 'categoria_id', 'tamanho_variacao', 'estoque_minimo', 'status', 'criado_em', 'atualizado_em', 'saldo_atual'],
  MOVIMENTACOES_HEADERS: ['ordem_registro', 'movimentacao_id', 'request_id', 'data_hora', 'produto_id', 'tipo', 'quantidade', 'responsavel', 'observacao', 'entrada', 'saida', 'produto_nome'],
  CONFIGURACOES_HEADERS: ['chave', 'valor'],
  VENDAS_HEADERS: ['produto_id', 'produto', 'tamanho', 'total_vendido', 'total_entradas', 'saldo_atual', 'status', 'total_movimentado'],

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
      { name: this.SHEET_CONFIGURACOES, headers: this.CONFIGURACOES_HEADERS },
      { name: this.SHEET_VENDAS, headers: this.VENDAS_HEADERS }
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

      // Acrescenta colunas novas ao final do cabeçalho (nunca reordena nem apaga).
      // Protegido: uma falha de migração não pode impedir o app de abrir.
      try {
        var criadas = this.ensureColumns(sheet, sheetDef.headers);
        if (criadas.length > 0) {
          this.backfillDerivedColumns(ss);
        }
      } catch (migracaoErr) {
        Utils.logError('Falha ao migrar colunas da aba ' + sheetDef.name + ':', migracaoErr);
      }
    }

    // Popula a aba Vendas na primeira execução (ou se ela estiver só com o cabeçalho)
    var vendasSheet = ss.getSheetByName(this.SHEET_VENDAS);
    if (vendasSheet && vendasSheet.getLastRow() <= 1) {
      try {
        this.refreshSalesSheet(ss);
      } catch (vendasErr) {
        Utils.logError('Falha ao popular a aba Vendas.', vendasErr);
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
        // Ignora a linha de TOTAIS da aba Movimentacoes (não tem id de movimentação)
        if (rowObj.movimentacao_id !== undefined && String(rowObj.movimentacao_id).trim() === '') {
          continue;
        }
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
   * Converte índice de coluna (1-based) na letra correspondente (A, B, ... AA).
   */
  columnLetter: function(colNumber) {
    var letra = '';
    var n = colNumber;
    while (n > 0) {
      var resto = (n - 1) % 26;
      letra = String.fromCharCode(65 + resto) + letra;
      n = Math.floor((n - 1) / 26);
    }
    return letra;
  },

  /**
   * Garante que a aba possua todas as colunas esperadas, acrescentando as que
   * faltarem AO FINAL do cabeçalho. Idempotente e não destrutivo: nunca
   * reordena nem apaga colunas existentes.
   * Retorna a lista de colunas criadas (vazia quando nada faltava).
   */
  ensureColumns: function(sheet, expectedHeaders) {
    var lastCol = sheet.getLastColumn();
    if (lastCol < 1) return [];

    var atuais = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
      return String(h).trim();
    });

    var faltando = [];
    for (var i = 0; i < expectedHeaders.length; i++) {
      if (atuais.indexOf(expectedHeaders[i]) === -1) {
        faltando.push(expectedHeaders[i]);
      }
    }
    if (faltando.length === 0) return [];

    var headerRange = sheet.getRange(1, lastCol + 1, 1, faltando.length);
    headerRange.setValues([faltando]);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#7c3aed');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);

    Utils.logInfo('Colunas acrescentadas na aba ' + sheet.getName() + ': ' + faltando.join(', '));
    return faltando;
  },

  /**
   * Preenche as colunas derivadas após uma migração de esquema:
   *   - Movimentacoes.entrada / saida  (a partir de tipo + quantidade)
   *   - Produtos.saldo_atual           (entradas - saídas por produto)
   * Roda uma única vez, logo depois de as colunas serem criadas.
   */
  backfillDerivedColumns: function(ss) {
    var movSheet = ss.getSheetByName(this.SHEET_MOVIMENTACOES);
    var prodSheet = ss.getSheetByName(this.SHEET_PRODUTOS);
    var saldoPorProduto = {};
    var nomePorProduto = {};

    // 1. Mapa produto_id -> "Nome (TAM)" para a coluna produto_nome
    if (prodSheet && prodSheet.getLastRow() > 1) {
      var refCols = prodSheet.getLastColumn();
      var refHeaders = prodSheet.getRange(1, 1, 1, refCols).getValues()[0].map(String);
      var rId = refHeaders.indexOf('produto_id');
      var rNome = refHeaders.indexOf('nome');
      var rTam = refHeaders.indexOf('tamanho_variacao');

      if (rId !== -1 && rNome !== -1) {
        var refDados = prodSheet.getRange(2, 1, prodSheet.getLastRow() - 1, refCols).getValues();
        for (var q = 0; q < refDados.length; q++) {
          var pidRef = String(refDados[q][rId] || '').trim();
          if (!pidRef) continue;
          var nomeRef = String(refDados[q][rNome] || '').trim();
          var tamRef = rTam !== -1 ? String(refDados[q][rTam] || '').trim() : '';
          nomePorProduto[pidRef] = tamRef ? nomeRef + ' (' + tamRef + ')' : nomeRef;
        }
      }
    }

    // 2. Movimentacoes: entrada, saida e produto_nome
    if (movSheet && movSheet.getLastRow() > 1) {
      var movLastCol = movSheet.getLastColumn();
      var movHeaders = movSheet.getRange(1, 1, 1, movLastCol).getValues()[0].map(String);
      var iId = movHeaders.indexOf('movimentacao_id');
      var iProd = movHeaders.indexOf('produto_id');
      var iTipo = movHeaders.indexOf('tipo');
      var iQtd = movHeaders.indexOf('quantidade');
      var iEnt = movHeaders.indexOf('entrada');
      var iSai = movHeaders.indexOf('saida');
      var iNome = movHeaders.indexOf('produto_nome');

      if (iTipo !== -1 && iQtd !== -1 && iEnt !== -1 && iSai !== -1) {
        var n = movSheet.getLastRow() - 1;
        var dados = movSheet.getRange(2, 1, n, movLastCol).getValues();
        var entVals = [];
        var saiVals = [];
        var nomeVals = [];

        for (var r = 0; r < dados.length; r++) {
          var tipo = String(dados[r][iTipo] || '').trim().toUpperCase();
          var qtd = Number(dados[r][iQtd]) || 0;
          // Linha de TOTAIS (sem id) não entra no cálculo
          var temId = iId === -1 || String(dados[r][iId] || '').trim() !== '';

          var ehEntrada =
            tipo === 'ENTRADA' || tipo === 'ENTRADA_INICIAL' || tipo === 'AJUSTE_POSITIVO' || tipo === 'AJUSTE';
          var entrada = temId && ehEntrada ? qtd : 0;
          var saida = temId && !ehEntrada ? qtd : 0;

          entVals.push([entrada]);
          saiVals.push([saida]);

          var pid = iProd !== -1 ? String(dados[r][iProd] || '').trim() : '';
          nomeVals.push([temId ? (nomePorProduto[pid] || pid) : '']);

          if (temId && pid) {
            saldoPorProduto[pid] = (saldoPorProduto[pid] || 0) + entrada - saida;
          }
        }

        movSheet.getRange(2, iEnt + 1, n, 1).setValues(entVals);
        movSheet.getRange(2, iSai + 1, n, 1).setValues(saiVals);
        if (iNome !== -1) {
          movSheet.getRange(2, iNome + 1, n, 1).setValues(nomeVals);
        }
      }
    }

    // 3. Produtos: saldo_atual = entradas - saidas
    if (prodSheet && prodSheet.getLastRow() > 1) {
      var prodLastCol = prodSheet.getLastColumn();
      var prodHeaders = prodSheet.getRange(1, 1, 1, prodLastCol).getValues()[0].map(String);
      var pId = prodHeaders.indexOf('produto_id');
      var pSaldo = prodHeaders.indexOf('saldo_atual');

      if (pId !== -1 && pSaldo !== -1) {
        var pn = prodSheet.getLastRow() - 1;
        var prodDados = prodSheet.getRange(2, 1, pn, prodLastCol).getValues();
        var saldoVals = [];
        for (var p2 = 0; p2 < prodDados.length; p2++) {
          var produtoId = String(prodDados[p2][pId] || '').trim();
          saldoVals.push([saldoPorProduto[produtoId] || 0]);
        }
        prodSheet.getRange(2, pSaldo + 1, pn, 1).setValues(saldoVals);
      }
    }

    SpreadsheetApp.flush();
    Utils.logInfo('Retrocálculo das colunas derivadas concluído (entrada/saida/saldo_atual/produto_nome).');
  },

  /**
   * Reescreve a aba Vendas: uma linha por produto (inclusive os desativados),
   * com o total vendido, o total de entradas e o saldo atual.
   *
   * Produtos desativados permanecem na aba com a linha em vermelho — o
   * histórico de vendas não pode desaparecer só porque o item saiu do catálogo.
   */
  refreshSalesSheet: function(ss) {
    var sheet = ss ? ss.getSheetByName(this.SHEET_VENDAS) : null;
    if (!sheet) return;

    var products = this.readAllRows(this.SHEET_PRODUTOS);
    var movements = this.readAllRows(this.SHEET_MOVIMENTACOES);

    // Agrega por produto: SAIDA conta como venda; entradas abastecem o saldo.
    var porProduto = {};
    for (var m = 0; m < movements.length; m++) {
      var mov = movements[m];
      var pid = String(mov.produto_id || '').trim();
      if (!pid) continue;

      if (!porProduto[pid]) porProduto[pid] = { vendido: 0, entradas: 0 };
      var tipo = String(mov.tipo || '').trim().toUpperCase();
      var qtd = Number(mov.quantidade) || 0;

      if (tipo === 'SAIDA') {
        porProduto[pid].vendido += qtd;
      } else if (tipo === 'ENTRADA' || tipo === 'ENTRADA_INICIAL' || tipo === 'AJUSTE_POSITIVO') {
        porProduto[pid].entradas += qtd;
      }
    }

    var linhas = [];
    for (var i = 0; i < products.length; i++) {
      var prod = products[i];
      var idProd = String(prod.produto_id || '').trim();
      if (!idProd) continue;

      var agg = porProduto[idProd] || { vendido: 0, entradas: 0 };
      var saldoCol = Number(prod.saldo_atual);
      var saldo = isNaN(saldoCol) ? agg.entradas - agg.vendido : saldoCol;
      var ativo = String(prod.status || '').trim().toUpperCase() === 'ATIVO';

      linhas.push({
        produto_id: idProd,
        produto: String(prod.nome || ''),
        tamanho: String(prod.tamanho_variacao || ''),
        total_vendido: agg.vendido,
        total_entradas: agg.entradas,
        saldo_atual: saldo,
        status: ativo ? 'ATIVO' : 'INATIVO'
      });
    }

    // Mais vendidos primeiro: é a leitura que o relatório de vendas pede.
    linhas.sort(function (a, b) {
      return b.total_vendido - a.total_vendido;
    });

    var headers = this.VENDAS_HEADERS;
    var totalLinhas = linhas.length + 1; // cabeçalho + produtos
    sheet.clear();

    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#7c3aed');
    headerRange.setFontColor('#ffffff');
    sheet.setFrozenRows(1);

    if (linhas.length > 0) {
      var valores = [];
      for (var l = 0; l < linhas.length; l++) {
        var r = linhas[l];
        valores.push([
          r.produto_id,
          r.produto,
          r.tamanho,
          r.total_vendido,
          r.total_entradas,
          r.saldo_atual,
          r.status,
          r.total_vendido + r.total_entradas
        ]);
      }
      sheet.getRange(2, 1, valores.length, headers.length).setValues(valores);

      // Faixas alternadas: leitura em formato de tabela, sem banding manual.
      for (var z = 0; z < linhas.length; z++) {
        var faixa = z % 2 === 0 ? '#ffffff' : '#f7f7fa';
        sheet.getRange(z + 2, 1, 1, headers.length).setBackground(faixa).setFontColor('#111827');
      }

      // Produtos excluídos do catálogo ficam em vermelho, sem sair do relatório.
      // Aplicado DEPOIS da zebra para a marcação nunca ser sobrescrita.
      for (var v = 0; v < linhas.length; v++) {
        if (linhas[v].status !== 'ATIVO') {
          sheet
            .getRange(v + 2, 1, 1, headers.length)
            .setBackground('#fecaca')
            .setFontColor('#991b1b')
            .setFontStyle('italic');
        }
      }

      // Filtro sobre a tabela (cabeçalho + linhas), como uma tabela do Sheets.
      try {
        var filtroExistente = sheet.getFilter();
        if (filtroExistente) filtroExistente.remove();
        sheet.getRange(1, 1, linhas.length + 1, headers.length).createFilter();
      } catch (filtroErr) {
        Utils.logInfo('Não foi possível aplicar filtro na aba Vendas.', filtroErr);
      }
    }

    // Linha de totais
    var totalRow = totalLinhas + 1;
    var rotulo = [];
    for (var c = 0; c < headers.length; c++) rotulo.push('');
    rotulo[1] = 'TOTAIS';
    sheet.getRange(totalRow, 1, 1, headers.length).setValues([rotulo]);

    if (linhas.length > 0) {
      var ultima = totalLinhas;
      sheet.getRange(totalRow, 4).setFormula('=SUM(D2:D' + ultima + ')');
      sheet.getRange(totalRow, 5).setFormula('=SUM(E2:E' + ultima + ')');
      sheet.getRange(totalRow, 6).setFormula('=SUM(F2:F' + ultima + ')');
      sheet.getRange(totalRow, 8).setFormula('=SUM(H2:H' + ultima + ')');
    }
    sheet.getRange(totalRow, 1, 1, headers.length).setFontWeight('bold').setBackground('#ede9fe');
  },

  /**
   * Reescreve a linha de TOTAIS ao final da aba Movimentacoes com a soma de
   * entradas e saídas. A linha fica sempre por último e é ignorada nas leituras
   * por não possuir movimentacao_id.
   */
  /**
   * Atualiza as abas derivadas (totais de movimentação e painel de vendas).
   * Deve ser chamado FORA do lock: são várias operações de planilha.
   */
  refreshDerivedSheets: function() {
    var ss = this.getSpreadsheet();
    try {
      this.refreshMovementTotals(ss.getSheetByName(this.SHEET_MOVIMENTACOES));
    } catch (e1) {
      Utils.logError('Falha ao recalcular a linha de TOTAIS.', e1);
    }
    try {
      this.refreshSalesSheet(ss);
    } catch (e2) {
      Utils.logError('Falha ao recalcular a aba Vendas.', e2);
    }
  },

  refreshMovementTotals: function(sheet) {
    if (!sheet) return;
    var lastCol = sheet.getLastColumn();
    if (lastCol < 1 || sheet.getLastRow() < 1) return;

    var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    var iId = headers.indexOf('movimentacao_id');
    var iData = headers.indexOf('data_hora');
    var iEnt = headers.indexOf('entrada');
    var iSai = headers.indexOf('saida');
    if (iId === -1 || iEnt === -1 || iSai === -1) return;

    // Remove linhas de totais anteriores (id vazio)
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var ids = sheet.getRange(2, iId + 1, lastRow - 1, 1).getValues();
      for (var r = ids.length - 1; r >= 0; r--) {
        if (String(ids[r][0]).trim() === '') {
          sheet.deleteRow(r + 2);
        }
      }
    }

    var ultimaLinhaDados = sheet.getLastRow();
    var totalRow = ultimaLinhaDados + 1;

    var linha = [];
    for (var c = 0; c < lastCol; c++) linha.push('');
    if (iData !== -1) linha[iData] = 'TOTAIS';
    sheet.getRange(totalRow, 1, 1, lastCol).setValues([linha]);

    var entCol = this.columnLetter(iEnt + 1);
    var saiCol = this.columnLetter(iSai + 1);
    if (ultimaLinhaDados >= 2) {
      sheet.getRange(totalRow, iEnt + 1).setFormula('=SUM(' + entCol + '2:' + entCol + ultimaLinhaDados + ')');
      sheet.getRange(totalRow, iSai + 1).setFormula('=SUM(' + saiCol + '2:' + saiCol + ultimaLinhaDados + ')');
    } else {
      sheet.getRange(totalRow, iEnt + 1).setValue(0);
      sheet.getRange(totalRow, iSai + 1).setValue(0);
    }

    sheet.getRange(totalRow, 1, 1, lastCol).setFontWeight('bold').setBackground('#ede9fe');
  },

  /**
   * Migração da aba Movimentacoes para o esquema com ordem_registro.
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
