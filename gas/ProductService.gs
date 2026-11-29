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
   * Consolida produtos duplicados: mantém um registro por nome+categoria+tamanho,
   * reponta as movimentações dos registros inativos para o registro canônico e
   * remove as linhas órfãs da aba Produtos.
   *
   * Só age quando há um gêmeo ATIVO (ou quando nenhum do grupo está ativo, caso
   * em que o mais recente é promovido a ATIVO). Preserva todo o histórico.
   */
  consolidateDuplicateProducts: function() {
    var lock = LockService.getScriptLock();
    var hasLock = false;
    var resposta = null;

    try {
      hasLock = Utils.acquireLock(lock, 15000);
      if (!hasLock) return Utils.responseError('Sistema ocupado. Tente novamente em instantes.');

      var abaProdutos = SpreadsheetRepository.getSpreadsheet().getSheetByName(SpreadsheetRepository.SHEET_PRODUTOS);
      var valores = abaProdutos.getDataRange().getValues();
      if (valores.length < 2) return Utils.responseSuccess({ removidos: 0 }, 'Nada a consolidar.', 'OK');

      var cab = valores[0];
      var col = {};
      for (var c = 0; c < cab.length; c++) col[String(cab[c]).trim()] = c;

      var idxId = col.produto_id;
      var idxNome = col.nome;
      var idxCat = col.categoria_id;
      var idxTam = col.tamanho_variacao;
      var idxStatus = col.status;
      var idxCriado = col.criado_em;
      var idxAtualizado = col.atualizado_em;

      if (idxId === undefined || idxNome === undefined) {
        return Utils.responseError('Cabeçalho da aba Produtos inesperado.');
      }

      // Agrupa por identidade do produto
      var grupos = {};
      for (var i = 1; i < valores.length; i++) {
        var linha = valores[i];
        var idLinha = String(linha[idxId] || '').trim();
        if (!idLinha) continue;

        var chave = [
          String(linha[idxNome] || '').trim().toLowerCase(),
          String(linha[idxCat] || '').trim(),
          String(linha[idxTam] || '').trim().toLowerCase()
        ].join('|');

        if (!grupos[chave]) grupos[chave] = [];
        grupos[chave].push({
          linha: i,
          produto_id: idLinha,
          nome: String(linha[idxNome] || ''),
          tamanho: String(linha[idxTam] || ''),
          ativo: String(linha[idxStatus] || '').trim().toUpperCase() === 'ATIVO',
          criado: String(linha[idxCriado] || ''),
          atualizado: String(linha[idxAtualizado] || '')
        });
      }

      var canonicoPorId = {};   // id antigo -> id canônico
      var canonicoInfo = {};    // id canônico -> { nome, tamanho }
      var linhasRemover = [];   // índices na aba (1-based, coletados depois)
      var gruposAfetados = 0;

      for (var chaveG in grupos) {
        if (!grupos.hasOwnProperty(chaveG)) continue;
        var membros = grupos[chaveG];
        if (membros.length < 2) continue;

        var ativos = membros.filter(function(m) { return m.ativo; });
        var escolhido = null;

        if (ativos.length > 0) {
          ativos.sort(function(a, b) { return String(b.atualizado).localeCompare(String(a.atualizado)); });
          escolhido = ativos[0];
        } else {
          membros.sort(function(a, b) { return String(b.criado).localeCompare(String(a.criado)); });
          escolhido = membros[0];
        }

        // Garante que o canônico esteja ativo
        if (!escolhido.ativo) {
          abaProdutos.getRange(escolhido.linha + 1, idxStatus + 1).setValue('ATIVO');
        }

        canonicoInfo[escolhido.produto_id] = { nome: escolhido.nome, tamanho: escolhido.tamanho };

        for (var k = 0; k < membros.length; k++) {
          if (membros[k].produto_id === escolhido.produto_id) continue;
          canonicoPorId[membros[k].produto_id] = escolhido.produto_id;
          linhasRemover.push(membros[k].linha);
        }
        gruposAfetados++;
      }

      if (linhasRemover.length === 0) {
        return Utils.responseSuccess({ removidos: 0, grupos: 0 }, 'Nenhum produto duplicado encontrado.', 'OK');
      }

      // 1) Reponta as movimentações para o id canônico
      var abaMov = SpreadsheetRepository.getSpreadsheet().getSheetByName(SpreadsheetRepository.SHEET_MOVIMENTACOES);
      var movValores = abaMov.getDataRange().getValues();
      var movCab = movValores[0];
      var mCol = {};
      for (var mc = 0; mc < movCab.length; mc++) mCol[String(movCab[mc]).trim()] = mc;

      var mId = mCol.produto_id;
      var mNome = mCol.produto_nome;
      var repontadas = 0;

      if (mId !== undefined) {
        for (var mr = 1; mr < movValores.length; mr++) {
          var idMov = String(movValores[mr][mId] || '').trim();
          if (!idMov || !canonicoPorId[idMov]) continue;

          var destino = canonicoPorId[idMov];
          movValores[mr][mId] = destino;

          if (mNome !== undefined && canonicoInfo[destino]) {
            var info = canonicoInfo[destino];
            movValores[mr][mNome] = info.tamanho ? info.nome + ' (' + info.tamanho + ')' : info.nome;
          }
          repontadas++;
        }
        abaMov.getRange(1, 1, movValores.length, movValores[0].length).setValues(movValores);
        SpreadsheetApp.flush();
      }

      // 2) Remove as linhas órfãs (de baixo para cima para não deslocar índices)
      linhasRemover.sort(function(a, b) { return b - a; });
      for (var r = 0; r < linhasRemover.length; r++) {
        abaProdutos.deleteRow(linhasRemover[r] + 1);
      }
      SpreadsheetApp.flush();

      // 3) Recalcula o saldo dos canônicos a partir do livro-razão
      var mapaSaldo = this.calculateStockMap();
      var produtosFinais = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
      for (var pf = 0; pf < produtosFinais.length; pf++) {
        var pId = String(produtosFinais[pf].produto_id || '').trim();
        if (!canonicoInfo[pId]) continue;
        var novoSaldo = mapaSaldo[pId] !== undefined ? mapaSaldo[pId] : 0;
        SpreadsheetRepository.updateRowById(
          SpreadsheetRepository.SHEET_PRODUTOS,
          'produto_id',
          pId,
          { saldo_atual: novoSaldo, atualizado_em: Utils.nowIso() }
        );
      }
      SpreadsheetApp.flush();

      SpreadsheetRepository.refreshDerivedSheets();

      resposta = Utils.responseSuccess(
        { removidos: linhasRemover.length, grupos: gruposAfetados, movimentacoes: repontadas },
        linhasRemover.length + ' produto(s) duplicado(s) consolidado(s).',
        'OK'
      );
    } catch (err) {
      Utils.logError('Erro ao consolidar duplicados:', err);
      return Utils.responseError('Falha ao consolidar duplicados: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    return resposta;
  },

  /**
   * Reativa um produto INATIVO, devolvendo-o ao catálogo principal.
   * Recusa se já existir outro produto ATIVO com a mesma identidade.
   */
  reactivateProduct: function(payload) {
    if (!payload) return Utils.responseError('Payload inválido.');
    var produtoId = String(payload.produto_id || '').trim();
    if (!produtoId) return Utils.responseError('produto_id é obrigatório.');

    var lock = LockService.getScriptLock();
    var hasLock = false;
    var resposta = null;

    try {
      hasLock = Utils.acquireLock(lock, 8000);
      if (!hasLock) Utils.logInfo('Lock indisponível ao reativar; prosseguindo.');

      var produtos = SpreadsheetRepository.readAllRows(SpreadsheetRepository.SHEET_PRODUTOS);
      var alvo = null;

      for (var i = 0; i < produtos.length; i++) {
        if (String(produtos[i].produto_id) === produtoId) {
          alvo = produtos[i];
          break;
        }
      }

      if (!alvo) return Utils.responseError('Produto não encontrado.');
      if (String(alvo.status || '').toUpperCase() === 'ATIVO') {
        return Utils.responseSuccess(null, 'Este produto já está ativo.', 'OK');
      }

      var chaveAlvo = [
        String(alvo.nome || '').trim().toLowerCase(),
        String(alvo.categoria_id || '').trim(),
        String(alvo.tamanho_variacao || '').trim().toLowerCase()
      ].join('|');

      for (var j = 0; j < produtos.length; j++) {
        var outro = produtos[j];
        if (String(outro.produto_id) === produtoId) continue;
        if (String(outro.status || '').toUpperCase() !== 'ATIVO') continue;
        var chaveOutro = [
          String(outro.nome || '').trim().toLowerCase(),
          String(outro.categoria_id || '').trim(),
          String(outro.tamanho_variacao || '').trim().toLowerCase()
        ].join('|');
        if (chaveOutro === chaveAlvo) {
          return Utils.responseError(
            'Já existe um produto ativo com este nome, categoria e tamanho. ' +
              'Use "Entrada de Estoque" nele em vez de reativar este.'
          );
        }
      }

      SpreadsheetRepository.updateRowById(
        SpreadsheetRepository.SHEET_PRODUTOS,
        'produto_id',
        produtoId,
        {
          status: 'ATIVO',
          atualizado_em: Utils.nowIso()
        }
      );
      SpreadsheetApp.flush();
      SpreadsheetRepository.refreshDerivedSheets();

      resposta = Utils.responseSuccess(
        { produto_id: produtoId },
        'Produto reativado com sucesso.',
        'OK'
      );
    } catch (err) {
      Utils.logError('Erro ao reativar produto:', err);
      return Utils.responseError('Falha ao reativar produto: ' + (err.message || String(err)));
    } finally {
      if (hasLock) lock.releaseLock();
    }

    return resposta;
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
      // Só o preço mudou: a aba Vendas usa preço congelado, então basta a célula.
      try {
        SpreadsheetRepository.updateSalesSheetPrice(id, newPreco);
      } catch (precoErr) {
        Utils.logError('Falha ao atualizar o preço na aba Vendas.', precoErr);
      }

      // Vendas Dia usa o preço atual para saídas antigas que foram registradas
      // sem preço — sem este refresh a aba fica defasada após uma promoção.
      try {
        SpreadsheetRepository.refreshDailySalesSheet(SpreadsheetRepository.getSpreadsheet());
      } catch (diaErr) {
        Utils.logError('Falha ao atualizar a aba Vendas Dia.', diaErr);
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
