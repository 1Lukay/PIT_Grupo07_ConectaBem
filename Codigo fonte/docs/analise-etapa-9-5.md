# Análise Etapa 9.5 — campanhas, doações, estoque, usuários e rotas afins

Data: 2026-11-11
Escopo: comparação `Conecta_Bem-main` (já unificado em `conectabem-unificado`) × `Conecta_bem_luizHenrique`.
Sem alteração de código nesta etapa.

## Método

- Arquivos `.js` do Luiz copiados para `/tmp/etapa95/luiz` e normalizados com o Prettier do main
  (`.prettierrc.json`) antes do `diff`.
- Views `.ejs` não são suportadas pelo Prettier; comparação manual com `diff -u -w` (ignorando
  espaços) e leitura integral das views.
- Regra de decisão: **main é a base**; do Luiz só se adota o que for (a) visual ou (b) regra de
  negócio nova que **não remova** campos, rotas ou funcionalidades.

## Resumo executivo

| Grupo                        | Decisão                                         | Motivo                                                           |
| ---------------------------- | ----------------------------------------------- | ---------------------------------------------------------------- |
| `campanhas.routes.js`        | **Manter main**                                 | Idênticos                                                        |
| `campanhas.controller.js`    | **Mesclar**                                     | Manter lógica de itens; adotar `formatarData`                    |
| `campanhas.service.js`       | **Adotar validações do Luiz**                   | Regra nova compatível com migrations 025/026                     |
| `campanhas.repository.js`    | **Manter main**                                 | Luiz não traz `item_nome` nas distribuições                      |
| Views de campanhas           | **Mesclar**                                     | Visual do Luiz, preservando coluna Item e select por item        |
| Doações (JS + views)         | **Manter main**                                 | Luiz está no modelo por tipo (pré-Sprints 6/7)                   |
| Estoque (JS + views)         | **Manter main**                                 | Luiz não tem CRUD de item, busca, unidade nem mínimo por item    |
| Usuários                     | **Manter main agora; adotar itens na Etapa 13** | `ativo/status` do main é obrigatório; restante é UX/segurança    |
| Rotas doadores/beneficiários | **Manter main**                                 | Luiz não tem `auditAccess` (LGPD) nem `PATCH`                    |
| `utils/tiposDoacao.js`       | **Manter main**                                 | Luiz não tem `UNIDADES_ITEM`                                     |
| `app.js` (`campanhasPage`)   | **Corrigir na Etapa 10**                        | Local nunca é definido no main → CSS/classe condicionais inertes |

---

## 1. Campanhas

### 1.1 Rotas

`campanhas.routes.js`: **idênticos**. Manter main.

### 1.2 Controller

Diferenças:

- Luiz **removeu** `estoqueService`, `itensPorTipo` e o local `itens` dos renders de
  `resultados` (sobraram apenas `tipos`). O main evoluiu (Sprints 6/7): distribuição referencia
  **item** (`item_id`), com o tipo derivado do item; o formulário de resultados usa `<optgroup>`
  por tipo.
- Luiz adicionou `formatarData(valor)` (Intl `pt-BR`, `dateStyle: 'long'`, UTC) e passa esse
  local para `listar` e `detalhar`.

Decisão:

- **Manter** `itensPorTipo` + `estoqueService.listarItensParaSelecao()` e o local `itens` em
  `formularioResultados`/erro. Adotar o select por tipo do Luiz removeria a distribuição por item
  (RN03 por item) e quebraria os testes de doações/campanhas.
- **Adotar** `formatarData` como local de `listar` e `detalhar` (as views do Luiz dependem dele).

### 1.3 Service

Luiz adiciona:

- `validarData` real: além do regex `YYYY-MM-DD`, valida ano/mês/dia (ex.: `2026-02-30` falha).
- `normalizarDados` exige `titulo`, `descricao`, `dataInicio`, `dataFim` e `status`.
- `validarDataPlanejada(status, dataInicio)`: campanha `PLANEJADA` exige início **>= hoje**.

Decisão: **adotar as três validações**. Não removem campo/rota e alinham o serviço ao banco
(migrations 025/026 tornaram `campanha.descricao` `NOT NULL`; hoje o main ainda aceita `null`).
Manter o restante do service do main e exportar `validarDataPlanejada` como o Luiz faz.

### 1.4 Repository

Única diferença: `listDistribuicoes` do Luiz **não** faz `LEFT JOIN item_doacao` nem retorna
`item_nome`. Decisão: **manter main** (a coluna Item é exibida no detalhe e coberta pelos Sprints).

### 1.5 Views

