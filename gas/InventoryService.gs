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
      var prodId = String(rm.produto_id);
      if (!movementsByProduct[prodId]) {
        movementsByProduct[prodId] = [];
      }
      movementsByProduct[prodId].push(rm);
    }

    var list = [];

    // Calcular saldos cronológicos para cada produto
    for (var productId in movementsByProduct) {
      if (Object.prototype.hasOwnProperty.call(movementsByProduct, productId)) {
        var pMovements = movementsByProduct[productId];

        // Ordenação determinística ascendente por ordem_registro (critério primário confiável).
        // Desempate por movimentacao_id apenas para compatibilidade com linhas legadas sem ordem_registro.
        pMovements.sort(function(a, b) {
          var ordemA = Number(a.ordem_registro) || 0;
          var ordemB = Number(b.ordem_registro) || 0;
          if (ordemA !== ordemB) return ordemA - ordemB;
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

          var prodInfo = prodMap[productId] || { nome: 'Produto Desconhecido', categoria_nome: '', tamanho: '' };

          list.push({
            ordem_registro: Number(m.ordem_registro) || 0,
            movimentacao_id: String(m.movimentacao_id),
            request_id: String(m.request_id),
            data_hora: String(m.data_hora),
            produto_id: productId,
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

    // Ordenação de apresentação: ordem_registro decrescente (mais recente primeiro).
    // Desempate por movimentacao_id desc para compatibilidade com linhas legadas.
    list.sort(function(a, b) {
      var ordemA = Number(a.ordem_registro) || 0;
      var ordemB = Number(b.ordem_registro) || 0;
      if (ordemA !== ordemB) return ordemB - ordemA;
      return String(b.movimentacao_id).localeCompare(String(a.movimentacao_id));
    });

    return list;
  },

  /**
   * Registra uma movimentação transacional de estoque com LockService e idempotência atômica.
   *
   * Correções de integridade implementadas:
   * 1. Idempotência robusta: request_id duplicado com payload divergente é rejeitado com erro explícito.
   * 2. ordem_registro: obtido sob lock via SpreadsheetRepository.getNextOrdemRegistro() para garantir
   *    sequência monotônica e confiável sem depender da ordem do UUID.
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
    var ordemRegistro = 0;
    var newMovement = null;

    try {
      hasLock = Utils.acquireLock(lock, 8000);
      if (!hasLock) {
        Utils.logInfo('Lock de movimentação indisponível; prosseguindo sem lock.');
      }

      // 1. Idempotência sob lock: verificar se o request_id já existe
      var existingMovements = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_MOVIMENTACOES);
      var obs = String(payload.observacao || '').trim();

      for (var mIdx = 0; mIdx < existingMovements.length; mIdx++) {
        if (String(existingMovements[mIdx].request_id) === requestId) {
          var prev = existingMovements[mIdx];
          var prevProdId = String(prev.produto_id).trim();
          var prevTipo   = String(prev.tipo).trim().toUpperCase();
          var prevQtd    = Number(prev.quantidade) || 0;
          var prevObs    = String(prev.observacao || '').trim();
          var prevOrdem  = Number(prev.ordem_registro) || 0;

          // CORREÇÃO 1: Validação de integridade estrita (produto, tipo, quantidade e observação)
          if (prevProdId !== produtoId || prevTipo !== tipo || prevQtd !== quantidade || prevObs !== obs) {
            Utils.logError('Conflito crítico de idempotência detectado para request_id: ' + requestId);
            return {
              success: false,
              code: 'IDEMPOTENCY_CONFLICT',
              data: null,
              message: 'Violação de integridade: o request_id "' + requestId + '" já foi utilizado com parâmetros divergentes. Não é permitido reutilizar um request_id com produto, tipo, quantidade ou observação diferentes.',
              backupStatus: 'FAILED',
              backupMessage: ''
            };
          }

          Utils.logInfo('Idempotência detectada para request_id: ' + requestId);

          // Verificação física da integridade do backup no Google Drive
          var bkpVerify = BackupService.verifyPhysicalBackup(prevOrdem);
          var finalBackupStatus = 'SKIPPED';
          var backupMsg = '';

          if (!bkpVerify.valid) {
            Utils.logInfo('Reenvio idempotente detectou backup Drive desatualizado/ausente (' + bkpVerify.reason + '). Sincronizando...');
            var syncBackup = BackupService.updateBackup();
            if (syncBackup.success) {
              finalBackupStatus = 'OK';
              PropertiesService.getScriptProperties().setProperty('ULTIMO_BACKUP_ORDEM_REGISTRO', String(prevOrdem));
            } else {
              finalBackupStatus = 'FAILED';
              backupMsg = 'Backup no Drive falhou: ' + (syncBackup.error || '');
            }
          }

          return Utils.responseSuccess(
            {
              ordem_registro: prevOrdem,
              movimentacao_id: String(prev.movimentacao_id),
              request_id: requestId,
              data_hora: String(prev.data_hora),
              produto_id: prevProdId,
              tipo: prevTipo,
              quantidade: prevQtd,
              saldo_anterior: 0,
              saldo_resultante: 0,
              responsavel: String(prev.responsavel || ''),
              observacao: prevObs
            },
            finalBackupStatus === 'OK'
              ? 'Movimentação já registrada anteriormente; backup pendente sincronizado com sucesso.'
              : 'Movimentação já registrada anteriormente (idempotência preservada).',
            finalBackupStatus,
            backupMsg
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
      var ehEntrada =
        tipo === 'ENTRADA' || tipo === 'ENTRADA_INICIAL' || tipo === 'AJUSTE_POSITIVO' || tipo === 'AJUSTE';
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

      // CORREÇÃO 2: Obter ordem_registro monotônico sob o mesmo lock
      ordemRegistro = SpreadsheetRepository.getNextOrdemRegistro();

      // 5. Gravar a movimentação na planilha (incluindo ordem_registro)
      var tamanhoTxt = String(targetProduct.tamanho_variacao || '').trim();
      var produtoNomeTxt =
        String(targetProduct.nome) + (tamanhoTxt ? ' (' + tamanhoTxt + ')' : '');

      // Preço CONGELADO no momento do lançamento: uma promoção futura não pode
      // reescrever o faturamento que já aconteceu.
      var precoCongelado = Number(targetProduct.preco) || 0;

      // Rótulo legível: o enum (SAIDA) não deve aparecer para o usuário.
      var rotulos = {
        ENTRADA: 'Entrada',
        ENTRADA_INICIAL: 'Entrada inicial',
        SAIDA: 'Saída',
        AJUSTE_POSITIVO: 'Ajuste positivo',
        AJUSTE_NEGATIVO: 'Ajuste negativo',
        AJUSTE: 'Ajuste'
      };
      var rotuloMovimento = rotulos[tipo] || tipo;

      SpreadsheetRepository.appendRow(SpreadsheetRepository.SHEET_MOVIMENTACOES, {
        ordem_registro: ordemRegistro,
        movimentacao_id: movId,
        request_id: requestId,
        data_hora: now,
        produto_id: produtoId,
        tipo: tipo,
        quantidade: quantidade,
        responsavel: userEmail,
        observacao: obs,
        entrada: ehEntrada ? quantidade : 0,
        saida: ehEntrada ? 0 : quantidade,
        produto_nome: produtoNomeTxt,
        preco_unitario: precoCongelado,
        valor_movimentacao: ehEntrada ? 0 : precoCongelado * quantidade
      });

      // Atualizar data de alteração e saldo consolidado do produto
      SpreadsheetRepository.updateRowById(SpreadsheetRepository.SHEET_PRODUTOS, 'produto_id', produtoId, {
        atualizado_em: now,
        saldo_atual: resultingStock
      });

      SpreadsheetApp.flush();

      // Confirmação atômica da ordem persistida em ScriptProperties pós-flush
      SpreadsheetRepository.commitOrdemRegistro(ordemRegistro);

      // 6. Cópia de segurança é gerada FORA do lock (ver abaixo).
      newMovement = {
        ordem_registro: ordemRegistro,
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
    } catch (err) {
      Utils.logError('Erro crítico ao registrar movimentação:', err);
      return Utils.responseError('Falha ao registrar movimentação: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    // Totais da aba Movimentacoes, também fora do lock
    SpreadsheetRepository.refreshDerivedSheets();

    // Backup em JSON fora do lock: gravar no Drive pode demorar e, dentro do
    // lock, fazia a chamada estourar o timeout do navegador — o que exibia o
    // banner de "operação pendente" mesmo com a movimentação já gravada.
    var backupRes = BackupService.updateBackup();
    if (backupRes.success && ordemRegistro > 0) {
      PropertiesService.getScriptProperties().setProperty('ULTIMO_BACKUP_ORDEM_REGISTRO', String(ordemRegistro));
    }

    Utils.logInfo('Movimentação registrada com sucesso: ' + newMovement.movimentacao_id +
      ' (ordem=' + ordemRegistro + ', ' + tipo + ' ' + quantidade + ')');

    return Utils.responseSuccess(
      newMovement,
      'Movimentação de ' + rotuloMovimento + ' de ' + quantidade + ' item(ns) registrada com sucesso.',
      backupRes.backupStatus,
      backupRes.error || ''
    );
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
