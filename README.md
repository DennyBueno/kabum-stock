# 🎸 Kabum Stock

> **Protótipo Web de Controle Simplificado de Estoque para a Kabum Stock**  
> Desenvolvido como projeto acadêmico da **Atividade Extensionista II** do curso de Análise e Desenvolvimento de Sistemas (ADS).

![Contexto](https://img.shields.io/badge/Projeto-Acad%C3%AAmico%20(ADS)-blue)
![Node](https://img.shields.io/badge/Node.js-%E2%89%A5%2020.19.0-green)
![React](https://img.shields.io/badge/React-19.0.0-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7.2-blue)
![Vite](https://img.shields.io/badge/Vite-6.0.5-purple)
![Google Apps Script](https://img.shields.io/badge/Backend-Google%20Apps%20Script-orange)

---

## 📋 Visão Geral

### Problema
O controle de estoque da **Kabum Stock** (loja/bar de pequeno porte) é realizado atualmente por meio de planilhas e anotações manuais. Embora a responsável procure manter os registros atualizados, ocorrem divergências eventuais entre o estoque físico e as quantidades anotadas, além de lentidão para identificar produtos que atingiram o estoque mínimo de reposição.

### Objetivo
Desenvolver um protótipo simples, funcional e de custo zero de infraestrutura que centralize o cadastro de produtos, o registro de entradas, saídas e ajustes, calcule o saldo em tempo real a partir do histórico e mantenha uma cópia de segurança em JSON no Google Drive.

### Escopo Estrito do Protótipo (O que NÃO faz parte)
- ❌ **Fora do escopo:** Frente de caixa (PDV), vendas e comissões, pagamentos com cartão, emissão de cupom fiscal, integração com Bling, catálogo com reservas, gestão de mesas/comandas, integração com WhatsApp, SaaS ou suporte multiempresa.

---

## ✅ Funcionalidades Implementadas

| Módulo | O que faz |
|---|---|
| **Catálogo** | Cadastro de produtos com categoria, tamanho variável, estoque mínimo e preço. Preço editável direto na tabela, sem abrir o formulário. |
| **Categorias** | As sete categorias iniciais são semeadas na primeira execução e novas podem ser criadas pela própria interface, sem editar a planilha à mão. |
| **Movimentações** | Entrada, saída e ajuste com saldo derivado do livro-razão. Idempotência por `request_id` evita lançamento duplicado em caso de reenvio. |
| **Histórico** | Trilha auditável com entrada e saída por linha, saldo resultante, responsável e observação. |
| **Painel Geral** | Indicadores de produtos ativos, itens físicos, estoque crítico e integridade da base. |
| **Aba Vendas** | Giro por produto (vendido, entradas e saldo), ordenado do mais vendido. |
| **Aba Vendas Dia** | Faturamento diário por produto, com preço congelado na saída e janela móvel de 7 dias. |
| **Manutenção** | Reativar produto excluído, consolidar cadastros duplicados e reprocessar as abas derivadas. |
| **Contingência** | Cópia de segurança `backup.json` no Google Drive a cada operação de escrita. |

---

## 🏗️ Arquitetura da Solução

```
[ Frontend: React 19 + TypeScript + Vite (Empacotado em Arquivo Único) ]
                               │
                google.script.run (Adapter Promises)
                               ▼
            [ Backend: Google Apps Script (V8 Engine) ]
                   │                     │
    SpreadsheetApp │                     │ DriveApp
                   ▼                     ▼
     [ Google Sheets ]           [ Google Drive ]
  (Kabum Stock - Banco de Dados)    (Pasta: Kabum Stock -> backup.json)
```

### Decisões Arquiteturais Consolidadas
1. **HTMLService sem Dependências Externas:** O frontend é compilado com `vite-plugin-singlefile`, incorporando todo o JavaScript e CSS diretamente no `index.html`.
2. **Navegação por Estado Local:** Sem `React Router` nem `MemoryRouter`. A navegação interna é gerenciada por estado local (`AppPage`), garantindo leveza e imunidade a problemas de URL dentro do iframe sandbox do Apps Script.
3. **Persistência Auditável:** A aba `Produtos` **não possui** coluna de quantidade estática independente. O saldo disponível é derivado matematicamente do histórico das movimentações (`ENTRADA_INICIAL`, `ENTRADA`, `SAIDA`, `AJUSTE`).
4. **Concorrência Protegida:** Operações críticas de escrita utilizam `LockService.getScriptLock()` com `tryLock` e timeout curto. Quando o lock está preso, a operação registra o fato e segue, em vez de travar a fila de execuções.
5. **Idempotência Atômica:** O `request_id` enviado pelo frontend é consultado e gravado dentro da região crítica protegida pelo lock, prevenindo duplicidades em submissões repetidas.
6. **Configuração Isolada:** Todos os dados da Kabum Stock (nome, cores, categorias, tamanhos) ficam isolados em `frontend/src/config/company.config.ts`.
7. **Isolamento de Ambientes:** As propriedades de cada usuário são gerenciadas por `PropertiesService.getUserProperties()`, permitindo que o desenvolvedor (ambiente Dev) e a responsável pela loja (produção) usem a mesma URL com dados e planilhas 100% isolados.

---

## 📁 Estrutura do Repositório

```
kabum-stock/
├── README.md                            # Documentação técnica do projeto
├── .gitignore                           # Exclui node_modules, dist*, credenciais e .clasp.json
├── .clasp.json.example                  # Modelo para configuração local do clasp
│
├── frontend/                            # Aplicação cliente React + TypeScript
│   ├── package.json                     # Scripts e dependências do frontend
│   ├── tsconfig.json                    # Delegação para tsconfig.app.json
│   ├── tsconfig.app.json                # Configuração estrita do TypeScript
│   ├── vite.config.ts                   # Configuração do Vite com viteSingleFile
│   ├── index.html                       # Entry point HTML com <base target="_top">
│   └── src/
│       ├── main.tsx                     # Ponto de entrada React (StrictMode)
│       ├── App.tsx                      # Componente inicial com navegação por estado local
│       ├── config/
│       │   └── company.config.ts        # Configuração centralizada da Kabum Stock
│       ├── types/
│       │   ├── index.ts                 # Tipos do domínio (Category, Product, Movement, etc.)
│       │   └── gas.d.ts                # Tipagens do google.script.run
│       └── styles/
│           └── global.css               # Tema grafite/roxo e variáveis CSS
│
├── gas/                                 # Backend Google Apps Script (Etapas 3, 4 e 5)
│   └── appsscript.json                  # Manifesto: USER_ACCESSING, ANYONE, V8
│
├── scripts/
│   └── build-gas.mjs                    # Script de validação e empacotamento para dist-gas/
│
└── dist-gas/                            # Diretório compilado para o clasp (ignorado no Git)
```

---

## 🚀 Como Executar o Projeto Localmente

### Pré-requisitos
- **Node.js:** Versão 20.19.0 ou superior (verifique com `node --version`).
- **NPM:** Versão 10 ou superior.

### 1. Instalação das Dependências
Na raiz do repositório, navegue para a pasta `frontend` e instale os pacotes:

```bash
cd frontend
npm install
```

### 2. Executar em Modo de Desenvolvimento
Para abrir a interface local com hot-reload no navegador:

```bash
npm run dev
```

A aplicação abrirá em `http://localhost:5173`. Em ambiente local, ela detecta a ausência do objeto `google.script.run` e funciona no modo de desenvolvimento local.

### 3. Validação de Tipos (TypeScript)
Para executar a checagem estrita de tipos sem gerar arquivos:

```bash
npm run typecheck
```

### 4. Build de Produção para o Google Apps Script
Para compilar o frontend em arquivo único e gerar a pasta `dist-gas/` pronta para o Apps Script:

```bash
npm run build:gas
```

O script validará que todos os scripts e folhas de estilo foram incorporados diretamente no HTML, sem referências a arquivos externos.

---

## ☁️ Implantação no Google Apps Script (Clasp)

Protótipo publicado como Web App:

- **URL de acesso:** https://script.google.com/macros/s/AKfycbwUPqxziR23QX2eqfdzO-flt6FecVsoZB3i7agQwFkBdHpaftyvwavyoyxwSaSdVd5wlA/exec
- **Projeto no Apps Script:** `1QwX5MF9HyAvx2tpgpVtJLMUsIhvtEp2UD8UnjxrL-iHsmxbvxoG9n08m`
- **Implantação:** `AKfycbwUPqxziR23QX2eqfdzO-flt6FecVsoZB3i7agQwFkBdHpaftyvwavyoyxwSaSdVd5wlA` (ID fixo — cada novo deploy com este mesmo ID atualiza o link acima, sem trocar a URL)
- **Executar como:** usuário que acessa (`USER_ACCESSING`)
- **Quem tem acesso:** qualquer pessoa com conta Google (`ANYONE`)

Cada visitante executa a aplicação na própria conta e recebe a sua própria planilha e pasta no Drive — o isolamento por conta descrito nas decisões arquiteturais.

Para republicar após alterações:

```bash
cd frontend && npm run build:gas
cd .. && cp gas/appsscript.json dist-gas/appsscript.json   # o clasp create sobrescreve o manifesto
clasp push --force
clasp create-deployment \
  --deploymentId AKfycbwUPqxziR23QX2eqfdzO-flt6FecVsoZB3i7agQwFkBdHpaftyvwavyoyxwSaSdVd5wlA \
  --description "nova versão"
```

---

## 📈 Roteiro de Implementação das 9 Etapas

| Etapa | Foco | Status |
|---|---|:---:|
| **Etapa 1** | Estrutura base, Vite, TypeScript, `company.config.ts`, tipos e build | ✅ **Concluída** |
| **Etapa 2** | Camada de comunicação (`gasAdapter`), `MockBackend` e testes locais | ✅ **Concluída** |
| **Etapa 3** | Inicialização Google: pasta Drive, planilha com 6 abas e categorias | ✅ **Concluída** |
| **Etapa 4** | Backend: `ProductService`, validações e integridade | ✅ **Concluída** |
| **Etapa 5** | Backend: `InventoryService`, cálculo dinâmico de saldos e `LockService` | ✅ **Concluída** |
| **Etapa 6** | Frontend: Layout principal, navegação local e Dashboard de indicadores | ✅ **Concluída** |
| **Etapa 7** | Frontend: Módulo completo de Produtos (busca, filtros e tamanhos) | ✅ **Concluída** |
| **Etapa 8** | Frontend: Movimentações, histórico auditável e contingência de backup | ✅ **Concluída** |
| **Etapa 9** | Build final, deploy via clasp, testes integrados reais e evidências | ✅ **Concluída** |

---

## ⚠️ Limitações Conhecidas do Protótipo

- **Isolamento por Conta:** Cada conta Google possui sua própria planilha independente. Não há compartilhamento de base entre funcionários da mesma loja nesta versão.
- **Restauração Contingencial:** O arquivo `backup.json` é uma cópia de segurança. A restauração automática não faz parte do MVP, devendo ser conduzida com validação prévia para não sobrescrever dados recentes válidos.
- **Latência Nativa:** Chamadas `google.script.run` possuem tempo de resposta de 1 a 3 segundos no servidor do Google.
