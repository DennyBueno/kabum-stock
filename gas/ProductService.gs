// ─────────────────────────────────────────────────────────────────────────────
// gas/ProductService.gs
// Serviços de cadastro, consulta, atualização e desativação lógica de produtos.
// ─────────────────────────────────────────────────────────────────────────────

var ProductService = {
  /**
   * Calcula o mapa de saldos disponíveis de todos os produtos a partir das movimentações.
   */
  calculateStockMap: function() {
    var movements = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_MOVIMENTACOES);
    var stockMap = {};

    for (var i = 0; i < movements.length; i++) {
      var m = movements[i];
      var pid = String(m.produto_id);
      var qtd = Number(m.quantidade) || 0;
      if (!stockMap[pid]) {
        stockMap[pid] = 0;
      }

      switch (String(m.tipo)) {
        case 'ENTRADA_INICIAL':
        case 'ENTRADA':
        case 'AJUSTE_POSITIVO':
        case 'AJUSTE':
          stockMap[pid] += qtd;
          break;
        case 'SAIDA':
        case 'AJUSTE_NEGATIVO':
          stockMap[pid] -= qtd;
          break;
      }
    }

    return stockMap;
  },

  /**
   * Retorna a lista de produtos com saldos dinamicamente calculados.
   */
  getProducts: function() {
    var rawProducts = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
    var rawCategories = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);
    var stockMap = this.calculateStockMap();

    var catMap = {};
    for (var c = 0; c < rawCategories.length; c++) {
      catMap[String(rawCategories[c].categoria_id)] = String(rawCategories[c].nome);
    }

    var result = [];
    for (var i = 0; i < rawProducts.length; i++) {
      var p = rawProducts[i];
      var pid = String(p.produto_id);
      var catId = String(p.categoria_id);

      result.push({
        produto_id: pid,
        nome: String(p.nome),
        categoria_id: catId,
        categoria_nome: catMap[catId] || 'Categoria Desconhecida',
        tamanho: String(p.tamanho_variacao || ''),
        unidade: 'unidade',
        saldo_disponivel: stockMap[pid] !== undefined ? stockMap[pid] : 0,
        estoque_minimo: Number(p.estoque_minimo) || 0,
        preco: Number(p.preco) || 0,
        ativo: String(p.status).toUpperCase() === 'ATIVO',
        criado_em: String(p.criado_em),
        atualizado_em: String(p.atualizado_em)
      });
    }

    return result;
  },

  /**
   * Cria uma categoria nova na aba Categorias.
   * Idempotente por nome: se já existir uma categoria com o mesmo nome, devolve
   * a existente em vez de duplicar.
   */
  createCategory: function(payload) {
    if (!payload) return Utils.responseError('Payload inválido.');

    var nome = String(payload.nome || '').trim();
    if (!nome) return Utils.responseError('O nome da categoria é obrigatório.');
    if (nome.length > 40) return Utils.responseError('O nome da categoria deve ter até 40 caracteres.');

    var lock = LockService.getScriptLock();
    var hasLock = false;
    var resposta = null;

    try {
      hasLock = Utils.acquireLock(lock, 8000);
      if (!hasLock) Utils.logInfo('Lock de escrita indisponível; prosseguindo sem lock.');

      var categorias = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);

      for (var i = 0; i < categorias.length; i++) {
        if (String(categorias[i].nome || '').trim().toLowerCase() === nome.toLowerCase()) {
          var existente = categorias[i];
          return Utils.responseSuccess(
            {
              categoria_id: String(existente.categoria_id),
              nome: String(existente.nome),
              exige_tamanho: String(existente.variacoes || '').trim() !== '',
              tamanhos_permitidos: String(existente.variacoes || '').trim()
                ? String(existente.variacoes).split('|')
                : [],
              ativo: String(existente.status || '').toUpperCase() === 'ATIVO'
            },
            'Categoria já existente.',
            'OK'
          );
        }
      }

      var variacoes = String(payload.variacoes || '').trim();
      var catId = 'CAT-' + String(categorias.length + 1).padStart(3, '0');
      // Garante id único mesmo se houver buracos na numeração
      var usados = {};
      for (var u = 0; u < categorias.length; u++) usados[String(categorias[u].categoria_id)] = true;
      var seq = categorias.length + 1;
      while (usados[catId]) {
        seq++;
        catId = 'CAT-' + String(seq).padStart(3, '0');
      }

      SpreadsheetRepository.appendRow(SpreadsheetRepository.SHEET_CATEGORIAS, {
        categoria_id: catId,
        nome: nome,
        variacoes: variacoes,
        status: 'ATIVO',
        criado_em: Utils.nowIso()
      });
      SpreadsheetApp.flush();

      resposta = Utils.responseSuccess(
        {
          categoria_id: catId,
          nome: nome,
          exige_tamanho: variacoes !== '',
          tamanhos_permitidos: variacoes ? variacoes.split('|') : [],
          ativo: true
        },
        'Categoria criada com sucesso.',
        'OK'
      );
    } catch (err) {
      Utils.logError('Erro ao criar categoria:', err);
      return Utils.responseError('Falha ao criar categoria: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    return resposta;
  },

  /**
   * Cadastra um novo produto ou variação de tamanho.
   * Se informado estoque_inicial > 0, registra ENTRADA_INICIAL atomicamente com lock.
   */
  createProduct: function(payload) {
    if (!payload) return Utils.responseError('Payload inválido.');

    var nome = String(payload.nome || '').trim();
    if (!nome) {
      return Utils.responseError('O nome do produto é obrigatório.');
    }

    var categoriaId = String(payload.categoria_id || '').trim();
    if (!categoriaId) {
      return Utils.responseError('A categoria é obrigatória.');
    }

    var lock = LockService.getScriptLock();
    var hasLock = false;
    var createdProduct = null;
    var ordemRegistro = 0;

    try {
      hasLock = Utils.acquireLock(lock, 8000);
      if (!hasLock) {
        Utils.logInfo('Lock de escrita indisponível; prosseguindo sem lock.');
      }

      var categories = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);
      var category = null;
      for (var c = 0; c < categories.length; c++) {
        if (String(categories[c].categoria_id) === categoriaId) {
          category = categories[c];
          break;
        }
      }

      if (!category || String(category.status).toUpperCase() !== 'ATIVO') {
        return Utils.responseError('Categoria inválida ou inativa.');
      }

      var variacoesStr = String(category.variacoes || '').trim();
      var allowedSizes = variacoesStr ? variacoesStr.split('|') : [];
      var finalTamanho = String(payload.tamanho || '').trim();

      if (allowedSizes.length > 0) {
        if (!finalTamanho || allowedSizes.indexOf(finalTamanho) === -1) {
          return Utils.responseError(
            'Para a categoria ' + category.nome + ', o tamanho é obrigatório e deve ser um de: ' + allowedSizes.join(', ')
          );
        }
      } else {
        finalTamanho = '';
      }

      // Validação de duplicidade: Nome + Categoria + Tamanho
      var existingProducts = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
      for (var i = 0; i < existingProducts.length; i++) {
        var ep = existingProducts[i];
        if (
          String(ep.status).toUpperCase() === 'ATIVO' &&
          String(ep.categoria_id) === categoriaId &&
          String(ep.nome).trim().toLowerCase() === nome.toLowerCase() &&
          String(ep.tamanho_variacao || '').trim() === finalTamanho
        ) {
          return Utils.responseError(
            'Já existe um produto ativo com a mesma combinação de Nome, Categoria e Tamanho ("' + nome + '" / "' + finalTamanho + '"). ' +
            'Para adicionar unidades a ele, registre uma ENTRADA na aba Movimentações.'
          );
        }
      }

      var estoqueInicial = Math.max(0, parseInt(payload.estoque_inicial, 10) || 0);
      var estoqueMinimo = Math.max(0, parseInt(payload.estoque_minimo, 10) || 0);
      var precoUnitario = Math.max(0, Number(payload.preco) || 0);
      var now = Utils.nowIso();
      var produtoId = Utils.generateId('PRD');

      // Reaproveita um produto desativado com a mesma identidade em vez de
      // criar uma cópia. Sem isso, excluir e recadastrar gerava dois registros
      // para o mesmo item e dividia o histórico de vendas entre eles.
      var inativoIgual = null;
      for (var k = 0; k < existingProducts.length; k++) {
        var cand = existingProducts[k];
        if (
          String(cand.status).toUpperCase() !== 'ATIVO' &&
          String(cand.categoria_id) === categoriaId &&
          String(cand.nome).trim().toLowerCase() === nome.toLowerCase() &&
          String(cand.tamanho_variacao || '').trim() === finalTamanho
        ) {
          inativoIgual = cand;
          break;
        }
      }

      if (inativoIgual) {
        produtoId = String(inativoIgual.produto_id);
        SpreadsheetRepository.updateRowById(SpreadsheetRepository.SHEET_PRODUTOS, 'produto_id', produtoId, {
          nome: nome,
          status: 'ATIVO',
          estoque_minimo: estoqueMinimo,
          preco: precoUnitario,
          atualizado_em: now
        });
      } else {
        // 1. Gravar na aba Produtos
        SpreadsheetRepository.appendRow(SpreadsheetRepository.SHEET_PRODUTOS, {
          produto_id: produtoId,
          nome: nome,
          categoria_id: categoriaId,
          tamanho_variacao: finalTamanho,
          estoque_minimo: estoqueMinimo,
          status: 'ATIVO',
          criado_em: now,
          atualizado_em: now,
          saldo_atual: 0,
          preco: precoUnitario
        });
      }

      // 2. Se informado estoque_inicial > 0, registrar ENTRADA_INICIAL
      if (estoqueInicial > 0) {
        var movId = Utils.generateId('MOV');
        var reqId = 'REQ-INIT-' + produtoId + '-' + now;
        // CORREÇÃO 2: ordem_registro obtido sob o mesmo lock ativo
        ordemRegistro = SpreadsheetRepository.getNextOrdemRegistro();
        SpreadsheetRepository.appendRow(SpreadsheetRepository.SHEET_MOVIMENTACOES, {
          ordem_registro: ordemRegistro,
          movimentacao_id: movId,
          request_id: reqId,
          data_hora: now,
          produto_id: produtoId,
          tipo: 'ENTRADA_INICIAL',
          quantidade: estoqueInicial,
          responsavel: Utils.getUserEmail(),
          observacao: inativoIgual
            ? 'Estoque informado na reativação do produto'
            : 'Estoque inicial cadastrado na criação do produto',
          entrada: estoqueInicial,
          saida: 0,
          produto_nome: nome + (finalTamanho ? ' (' + finalTamanho + ')' : ''),
          preco_unitario: precoUnitario,
          valor_movimentacao: 0
        });
      }

      SpreadsheetApp.flush();

      if (estoqueInicial > 0) {
        // Confirmação atômica da ordem persistida em ScriptProperties pós-flush
        SpreadsheetRepository.commitOrdemRegistro(ordemRegistro);
      }

      // Saldo consolidado vem do livro-razão: cobre tanto a criação quanto a
      // reativação de um produto que já tinha histórico.
      var saldoConsolidado = this.calculateStockMap()[produtoId] || 0;
      SpreadsheetRepository.updateRowById(SpreadsheetRepository.SHEET_PRODUTOS, 'produto_id', produtoId, {
        saldo_atual: saldoConsolidado
      });
      SpreadsheetApp.flush();

      createdProduct = {
        produto_id: produtoId,
        nome: nome,
        categoria_id: categoriaId,
        categoria_nome: String(category.nome),
        tamanho: finalTamanho,
        unidade: 'unidade',
        saldo_disponivel: saldoConsolidado,
        estoque_minimo: estoqueMinimo,
        preco: precoUnitario,
        ativo: true,
        criado_em: now,
        atualizado_em: now
      };
    } catch (err) {
      Utils.logError('Erro ao cadastrar produto:', err);
      return Utils.responseError('Falha ao cadastrar produto: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    // Totais da aba Movimentacoes, também fora do lock
    SpreadsheetRepository.refreshDerivedSheets();

    // O backup em JSON é feito FORA do lock: gravar no Drive pode demorar e,
    // dentro do lock, fazia outras transações estourarem o tempo de espera.
    var backupRes = BackupService.updateBackup();
    if (backupRes.success && ordemRegistro > 0) {
      PropertiesService.getScriptProperties().setProperty('ULTIMO_BACKUP_ORDEM_REGISTRO', String(ordemRegistro));
    }

    Utils.logInfo('Produto cadastrado com sucesso: ' + createdProduct.produto_id);
    return Utils.responseSuccess(
      createdProduct,
      'Produto cadastrado com sucesso.',
      backupRes.backupStatus,
      backupRes.error || ''
    );
  },

  /**
   * Atualiza dados cadastrais de um produto.
   */
  updateProduct: function(id, payload) {
    if (!id || !payload) return Utils.responseError('Identificador e payload são obrigatórios.');

    var lock = LockService.getScriptLock();
    var hasLock = false;
    var resposta = null;

    try {
      hasLock = Utils.acquireLock(lock, 8000);
      if (!hasLock) Utils.logInfo('Lock de escrita indisponível; prosseguindo sem lock.');

      var products = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
      var targetProduct = null;
      for (var i = 0; i < products.length; i++) {
        if (String(products[i].produto_id) === String(id)) {
          targetProduct = products[i];
          break;
        }
      }

      if (!targetProduct) return Utils.responseError('Produto não encontrado.');

      // Edição só de preço: não mexe em estoque, nome, categoria nem tamanho.
      // Permite um caminho rápido, sem recalcular as abas derivadas.
      var apenasPreco =
        payload.preco !== undefined &&
        payload.nome === undefined &&
        payload.categoria_id === undefined &&
        payload.tamanho === undefined &&
        payload.unidade === undefined &&
        payload.estoque_minimo === undefined;

      var newName = payload.nome !== undefined ? String(payload.nome).trim() : String(targetProduct.nome);
      var newCatId = payload.categoria_id !== undefined ? String(payload.categoria_id).trim() : String(targetProduct.categoria_id);
      var newTamanho = payload.tamanho !== undefined ? String(payload.tamanho).trim() : String(targetProduct.tamanho_variacao || '');
      var newMinStock = payload.estoque_minimo !== undefined ? Math.max(0, parseInt(payload.estoque_minimo, 10) || 0) : Number(targetProduct.estoque_minimo);
      var newPreco = payload.preco !== undefined ? Math.max(0, Number(payload.preco) || 0) : Number(targetProduct.preco) || 0;

      if (!newName) return Utils.responseError('O nome do produto não pode ficar em branco.');

      // Validação de duplicidade se alterou nome, categoria ou tamanho
      for (var j = 0; !apenasPreco && j < products.length; j++) {
        var op = products[j];
        if (
          String(op.produto_id) !== String(id) &&
          String(op.status).toUpperCase() === 'ATIVO' &&
          String(op.categoria_id) === newCatId &&
          String(op.nome).trim().toLowerCase() === newName.toLowerCase() &&
          String(op.tamanho_variacao || '').trim() === newTamanho
        ) {
          return Utils.responseError('Já existe outro produto ativo com o mesmo Nome, Categoria e Tamanho.');
        }
      }

      var now = Utils.nowIso();
      // calculateStockMap percorre todas as movimentações; no caminho rápido
      // o saldo já está materializado na própria linha do produto.
      var saldoAtual = apenasPreco
        ? Number(targetProduct.saldo_atual) || 0
        : this.calculateStockMap()[id] || 0;

      SpreadsheetRepository.updateRowById(SpreadsheetRepository.SHEET_PRODUTOS, 'produto_id', id, {
        nome: newName,
        categoria_id: newCatId,
        tamanho_variacao: newTamanho,
        estoque_minimo: newMinStock,
        preco: newPreco,
        saldo_atual: saldoAtual,
        atualizado_em: now
      });

      SpreadsheetApp.flush();

      var categories = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_CATEGORIAS);
      var catName = 'Categoria Desconhecida';
      for (var c = 0; c < categories.length; c++) {
        if (String(categories[c].categoria_id) === newCatId) {
          catName = String(categories[c].nome);
          break;
        }
      }

      var updated = {
        produto_id: id,
        nome: newName,
        categoria_id: newCatId,
        categoria_nome: catName,
        tamanho: newTamanho,
        unidade: 'unidade',
        saldo_disponivel: saldoAtual,
        estoque_minimo: newMinStock,
        preco: newPreco,
        ativo: String(targetProduct.status).toUpperCase() === 'ATIVO',
        criado_em: String(targetProduct.criado_em),
        atualizado_em: now
      };

      resposta = Utils.responseSuccess(updated, 'Produto atualizado com sucesso.', 'OK');
    } catch (err) {
      Utils.logError('Erro ao atualizar produto:', err);
      return Utils.responseError('Falha ao atualizar produto: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    // Trabalho lento fora do lock: totais da aba e backup em JSON.
    if (apenasPreco) {
      // Só o preço mudou: o valor vendido usa preço congelado, então basta
      // atualizar a célula correspondente na aba Vendas.
      try {
        SpreadsheetRepository.updateSalesSheetPrice(id, newPreco);
      } catch (precoErr) {
        Utils.logError('Falha ao atualizar o preço na aba Vendas.', precoErr);
      }
    } else {
      SpreadsheetRepository.refreshDerivedSheets();
    }

    var backupRes = BackupService.updateBackup();
    resposta.backupStatus = backupRes.backupStatus;
    resposta.backupMessage = backupRes.error || '';
    return resposta;
  },

  /**
   * Desativa logicamente um produto (status = INATIVO).
   * Nunca realiza exclusão física para preservar histórico auditável.
   */
  deactivateProduct: function(id) {
    if (!id) return Utils.responseError('ID do produto é obrigatório.');

    var lock = LockService.getScriptLock();
    var hasLock = false;
    var resposta = null;

    try {
      hasLock = Utils.acquireLock(lock, 8000);
      if (!hasLock) Utils.logInfo('Lock de escrita indisponível; prosseguindo sem lock.');

      var updated = SpreadsheetRepository.updateRowById(
        SpreadsheetRepository.SHEET_PRODUTOS,
        'produto_id',
        id,
        {
          status: 'INATIVO',
          atualizado_em: Utils.nowIso()
        }
      );

      if (!updated) return Utils.responseError('Produto não encontrado para desativação.');

      SpreadsheetApp.flush();

      resposta = Utils.responseSuccess(null, 'Produto desativado com sucesso.', 'OK');
    } catch (err) {
      Utils.logError('Erro ao desativar produto:', err);
      return Utils.responseError('Falha ao desativar produto: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    // Aba Vendas precisa refletir o produto desativado (linha em vermelho).
    SpreadsheetRepository.refreshDerivedSheets();

    var backupRes = BackupService.updateBackup();
    resposta.backupStatus = backupRes.backupStatus;
    return resposta;
  }
};