| View             | Luiz                                                                                                               | Decisão Etapa 10                                                                       |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `list.ejs`       | Header/eyebrow, badge de status, datas longas, modal de exclusão                                                   | **Adotar visual**; mantém colunas, links e exclusão (modal envia `DELETE`)             |
| `form.ejs`       | Visual novo, `descricao` `required`, `maxlength=255`, JS de `min` para datas (calcula `dataAtual` na própria view) | **Adotar**; recomenda-se manter `novalidate` do main para exibir mensagens do servidor |
| `detalhe.ejs`    | Visual novo + `formatarData`                                                                                       | **Mesclar**: adotar visual, **manter coluna Item** (`item_nome`) e as demais seções    |
| `associar.ejs`   | Apenas header/eyebrow                                                                                              | **Adotar visual** (sem perda funcional)                                                |
| `resultados.ejs` | Cards visuais, mas troca o select de **item** por select de **tipo**                                               | **Mesclar**: adotar visual, **manter select por item** (`itens`/`<optgroup>`)          |

Locais exigidos pelas views do Luiz (todos já previstos, exceto `formatarData`):

- `list`: `campanhas`, `status`, `inicio`, `fim`, `rotulosStatus`, `formatarData`.
- `form`: `campanha`, `form`, `erro` (e `dataAtual` calculado dentro da view).
- `detalhe`: `campanha`, `voluntarios`, `atendimentos`, `distribuicoes`, `rotulosStatus`,
  `rotulosTipos`, `formatarData`.
- `associar`: `campanha`, `associados`, `disponiveis`, `erro`.
- `resultados`: `campanha`, `beneficiarios`, `tipos` **+ `itens` (manter main)**.

### 1.6 CSS e layout

- `src/public/css/campanhas.css` (copiado na Etapa 9) contém todas as classes usadas:
  `pagina-campanhas`, `campanhas-cabecalho`, `campanhas-eyebrow`, `campanhas-descricao`,
  `titulo-campanha`, `status-campanha`/`status-*`, `modal-exclusao-campanha`,
  `aviso-exclusao-campanha`, `icone-alerta-exclusao`, `campanha-formulario`,
  `campanha-resumo`, `campanha-dado`, `campanha-descricao-detalhe`, `campanha-acoes`.
- Bootstrap bundle 5.3.3 já é carregado em `layouts/main.ejs` → modal funciona.
- **Problema encontrado:** `layouts/main.ejs` usa `campanhasPage`, mas `src/app.js` **não define**
  esse local (o Luiz define em `app.js`: `res.locals.campanhasPage = req.path.startsWith('/campanhas')`).
  Sem isso, o `<link>` do CSS e a classe `pagina-campanhas-body` nunca são aplicados.
  **Corrigir na Etapa 10** dentro do middleware de flash.

---

## 2. Doações — manter main integralmente

Luiz está no modelo antigo, **por tipo**, anterior aos Sprints 6/7:

- `controller`: remove `UNIDADES_ITEM`, `itens` e usa `tipos` no lugar de `itens`/`itensPorTipo`.
- `service`: remove `resolverItem`/`resolverOuCriarItem`; grava `tipo_doacao` direto e
  incrementa/decrementa saldo **por tipo**.
- `repository`: sem `item_id`/`item_nome`; inserts sem item.
- `routes`: idênticas.
- views: sem coluna Item (`list`/`distribuicoes`), sem nome de item/categoria/unidade/datalist em
  `form`, e `distribuicao-form` volta a select de tipo.

Adotar qualquer parte regride RN03 por item, a criação automática de item (Sprint 7) e quebra
`tests/unit/doacoes.service.test.js`. **Nenhuma mudança visual relevante** a portar (as views do
Luiz são Bootstrap simples iguais ao main, apenas com menos campos).

## 3. Estoque — manter main integralmente

Luiz é anterior ao estoque por item:

- Sem CRUD de itens (`estoque/item-form.ejs` não existe no Luiz).
- `listar` sem busca `q`; mínimo por **tipo** (`PUT /estoque/:tipo/minimo`) e não por item
  (`PUT /estoque/:itemId/minimo`).
- Sem `listarItensParaSelecao`, `obterItem`, `criarItem`, `atualizarItem`, `alternarItemAtivo`.
- View sem colunas Item/Unidade, sem busca, sem badge de inativo, sem botões de gestão.

Adotar quebraria doações/campanhas e os testes. **Manter main.**

## 4. Usuários — manter main; adotar melhorias na Etapa 13

- `routes`: idênticas.
- `repository`: **manter main**. O main tem `normalizarAtivoStatus` e grava `ativo` + `status`
  (obrigatório pela migration 027 e pela Etapa 7). O Luiz não conhece `status`.
