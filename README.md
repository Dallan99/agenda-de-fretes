# Agenda de Fretes

Crie um sistema web chamado "Agenda de Fretes" para a empresa ConexVelo Transportes e Logística. Ele serve para a equipe de operação encontrar rapidamente transportadores e motoristas por tipo de veículo (modal) e estado, e chamar no WhatsApp para oferecer fretes. Todo o sistema deve estar em português do Brasil.

## Identidade visual
- Use o logo anexado no cabeçalho e na tela de login.
- Cores: azul-marinho #0A335E (principal), laranja #F47A1F (botões de ação e destaques), fundo #F3F5F8, texto #0F1F33.
- Fonte dos títulos: Lexend. Fonte do texto: Barlow.
- Visual limpo e profissional, com tema claro e escuro.
- Precisa funcionar bem no celular: a lista vira cartões em telas pequenas.

## Backend e acesso
- Use Supabase com autenticação por e-mail e senha.
- Dois perfis de acesso:
  - Admin: pode tudo, inclusive importar e excluir.
  - Operador: pode buscar, adicionar e editar, mas não pode excluir.
- Registre quem criou e quem editou cada contato, com data e hora.

## Tabela "contatos"
- id
- nome (obrigatório)
- telefone: guardar só os dígitos, com 55 na frente, ex.: 5511981011299
- empresa
- uf
- cidade_regiao
- modais (lista de valores)
- observacao
- ativo (booleano, padrão true)
- criado_por, criado_em, atualizado_por, atualizado_em

Valores possíveis para modais: Carreta, Truck, Toco, 3/4, VUC, Van/Utilitário, Moto, Baú, Refrigerado, Munck, Sider, Bitrem, Prancha, Cegonha.

## Tela principal (busca)
1. Filtros no topo:
   - Campo de busca livre (nome, empresa, cidade ou número). Ignorar acentos e maiúsculas.
   - Seletor de UF com a quantidade de contatos em cada estado, ex.: "SP (518)".
   - Botões (chips) de modal com seleção múltipla. Mostra quem tem QUALQUER um dos modais marcados. Cada chip mostra a quantidade.
   - Chip extra "Sem modal".
   - Exemplo de uso: marcar UF = SP e modal = Carreta mostra todas as carretas de SP.
2. Contador em destaque, ex.: "42 contatos – Carreta em SP".
3. Lista com nome, empresa, telefone formatado "(11) 98101-1299", UF + cidade, etiquetas dos modais e observação.
   - Paginação ou "carregar mais" a cada 100.
   - Ordem alfabética.
4. Em cada contato:
   - Botão verde "WhatsApp":
     - no computador abre https://web.whatsapp.com/send?phone=NUMERO&text=MENSAGEM em nova aba;
     - no celular abre https://wa.me/NUMERO?text=MENSAGEM.
   - Botão "Editar".
5. Caixa "Mensagem pronta para o WhatsApp":
   - Campo de texto onde o operador escreve a oferta do frete (origem, destino, peso, data).
   - O texto já vai preenchido em todas as conversas abertas.
   - Salvar por usuário.
   - Opcional: modelos salvos com nome, ex.: "Carga Campinas x Curitiba".

## Ações sobre a lista filtrada
- Baixar Excel (.xlsx) com as colunas Nome, Telefone, Empresa, UF, Região, Modal, Observação e Link WhatsApp.
- Baixar PDF em A4 paisagem:
  - logo no cabeçalho;
  - título "Contatos de fretes – Carreta em SP";
  - data de geração e quantidade de contatos;
  - linha laranja abaixo do cabeçalho;
  - tabela com cabeçalho azul-marinho.
- Imprimir: abre uma versão da lista formatada para impressão e chama a impressão do navegador.
- Copiar números: copia "Nome: telefone" de todos os contatos da lista.
- Selecionar contatos com checkbox, para baixar ou copiar só os selecionados.

## Cadastro e edição
- Formulário com nome, telefone, empresa, UF, cidade/região, modais (checkboxes) e observação.
- Formatar o telefone automaticamente:
  - aceitar com ou sem DDD, com ou sem +55;
  - remover códigos de operadora (ex.: "021 (11) 98765-4321" vira 5511987654321).
- Preencher a UF automaticamente pelo DDD, usando a tabela de DDDs do Brasil.
- Avisar se o número já estiver cadastrado e mostrar com qual nome, antes de salvar.
- Exclusão só para admin, com confirmação. Usar exclusão lógica (ativo = false).

## Importação (somente admin)
1. Importar planilha .xlsx ou .csv.
2. Mapear as colunas: Nome, Telefone/WhatsApp, Empresa/Transportadora, UF, Região, Tipo de veículo, Observação.
3. Na coluna de modal, separar vários valores por vírgula.
4. Se não houver modal, tentar identificar pelo nome do contato, comparando palavras inteiras. Exemplos:
   - "TSP João Carreta MG" → Carreta;
   - "Nilson TRUCK SP" → Truck;
   - "Igor Fiorino" → Van/Utilitário;
   - "Jerdevan", "Ivan" e "Bauru" NÃO devem ser identificados como Van ou Baú.
5. Mostrar uma prévia antes de importar, com novos, duplicados (mesmo telefone) e com erro.
6. Deixar escolher entre ignorar ou atualizar os duplicados.

## Painel resumo
- Total de contatos.
- Gráfico de barras por modal.
- Gráfico de barras por UF.
- Contatos sem modal, para completar o cadastro.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/d61ea874-5509-42ae-bafd-d53853f0339a).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
