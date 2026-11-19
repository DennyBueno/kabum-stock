Kabum Stock
Protótipo web de controle simplificado de estoque para a Kabum Rock Bar, desenvolvido como projeto acadêmico da Atividade Extensionista II do curso de Análise e Desenvolvimento de Sistemas (ADS).
Status: em desenvolvimento. Este repositório documenta a proposta e a implementação do protótipo. Funcionalidades descritas como planejadas só devem ser consideradas concluídas quando estiverem implementadas e testadas.

Problema
O controle de produtos da Kabum Rock Bar é realizado com planilhas e atualizações manuais. Embora a responsável procure manter os registros atualizados, podem ocorrer divergências entre as quantidades registradas e o estoque físico. Isso dificulta a consulta rápida do saldo e a identificação de itens que precisam de reposição.
Objetivo
Desenvolver um protótipo simples que centralize o cadastro de produtos e o registro de entradas e saídas, facilitando o acompanhamento das quantidades disponíveis.
Escopo do protótipo
O foco desta versão é o controle de estoque. Não fazem parte do escopo inicial módulos de vendas, pagamentos, emissão fiscal, reservas, agenda de eventos ou integração com o sistema Bling.
Categorias previstas
- Camisetas: com controle separado por tamanho: P, M, G, GG e XG.
- Vestuário geral.
- Acessórios.
- Cerveja.
- Refrigerante.
- Água.
Funcionalidades previstas
- Cadastro e consulta de produtos.
- Seleção de categoria e, para camisetas, tamanho.
- Definição de quantidade atual e estoque mínimo.
- Registro de entrada e saída de produtos.
- Atualização do saldo após cada movimentação válida.
- Histórico de movimentações.
- Identificação visual de produtos abaixo do estoque mínimo.
- Inicialização da estrutura de dados no Google Sheets, caso ainda não exista.
- Atualização de um arquivo de backup JSON no Google Drive após operações que alterem os dados.
Arquitetura proposta
A interface será construída com React e TypeScript. O Google Apps Script ficará responsável pelas operações de backend e pelas regras de negócio. O Google Sheets será o armazenamento principal, e o Google Drive manterá um arquivo JSON de backup atualizado após as operações de escrita.
```mermaid
flowchart TD
    U[Usuário no navegador] --> UI[Interface React + TypeScript]
    UI -->|google.script.run| GAS[Google Apps Script\nRegras de negócio e validações]
    GAS -->|Leitura e escrita| SHEETS[(Google Sheets\nProdutos e movimentações)]
    GAS -->|Atualiza o mesmo arquivo| DRIVE[(Google Drive\nbackup.json)]
```
Tecnologias planejadas
Tecnologia	Responsabilidade
React	Construção da interface web
TypeScript	Tipagem e lógica do frontend
Vite	Desenvolvimento e build do frontend
Google Apps Script	Operações de backend e regras de negócio
Google Sheets	Persistência principal dos dados
Google Drive	Armazenamento do arquivo JSON de backup
clasp	Desenvolvimento e publicação do Apps Script pelo terminal


A integração entre a interface e o Apps Script deverá utilizar google.script.run quando a aplicação for servida pelo HTML Service do Apps Script.
Modelo inicial de dados
A planilha será preparada automaticamente com abas semelhantes a estas:
- Categorias: lista de categorias e tamanhos disponíveis para camisetas.
- Produtos: identificação, nome, categoria, tamanho (quando aplicável), quantidade atual e estoque mínimo.
- Movimentações: data, produto, tipo de operação, quantidade e saldo resultante.
- Configurações: versão do esquema e parâmetros necessários para inicialização.
Os produtos e quantidades de exemplo usados durante o desenvolvimento são dados fictícios. Os dados reais da empresa não devem ser publicados neste repositório.
Regras de negócio principais
1. Cada produto deve possuir um identificador único.
2. Camisetas devem ser controladas separadamente por tamanho (P, M, G, GG e XG).
3. Uma entrada aumenta o saldo do produto.
4. Uma saída diminui o saldo do produto.
5. O sistema não deve permitir uma saída maior que a quantidade disponível.
6. Toda movimentação confirmada deve ser registrada no histórico.
7. Uma operação só deve ser apresentada como concluída depois que a gravação no Google Sheets for confirmada.
8. Após uma operação que altere os dados, o sistema tentará atualizar o mesmo arquivo backup.json no Drive. Se o backup falhar, deverá informar o usuário sem ocultar que a gravação principal já foi realizada.
Persistência, contas Google e backup
- O Google Sheets será a fonte principal dos dados.
- A planilha será associada à conta Google utilizada na configuração do ambiente.
- O ambiente de desenvolvimento poderá utilizar uma conta pessoal do desenvolvedor; a implantação para uso na loja deverá ser configurada com a conta escolhida pela responsável.
- O backup será um único arquivo JSON atualizado (sobrescrito) após operações de escrita, evitando a criação de vários arquivos por operação.
- A recuperação do backup deverá ser tratada como uma operação explícita, com validação antes de substituir os dados atuais.
A autenticação e as permissões deverão ser configuradas de acordo com o modo de implantação do Apps Script. Não publique uma implantação com permissão de escrita aberta a qualquer pessoa.
Como executar
As instruções de instalação e execução serão adicionadas após a implementação da estrutura definitiva do projeto. A aplicação depende da configuração de um projeto Google Apps Script, da autorização da conta Google e da implantação adequada do HTML Service.
Testes planejados
- Criar um produto em cada categoria aplicável.
- Cadastrar camisetas em tamanhos diferentes e verificar se os saldos ficam separados.
- Registrar entradas e conferir o aumento do saldo.
- Registrar saídas e conferir a diminuição do saldo.
- Tentar registrar uma saída maior que o saldo e verificar se o sistema bloqueia a operação.
- Verificar o histórico de movimentações.
- Reabrir a aplicação e confirmar que os dados continuam disponíveis na planilha.
- Verificar se o mesmo arquivo de backup JSON é atualizado após uma operação de escrita.
- Simular falha na atualização do backup e conferir se a interface informa a situação corretamente.
Limitações conhecidas do escopo
Este projeto é um protótipo acadêmico e não pretende substituir um ERP ou sistema comercial completo. A versão inicial não inclui emissão fiscal, processamento de pagamentos, integração com Bling, gestão de clientes, reservas ou agenda de eventos. O uso real depende da configuração correta de permissões, compartilhamento e proteção da planilha e do projeto Apps Script.
Evidências do projeto
Capturas de tela da interface, testes e registros do desenvolvimento serão adicionados aqui conforme forem concluídos. O relatório acadêmico apresentará as evidências correspondentes ao protótipo efetivamente implementado.
Contexto acadêmico
Projeto desenvolvido no âmbito da Atividade Extensionista II (AE II), com o objetivo de propor e demonstrar uma solução tecnológica simples para uma necessidade identificada em uma instituição da comunidade.
Importante antes de tornar o repositório público: remova credenciais, tokens, arquivos de configuração locais, IDs privados de planilhas quando não forem necessários, backups reais e quaisquer dados pessoais ou comerciais da empresa. Utilize somente dados fictícios nas demonstrações.