- `controller`: Luiz atualiza a sessão ao editar o próprio usuário
  (`if (Number(req.session.user.id) === usuario.id) req.session.user = usuario`). **Adotar na
  Etapa 13** (correção de consistência, sem perda).
- `service`: Luiz usa `utils/senha.js` (main já criou o util, mas o service ainda tem cópia local)
  e permite **senha opcional na edição** (hash com `COALESCE` no repository). O plano já prevê
  "senha opcional" na Etapa 13 → adotar lá, com validação `senhaForte` quando preenchida.
- Luiz também **invalida `password_reset_token`** ao editar/desativar/excluir usuário. O main só
  invalida na troca de senha/recuperação. Recomenda-se adotar na Etapa 13 (higiene de segurança;
  adaptar ao `normalizarAtivoStatus` e ao padrão de transação do main).
- `list.ejs`: idêntica.
- `form.ejs`: única diferença é o bloco de senha (opcional na edição com texto de ajuda), já
  coberto pela Etapa 13.

## 5. Rotas de doadores e beneficiários — manter main

- `doadores.routes.js` e `beneficiarios.routes.js` do main têm `auditAccess(...)` (LGPD §11.3) em
  consulta/criação/edição/exclusão; o Luiz não tem auditoria.
- `beneficiarios` do main também expõe `PATCH /:id`; o Luiz não.
- Manter main (não há mudança visual nessas rotas).

## 6. `utils/tiposDoacao.js` — manter main

Única diferença: o main exporta `UNIDADES_ITEM` (usado por doações/estoque na criação de item e no
select de unidade). O Luiz não tem. **Manter main.**

## 7. Impacto nos testes existentes (201)

- `tests/integration/campanhas.test.js` envia `descricao`, `data_inicio`, `data_fim` e `status`
  (`ATIVA`) → passa com as novas validações; a asserção de mensagem de período continua válida.
- `tests/unit/campanhas.service.test.js` usa os mesmos campos → passa.
- Views do Luiz preservam os textos/links verificados (`Ana Voluntária`, `Maria Assistida`,
  mensagem de período) e a exclusão via `DELETE`.
- Nenhum teste depende do formato ISO cru das datas de campanhas (as datas longas só aparecem nas
  views de campanhas).

## 8. Testes novos sugeridos para a Etapa 10

1. Unitário `campanhas.service`: `descricao` vazia → "Descrição é obrigatória."; `data_inicio`
   vazia → "Data de início é obrigatória."; `status` vazio; data inválida de calendário
   (`2026-02-30`) → "Data de início inválida."; `PLANEJADA` com início no passado →
   "A data de início de uma campanha planejada deve ser igual ou posterior à data atual."
2. Integração: `POST /campanhas` sem `descricao` → 400 com a mensagem na view; com dados válidos →
   302 e registro criado.
3. UI: `GET /campanhas` como admin contém `pagina-campanhas-body`/link do CSS (valida a correção do
   `campanhasPage`) e o detalhe contém a coluna **Item**; `GET /campanhas/:id/resultados` contém
   `name="item_id"` (select por item preservado).

## 9. Checklist da Etapa 10

- [ ] Adicionar `res.locals.campanhasPage = req.path.startsWith('/campanhas')` em `src/app.js`.
- [ ] Service: validações do Luiz (`validarData` real, campos obrigatórios, `validarDataPlanejada`).
- [ ] Controller: manter itens; adicionar `formatarData` em `listar`/`detalhar`.
- [ ] Views: adotar `list`/`form`/`associar`; mesclar `detalhe` (coluna Item) e `resultados`
      (select por item).
- [ ] Testes novos da seção 8; `npm run format`, `npm run lint`, `npm test`.
- [ ] `docker compose up -d --build`: `/campanhas` com visual novo, CSS aplicado, CRUD ok.

## 10. Decisões pendentes de confirmação (com recomendação)

1. **Fuso do "hoje"** em `validarDataPlanejada`: o Luiz usa a data local do servidor (container
   tende a UTC). Recomendação: manter como está (comparação de strings `YYYY-MM-DD`), risco baixo;
   se quisermos rigor com o horário de Brasília, tratar na Etapa 16.
2. **Senha opcional + invalidação de tokens de reset** em `/usuarios`: recomendo adotar na Etapa 13
   (já previsto "senha opcional"; invalidação é melhoria de segurança).
3. **`novalidate` no formulário de campanha**: recomendo manter o do main para exibir mensagens do
   servidor (as do Luiz não têm `novalidate`, ativando validação do navegador antes do POST).
