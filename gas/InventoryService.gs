// ─────────────────────────────────────────────────────────────────────────────
// gas/InventoryService.gs
// Serviço de movimentação de estoque, cálculo dinâmico de saldos e indicadores.
// ─────────────────────────────────────────────────────────────────────────────

var InventoryService = {
  /**
   * Consulta o histórico de movimentações com filtros opcionais e enriquecimento de dados.
   */
  getMovements: function(filters) {
    var rawMovements = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_MOVIMENTACOES);
    var rawProducts = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
    var rawCategories = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);

    var catMap = {};
    for (var c = 0; c < rawCategories.length; c++) {
      catMap[String(rawCategories[c].categoria_id)] = String(rawCategories[c].nome);
    }

    var prodMap = {};
    for (var p = 0; p < rawProducts.length; p++) {
      var prod = rawProducts[p];
      var pid = String(prod.produto_id);
      prodMap[pid] = {
        nome: String(prod.nome),
        categoria_nome: catMap[String(prod.categoria_id)] || '',
        tamanho: String(prod.tamanho_variacao || '')
      };
    }

    // Agrupar movimentações por produto para cálculo cronológico dos saldos
    var movementsByProduct = {};
    for (var i = 0; i < rawMovements.length; i++) {
      var rm = rawMovements[i];
      var pid = String(rm.produto_id);
      if (!movementsByProduct[pid]) {
        movementsByProduct[pid] = [];
      }
      movementsByProduct[pid].push(rm);
    }

    var list = [];

    // Calcular saldos cronológicos para cada produto
    for (var prodId in movementsByProduct) {
      if (Object.prototype.hasOwnProperty.call(movementsByProduct, prodId)) {
        var pMovements = movementsByProduct[prodId];

        // Ordenação determinística ascendente (data_hora asc, desempate por movimentacao_id asc)
        pMovements.sort(function(a, b) {
          var tDiff = new Date(a.data_hora).getTime() - new Date(b.data_hora).getTime();
          if (tDiff !== 0) return tDiff;
          return String(a.movimentacao_id).localeCompare(String(b.movimentacao_id));
        });

        var runningBalance = 0;
        for (var j = 0; j < pMovements.length; j++) {
          var m = pMovements[j];
          var qtd = Number(m.quantidade) || 0;
          var saldoAnterior = runningBalance;
          var delta = 0;

          var mTipo = String(m.tipo).toUpperCase();
          switch (mTipo) {
            case 'ENTRADA_INICIAL':
            case 'ENTRADA':
            case 'AJUSTE_POSITIVO':
            case 'AJUSTE':
              delta = qtd;
              break;
            case 'SAIDA':
            case 'AJUSTE_NEGATIVO':
              delta = -qtd;
              break;
          }

          var saldoResultante = saldoAnterior + delta;
          runningBalance = saldoResultante;

          var prodInfo = prodMap[prodId] || { nome: 'Produto Desconhecido', categoria_nome: '', tamanho: '' };

          list.push({
            movimentacao_id: String(m.movimentacao_id),
            request_id: String(m.request_id),
            data_hora: String(m.data_hora),
            produto_id: prodId,
            produto_nome: prodInfo.nome,
            categoria_nome: prodInfo.categoria_nome,
            tamanho: prodInfo.tamanho,
            tipo: mTipo,
            quantidade: qtd,
            saldo_anterior: saldoAnterior,
            saldo_resultante: saldoResultante,
            responsavel: String(m.responsavel || ''),
            observacao: String(m.observacao || '')
          });
        }
      }
    }

    // Aplicação dos filtros
    if (filters) {
      if (filters.produto_id) {
        list = list.filter(function(item) { return item.produto_id === String(filters.produto_id); });
      }
      if (filters.tipo) {
        list = list.filter(function(item) { return item.tipo === String(filters.tipo); });
      }
      if (filters.data_inicio) {
        var startTs = new Date(filters.data_inicio).getTime();
        list = list.filter(function(item) { return new Date(item.data_hora).getTime() >= startTs; });
      }
      if (filters.data_fim) {
        var endTs = new Date(filters.data_fim).getTime();
        list = list.filter(function(item) { return new Date(item.data_hora).getTime() <= endTs; });
      }
    }

    // Ordenação determinística decrescente de data/hora (desempate por movimentacao_id desc)
    list.sort(function(a, b) {
      var timeDiff = new Date(b.data_hora).getTime() - new Date(a.data_hora).getTime();
      if (timeDiff !== 0) return timeDiff;
      return String(b.movimentacao_id).localeCompare(String(a.movimentacao_id));
    });

    return list;
  },

  /**
   * Registra uma movimentação transacional de estoque com LockService e idempotência atômica.
   */
  registerMovement: function(payload) {
    if (!payload) return Utils.responseError('Payload inválido.');

    var requestId = String(payload.request_id || '').trim();
    if (!requestId) return Utils.responseError('O campo request_id é obrigatório para garantir idempotência.');

    var produtoId = String(payload.produto_id || '').trim();
    if (!produtoId) return Utils.responseError('O ID do produto é obrigatório.');

    var tipo = String(payload.tipo || '').trim().toUpperCase();
    var validTypes = ['ENTRADA', 'SAIDA', 'AJUSTE_POSITIVO', 'AJUSTE_NEGATIVO', 'AJUSTE', 'ENTRADA_INICIAL'];
    if (validTypes.indexOf(tipo) === -1) {
      return Utils.responseError('Tipo de movimentação inválido (' + tipo + ').');
    }

    var quantidade = Number(payload.quantidade);
    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      return Utils.responseError('A quantidade deve ser um número inteiro maior que zero.');
    }

    var lock = LockService.getScriptLock();
    var hasLock = false;

    try {
      hasLock = lock.waitLock(30000);
      if (!hasLock) {
        return Utils.responseError('Servidor ocupado processando outra transação. Tente novamente.');
      }

      // 1. Idempotência sob lock: verificar se o request_id já existe
      var existingMovements = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_MOVIMENTACOES);
      for (var mIdx = 0; mIdx < existingMovements.length; mIdx++) {
        if (String(existingMovements[mIdx].request_id) === requestId) {
          Utils.logInfo('Idempotência detectada para request_id: ' + requestId);
          var prev = existingMovements[mIdx];
          return Utils.responseSuccess(
            {
              movimentacao_id: String(prev.movimentacao_id),
              request_id: requestId,
              data_hora: String(prev.data_hora),
              produto_id: String(prev.produto_id),
              tipo: String(prev.tipo),
              quantidade: Number(prev.quantidade) || 0,
              saldo_anterior: 0,
              saldo_resultante: 0,
              responsavel: String(prev.responsavel || ''),
              observacao: String(prev.observacao || '')
            },
            'Movimentação já registrada anteriormente (idempotência preservada).',
            'SKIPPED'
          );
        }
      }

      // 2. Localizar produto e checar status ativo
      var products = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
      var targetProduct = null;
      for (var pIdx = 0; pIdx < products.length; pIdx++) {
        if (String(products[pIdx].produto_id) === produtoId) {
          targetProduct = products[pIdx];
          break;
        }
      }

      if (!targetProduct) return Utils.responseError('Produto não encontrado.');
      if (String(targetProduct.status).toUpperCase() !== 'ATIVO') {
        return Utils.responseError('Produtos inativos não podem receber movimentações de estoque.');
      }

      // 3. Calcular saldo atual auditável do produto
      var currentStock = 0;
      for (var e = 0; e < existingMovements.length; e++) {
        var exMov = existingMovements[e];
        if (String(exMov.produto_id) === produtoId) {
          var q = Number(exMov.quantidade) || 0;
          switch (String(exMov.tipo).toUpperCase()) {
            case 'ENTRADA_INICIAL':
            case 'ENTRADA':
            case 'AJUSTE_POSITIVO':
            case 'AJUSTE':
              currentStock += q;
              break;
            case 'SAIDA':
            case 'AJUSTE_NEGATIVO':
              currentStock -= q;
              break;
          }
        }
      }

      // 4. REGRA MANDATÓRIA: Bloqueio de saída ou ajuste negativo superior ao saldo disponível
      if (tipo === 'SAIDA' && quantidade > currentStock) {
        return Utils.responseError(
          'Operação recusada: a saída de ' + quantidade + ' unidade(s) é superior ao saldo disponível em estoque (' + currentStock + ' unidade(s)).'
        );
      }

      if (tipo === 'AJUSTE_NEGATIVO' && quantidade > currentStock) {
        return Utils.responseError(
          'Operação recusada: o ajuste negativo de ' + quantidade + ' unidade(s) é superior ao saldo disponível em estoque (' + currentStock + ' unidade(s)).'
        );
      }

      var resultingStock = currentStock;
      if (tipo === 'ENTRADA' || tipo === 'ENTRADA_INICIAL' || tipo === 'AJUSTE_POSITIVO') {
        resultingStock = currentStock + quantidade;
      } else if (tipo === 'SAIDA' || tipo === 'AJUSTE_NEGATIVO') {
        resultingStock = currentStock - quantidade;
      } else if (tipo === 'AJUSTE') {
        resultingStock = currentStock + quantidade;
        if (resultingStock < 0) {
          return Utils.responseError('Ajuste recusado: resultaria em estoque negativo (' + resultingStock + ').');
        }
      }

      var now = Utils.nowIso();
      var movId = Utils.generateId('MOV');
      var userEmail = Utils.getUserEmail();
      var obs = String(payload.observacao || '').trim();

      // 5. Gravar a movimentação na planilha
      SpreadsheetRepository.appendRow(SpreadsheetRepository.SHEET_MOVIMENTACOES, {
        movimentacao_id: movId,
        request_id: requestId,
        data_hora: now,
        produto_id: produtoId,
        tipo: tipo,
        quantidade: quantidade,
        responsavel: userEmail,
        observacao: obs
      });

      // Atualizar data de alteração do produto
      SpreadsheetRepository.updateRowById(SpreadsheetRepository.SHEET_PRODUTOS, 'produto_id', produtoId, {
        atualizado_em: now
      });

      SpreadsheetApp.flush();

      // 6. Atualizar cópia de segurança backup.json
      var backupRes = BackupService.updateBackup();

      var newMovement = {
        movimentacao_id: movId,
        request_id: requestId,
        data_hora: now,
        produto_id: produtoId,
        produto_nome: String(targetProduct.nome),
        categoria_nome: '',
        tamanho: String(targetProduct.tamanho_variacao || ''),
        tipo: tipo,
        quantidade: quantidade,
        saldo_anterior: currentStock,
        saldo_resultante: resultingStock,
        responsavel: userEmail,
        observacao: obs
      };

      Utils.logInfo('Movimentação registrada com sucesso: ' + movId + ' (' + tipo + ' ' + quantidade + ')');

      return Utils.responseSuccess(
        newMovement,
        'Movimentação de ' + tipo + ' de ' + quantidade + ' item(ns) registrada com sucesso.',
        backupRes.backupStatus,
        backupRes.error || ''
      );
    } catch (err) {
      Utils.logError('Erro crítico ao registrar movimentação:', err);
      return Utils.responseError('Falha ao registrar movimentação: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }
  },

  /**
   * Calcula os indicadores consolidados para a tela de Dashboard.
   */
  getDashboardStats: function() {
    var products = ProductService.getProducts();
    var activeProducts = products.filter(function(p) { return p.ativo; });

    var totalActiveProducts = activeProducts.length;
    var totalStockUnits = 0;
    var lowStockCount = 0;

    for (var i = 0; i < activeProducts.length; i++) {
      var p = activeProducts[i];
      totalStockUnits += p.saldo_disponivel;
      if (p.saldo_disponivel <= p.estoque_minimo) {
        lowStockCount++;
      }
    }

    var recentMovements = this.getMovements().slice(0, 5);

    return {
      totalActiveProducts: totalActiveProducts,
      totalStockUnits: totalStockUnits,
      lowStockCount: lowStockCount,
      recentMovements: recentMovements
    };
  }
};
