# 🎸 Kabum Stock

> **Protótipo web de controle simplificado de estoque para a Kabum Rock Bar**, desenvolvido como projeto acadêmico da **Atividade Extensionista II** do curso de Análise e Desenvolvimento de Sistemas (ADS).

![Contexto](https://img.shields.io/badge/Projeto-Acad%C3%AAmico%20(ADS)-blue)

*Este repositório documenta a proposta e a implementação do protótipo. Funcionalidades descritas como planejadas só devem ser consideradas concluídas quando estiverem efetivamente implementadas e testadas.*

---

## 📋 Visão Geral

### Problema
O controle de produtos da Kabum Rock Bar é realizado atualmente por meio de planilhas e atualizações manuais. Embora a responsável procure manter os registros atualizados, podem ocorrer divergências entre as quantidades registradas e o estoque físico, dificultando a consulta rápida do saldo e a identificação de itens que precisam de reposição.

### Objetivo
Desenvolver um protótipo simples que centralize o cadastro de produtos e o registro de entradas e saídas, facilitando o acompanhamento em tempo real das quantidades disponíveis.

### Escopo do Protótipo
O foco desta versão é estritamente o **controle de estoque**.
* **Fora do escopo inicial:** módulos de vendas, pagamentos, emissão fiscal, reservas, agenda de eventos ou integração com o sistema Bling.

---

## 📦 Categorias e Funcionalidades

### Categorias Previstas
* **Camisetas:** com controle separado por tamanho (`P`, `M`, `G`, `GG` e `XG`).
* **Vestuário geral**
* **Acessórios**
* **Cerveja**
* **Refrigerante**
* **Água**

### Funcionalidades Previstas
* [ ] Cadastro e consulta de produtos.
* [ ] Seleção de categoria e, para camisetas, controle específico de tamanho.
* [ ] Definição de quantidade atual e estoque mínimo.
* [ ] Registro de entrada e saída de produtos com atualização automática de saldo.
* [ ] Histórico completo de movimentações.
* [ ] Identificação visual de produtos abaixo do estoque mínimo.
* [ ] Inicialização automática da estrutura de dados no Google Sheets, caso ainda não exista.
* [ ] Atualização contínua de um arquivo de backup (`backup.json`) no Google Drive após operações de escrita.

---

## 🏗️ Arquitetura e Tecnologias

A interface será construída com **React** e **TypeScript**. O **Google Apps Script** ficará responsável pelas operações de backend e pelas regras de negócio. O **Google Sheets** atuará como armazenamento principal, enquanto o **Google Drive** manterá um arquivo JSON de backup atualizado após as alterações.

```mermaid
flowchart TD
    U[Usuário no navegador] --> UI[Interface React + TypeScript]
    UI -->|google.script.run| GAS[Google Apps Script\nRegras de negócio e validações]
    GAS -->|Leitura e escrita| SHEETS[(Google Sheets\nProdutos e movimentações)]
    GAS -->|Atualiza o mesmo arquivo| DRIVE[(Google Drive\nbackup.json)]
```

### Stack Planejada

| Tecnologia | Responsabilidade |
| :--- | :--- |
| **React** | Construção da interface web |
| **TypeScript** | Tipagem e lógica do frontend |
| **Vite** | Desenvolvimento e build do frontend |
| **Google Apps Script** | Operações de backend e regras de negócio |
| **Google Sheets** | Persistência principal dos dados |
| **Google Drive** | Armazenamento do arquivo JSON de backup |
| **clasp** | Desenvolvimento e publicação do Apps Script pelo terminal |

> **Nota técnica:** A integração entre a interface e o backend deverá utilizar `google.script.run` quando a aplicação for servida pelo *HTML Service* do Apps Script.

---

## 🗄️ Modelo Inicial de Dados

A planilha será estruturada automaticamente com as seguintes abas:

* **`Categorias`:** lista de categorias e tamanhos disponíveis para camisetas.
* **`Produtos`:** identificação, nome, categoria, tamanho (quando aplicável), quantidade atual e estoque mínimo.
* **`Movimentações`:** data, produto, tipo de operação, quantidade e saldo resultante.
* **`Configurações`:** versão do esquema e parâmetros necessários para inicialização.

*Aviso: Os produtos e quantidades utilizados durante o desenvolvimento são fictícios. Dados reais da empresa não devem ser publicados neste repositório.*

---

## ⚙️ Regras de Negócio Principais

1. **Unicidade:** Cada produto deve possuir um identificador único.
2. **Grade de tamanhos:** Camisetas devem ser controladas separadamente por tamanho (`P`, `M`, `G`, `GG` e `XG`).
3. **Entradas:** Uma entrada aumenta o saldo disponível do produto.
4. **Saídas:** Uma saída diminui o saldo disponível do produto.
5. **Bloqueio de saldo negativo:** O sistema não deve permitir uma saída maior que a quantidade disponível em estoque.
6. **Rastreabilidade:** Toda movimentação confirmada deve ser registrada na aba de histórico.
7. **Confirmação de escrita:** Uma operação só deve ser apresentada como concluída após a gravação no Google Sheets ser confirmada.
8. **Resiliência de backup:** Após uma operação que altere os dados, o sistema tentará atualizar o mesmo arquivo `backup.json` no Drive. Se o backup falhar, a interface deverá informar o usuário sem ocultar que a gravação principal já foi realizada.

---

## 🔐 Persistência, Contas e Segurança

* **Fonte da verdade:** O Google Sheets será a fonte principal dos dados, associado à conta Google configurada no ambiente.
* **Ambientes:** O desenvolvimento pode utilizar uma conta pessoal; a implantação para uso na loja deverá ser configurada na conta escolhida pela responsável.
* **Estratégia de backup:** Um único arquivo `backup.json` será sobrescrito após operações de escrita, evitando o acúmulo de múltiplos arquivos. A restauração desse backup será uma operação explícita com validação prévia.
* **Permissões:** A autenticação deve seguir o modo de implantação do Apps Script. **Nunca** publique uma implantação com permissão de escrita aberta a qualquer pessoa.

---

## 🚀 Como Executar

As instruções detalhadas de instalação e execução serão adicionadas após a implementação da estrutura definitiva do projeto. A execução depende de:
1. Configuração de um projeto no **Google Apps Script**.
2. Autorização de acesso à conta Google vinculada.
3. Implantação adequada via **HTML Service**.

---

## 🧪 Testes Planejados

* [ ] Criar um produto em cada categoria aplicável.
* [ ] Cadastrar camisetas em tamanhos diferentes e verificar o isolamento dos saldos.
* [ ] Registrar entradas e conferir o incremento correto do saldo.
* [ ] Registrar saídas e conferir a dedução correta do saldo.
* [ ] Tentar registrar uma saída maior que o saldo disponível e validar o bloqueio da operação.
* [ ] Conferir o registro correto no histórico de movimentações.
* [ ] Reabrir a aplicação e confirmar a persistência dos dados na planilha.
* [ ] Verificar se o mesmo arquivo `backup.json` é sobrescrito após uma operação de escrita.
* [ ] Simular falha na atualização do backup e validar o alerta na interface.

---

## ⚠️ Limitações Conhecidas

Este projeto é um **protótipo acadêmico** e não pretende substituir um ERP ou sistema comercial completo. A versão inicial não contempla emissão fiscal, processamento de pagamentos, integração com Bling, gestão de clientes, reservas ou agenda de eventos. O uso em produção depende da configuração adequada de permissões, compartilhamento e proteção da planilha e do projeto Apps Script.

---

## 📸 Evidências e Contexto Acadêmico

* **Evidências:** Capturas de tela da interface, testes e registros de desenvolvimento serão adicionados aqui conforme forem concluídos, acompanhando o relatório acadêmico final.
* **Contexto:** Projeto desenvolvido no âmbito da **Atividade Extensionista II (AE II)**, visando propor e demonstrar uma solução tecnológica acessível para uma demanda real da comunidade.

> **⚠️ Importante antes de tornar o repositório público:**  
> Remova credenciais, tokens, arquivos de configuração locais, IDs privados de planilhas, backups reais e quaisquer dados pessoais ou comerciais da empresa. Utilize exclusivamente dados fictícios nas demonstrações.
