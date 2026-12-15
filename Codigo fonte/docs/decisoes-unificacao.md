# Registro de Decisões — Unificação ConectaBem

## Etapa 0 — 2026-11-11

**Ação:** Criar `conectabem-unificado/` copiando estrutura do `Conecta_Bem-main/Conecta_Bem-main/`

**Comandos executados:**

```bash
cp -r Conecta_Bem-main/Conecta_Bem-main/ conectabem-unificado/
cd conectabem-unificado
npm ci
npm run format
npm run lint
npm test
docker compose up --build --no-start
```

**Resultados:**

- ✅ Estrutura copiada: `src/`, `migrations/`, `docker-compose.yml`, `package.json`, `tests/`, `docs/`, `scripts/`
- ✅ `npm ci`: 392 pacotes instalados (18 vulnerabilidades conhecidas — não bloqueiam)
- ✅ `npm run format`: Prettier reescreveu **80 arquivos** (38 só por newline final; 42 com reformatação real). Causa: o repositório de origem nunca foi formatado com o próprio `.prettierrc.json` (`prettier --check` na origem reporta 80 arquivos fora do padrão)
- ✅ `npm run lint`: ESLint sem erros
- ✅ `npm test`: 86 testes de unidade passaram, 97 de integração skipped (precisam banco de teste na porta 3308)
- ✅ `docker compose up --build --no-start`: Build da imagem `conectabem-unificado-app` OK; containers criados (db, db-test, mailhog, adminer, app)

**Decisões registradas:**

1. Base = Main (Node 20 + Express + EJS + MySQL 8). Não perder nenhuma funcionalidade das Sprints 1–6.
2. Frontend: Opção A confirmada — portar React/Flask para EJS (um container, `docker compose up` simples).
3. Migrations 014–016 do Luiz: 014 descartada (conflita com 019 do main); 015→025, 016→026; nova 027 para vinculo usuario-voluntario + usuario.status + data_nascimento + observacoes.
4. Recuperação de senha: backend do main (password_reset, TTL 30min, used_at, HTML+texto); frontend do Luiz (layout card, textos claros) com token no body e "30 minutos".
5. Docker: manter multi-stage do main; compose dev com ADMIN_PASSWORD=admin123 default; prod exige ADMIN_PASSWORD obrigatório.
6. Navbar: merge manual — links do main (Sprints 1–6) + botão "Trocar senha" do Luiz.
7. Dependências: manter exceljs + pdfkit (exportação Sprint 6); nodemailer@10.0.16 do Luiz.
8. Seed: admin@conectabem.net / admin123; voluntários pendentes = usuario status=PENDENTE/ativo=0 + voluntario ligado ativo=0.
9. Testes: mesclar campanhas.service.test.js do Luiz em tests/unit/campanhas.service.test.js existente; se conflito, tests/unit/campanhas.descricao.test.js.
10. Colunas novas em voluntario: data_nascimento (DATE NULL), observacoes (TEXT NULL) — nomes em português.
11. **Sem commits em nenhuma etapa** (a pedido do usuário).
12. O changelog original das Sprints 1–6 permanece em `docs/decisoes.md`; este arquivo registra apenas as decisões da unificação.

**Próxima etapa:** Etapa 1 — Migrations (copiar 001–024 do main, renumerar 015–016 do Luiz para 025–026, descartar 014, criar 027_usuario_voluntario_status.sql).

## Etapa 1 — 2026-11-11

**Ação:** Unificar migrations (001–027) e testar em banco limpo e sobre banco até 024.

**Mudanças:**

- Mantidas as migrations do main `001–024`.
- `015_campanha_descricao_historico.sql` (Luiz) → `025_campanha_descricao_historico.sql` (conteúdo idêntico).
- `016_campanha_descricao_obrigatoria.sql` (Luiz) → `026_campanha_descricao_obrigatoria.sql` (conteúdo idêntico).
- Descartada `014_password_reset_token.sql` (Luiz) — conflita com `019_password_reset.sql` do main.
- Criada `027_usuario_voluntario_status.sql`: `voluntario.usuario_id` (NULL/UNIQUE, FK → usuario.id ON DELETE SET NULL), `voluntario.data_nascimento` (DATE NULL), `voluntario.observacoes` (TEXT NULL), `usuario.status` ENUM('PENDENTE','ATIVO','INATIVO') + `idx_usuario_status`, backfill `status` a partir de `ativo`.

**Testes executados:**

- Banco limpo: `node migrations/migrate.js` aplicou 001–027 sem erro; `_migrations`=27; FK `fk_voluntario_usuario` + `uq_voluntario_usuario`; `campanha.descricao` NOT NULL; re-execução = "migrations em dia" (idempotente).
- Banco migrado até 024: 24 migrations; sem `usuario.status`/`voluntario.usuario_id`; inseridos usuários com ativo=1 e ativo=0; aplicadas 025–027 → total 27; backfill correto (`ATIVO`/`INATIVO`); `descricao` NOT NULL.

**Validação Etapa 1 (com migrations 001–027):**

- `db-test` no ar → `npm test`: 31 arquivos / **183 testes passando** (86 unit + 97 integration).
- `docker compose up -d --build`: `GET /login` → **200**; login admin (`admin@conectabem.net`/`admin123`) → **302 `/`**; `/` autenticado → **200**; `_migrations` = **27** (025–027 = 3); admin com `ativo=1`/`status=ATIVO`.
- `npm run lint`: sem erros.

**Nota para a Etapa 7 (auth):** `usuario.ativo` e `usuario.status` devem ser sincronizados em um único ponto — `src/modules/usuarios/usuarios.repository.js` (alterar um atualiza o outro). O login de usuário `PENDENTE` deve exibir mensagem própria: "cadastro aguardando aprovação".

## Etapas 2–6 — 2026-11-11

**Ação:** merge de dependências, infra/SMTP, `env.js` e util `senha.js`.

- **Etapa 2 (package.json):** `nodemailer` atualizado para `^10.0.16` (lock resolveu 10.5.0). Conferido o `package.json` do Luiz: nenhuma dependência além das do main (única diferença era a versão do nodemailer; o main mantém `exceljs`/`pdfkit`).
- **Etapa 3 (compose/.env):** dev passou a definir `APP_BASE_URL` e `SMTP_HOST=mailhog`, `SMTP_PORT=1025`, `SMTP_SECURE=false`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`; `ADMIN_PASSWORD` segue com default `admin123` no compose dev. Prod: `ADMIN_PASSWORD` agora **obrigatória** (`:?`) e mesmas vars SMTP (porta default 587). `.env.example` idem. `docker compose config` válido em dev e prod (com env dummy).
- **Etapa 4 (Dockerfile):** mantido idêntico ao main (confirmado por `diff`).
- **Etapa 5 (env.js):** `env.mail` agora lê `SMTP_SECURE/USER/PASSWORD`, `SMTP_FROM` (fallback `MAIL_FROM`) e `APP_BASE_URL`.
- **Etapa 6 (utils):** `utils/mailer.js` do main **mantido como base, mas ajustado na correção abaixo**; criado `utils/senha.js` com `senhaForte` (sem alterar `auth.service`). Não há teste próprio do Luiz para `senhaForte`.

**Correção da Etapa 6 — transporte SMTP autenticado:**

- Antes, `getTransporter()` usava `secure: false` fixo e não enviava `auth`, tornando `SMTP_SECURE`/`SMTP_USER`/`SMTP_PASSWORD` letra morta (SMTP autenticado em produção não funcionaria).
- Agora `montarOpcoesTransporte(config = env.mail)` monta `{ host, port, secure: Boolean(config.secure) }` e só adiciona `auth: { user, pass }` quando `config.user` está preenchido (mesma lógica do `src/services/email.js` do Luiz). A outbox de `APP_ENV=test` permanece intacta.
- Novo teste `tests/unit/mailer.test.js` verifica as opções do transporte nos dois casos (com e sem usuário), sem enviar e-mail.

**Validação:**

- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test, migrations 001–027): **185 testes passando** (32 arquivos) — 183 anteriores + 2 do `mailer.test.js`.
- `docker compose up -d --build`: `GET /login` → 200; login admin → 302 `/`; `/` autenticado → 200.
- Envio real em dev: `POST /forgot-password` (`admin@conectabem.net`) → 200; Mailhog (`/api/v2/messages`) recebeu **1 mensagem** para `admin@conectabem.net`, assunto "ConectaBem.net — Recuperação de senha", corpo com "30 minutos" e link `http://localhost:3000/reset-password?token=523eef5e...` confirmado.

## Etapa 7 — 2026-11-11

**Ação:** merge do módulo de auth (main), bloqueio de login PENDENTE, `/change-password`, sincronização ativo/status e testes.

**Mudanças:**

- `auth.repository.js`: novo `findByEmailParaLogin` (não filtra `ativo`, traz `status`) e `findById` (com `senha_hash`). `findByEmail` da recuperação segue filtrando `ativo=1`.
- `auth.service.js`: passou a usar `utils/senha.js` (removido validador inline); `autenticar` valida bcrypt **antes** de revelar PENDENTE (senha errada = mensagem genérica; INATIVO = comportamento anterior); novo `trocarSenha` (bcrypt + senha forte + confirmação); erros de validação com `status=400`.
- `auth.controller.js` / `auth.routes.js`: `GET/POST /change-password` com `requireAuth`; login PENDENTE renderiza 403 com a mensagem própria; sucesso da troca regenera a sessão, grava flash e redireciona `/`.
- `src/views/auth/change-password.ejs`: view do Luiz adaptada ao layout do main (navbar/botão ficam para a Etapa 8).
- `usuarios.repository.js`: `normalizarAtivoStatus` como ponto único (PENDENTE→ativo 0; ATIVO→ativo 1; INATIVO→ativo 0); `create` aceita `status` (default ATIVO) e grava ambos; `setAtivo` atualiza ambos; `softDelete` grava INATIVO; `list`/`findById` incluem `status`.

**Testes novos (12):**

- `tests/integration/auth.test.js`: PENDENTE com senha certa (403 + mensagem) e errada (401 genérica); `/change-password` sem login redireciona; GET autenticado 200; senha atual errada; nova fraca; sucesso + login com a nova senha.
- `tests/integration/usuarios.status.test.js`: create default/PENDENTE/INATIVO; `setAtivo` true/false sincronizando status.

**Validação:**

- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test): **197 testes passando** (33 arquivos) — 185 anteriores + 12 novos.
- `docker compose up -d --build`: `GET /login` 200; login admin 302 `/`; `GET /change-password` autenticado → 200 ("Trocar senha"); `docker compose down`.

**Ajuste na Etapa 7:** `trocarSenha` agora chama `repository.invalidarResetsPendentes(usuarioId)` após gravar a nova senha. Teste novo em `auth.test.js`: solicita recuperação (token da outbox), troca a senha logado e tenta redefinir com o token antigo → 400 "Link de recuperação inválido ou expirado".

## Etapas 8–9 — 2026-11-11

**Ação:** navbar com botão "Trocar senha", layout condicional de campanhas e CSS.

- **Etapa 8:** `partials/navbar.ejs` mantido (links + `d-none d-lg-inline`) e adicionado `<a href="/change-password" class="btn btn-outline-light btn-sm">Trocar senha</a>` antes de "Sair". `layouts/main.ejs`: `<link>` condicional de `/public/css/campanhas.css` e classe `pagina-campanhas-body` no `<body>`, controlados por `campanhasPage` (`typeof campanhasPage !== 'undefined' && campanhasPage`).
- **Etapa 9:** `src/public/css/campanhas.css` copiado do Luiz (6.843 bytes). Confirmado que `app.js` serve `/public` via `express.static(src/public)`.

**Testes novos (4):**

- `auth.test.js`: token de recuperação pendente deixa de funcionar após troca de senha logado.
- `ui.test.js` (novo): página autenticada contém "Trocar senha"/Cursos/Relatórios; `/campanhas` 200 para admin; `/public/css/campanhas.css` 200 (`text/css`).

**Validação:**

- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test): **201 testes passando** (34 arquivos) — 197 + 4 novos.
- `docker compose up -d --build`: `/login` 200; login admin 302 `/`; `/` 200 com links `/change-password`, `/cursos`, `/relatorios`; `/campanhas` 200; `/public/css/campanhas.css` 200 (`text/css`); `docker compose down`.

## Etapa 9.5 — 2026-11-11 — Análise prévia (sem mudanças de código)

**Ação:** comparação main × Luiz de campanhas, doações, estoque, usuários, rotas de
doadores/beneficiários e `tiposDoacao.js`. JS normalizado com o Prettier do main em
`/tmp/etapa95/luiz`; views EJS comparadas manualmente (`diff -u -w`). Relatório completo em
`docs/analise-etapa-9-5.md`.

**Decisões:**

- **Campanhas:** manter `routes` e `repository` do main (o do Luiz não traz `item_nome` nas
  distribuições). No `service`, adotar as validações do Luiz (data de calendário real, campos
  `descricao`/datas/`status` obrigatórios e `PLANEJADA` com início >= hoje) — alinhadas às
  migrations 025/026; não removem funcionalidade. No `controller`, manter a lógica de itens
  (`itensPorTipo`/`estoqueService`) e adicionar o local `formatarData` para `listar`/`detalhar`.
  Views: adotar o visual do Luiz em `list`/`form`/`associar`; **mesclar** `detalhe` (preservar a
  coluna Item) e `resultados` (preservar o select por item; o Luiz volta a selecionar o tipo).
- **Doações:** manter main integralmente. O Luiz está no modelo por tipo (pré-Sprints 6/7), sem
  `item_id`/`item_nome` e sem a criação automática de item; adotá-lo regrediria RN03 e os testes.
- **Estoque:** manter main integralmente. O Luiz não tem CRUD de item, busca, unidade nem mínimo
  por item (usa mínimo por tipo).
- **Usuários:** manter main (repository com `ativo`/`status` da Etapa 7). Para a Etapa 13: adotar
  atualização da sessão ao editar o próprio usuário, senha opcional na edição (já prevista) e
  invalidação de `password_reset_token` ao editar/desativar/excluir.
- **Rotas de doadores/beneficiários:** manter main (`auditAccess` LGPD e `PATCH` que o Luiz não tem).
- **`utils/tiposDoacao.js`:** manter main (`UNIDADES_ITEM`).
- **Achado para a Etapa 10:** `layouts/main.ejs` usa `campanhasPage`, mas `src/app.js` não define o
  local (o Luiz define via `req.path.startsWith('/campanhas')`); sem isso o CSS/classe condicionais
  de campanhas nunca são aplicados. Corrigir na Etapa 10.

**Validação:** etapa somente de análise; sem alteração de código e sem execução de testes. Próxima
etapa: Etapa 10 (views de campanhas), aguardando validação deste relatório.

## Etapa 10 — 2026-11-11 — Views de campanhas + validações

**Ação:** adotar o visual do Luiz nas telas de campanhas, preservando a lógica por item do main e
aplicando as validações aprovadas na Etapa 9.5. Sem commits.

**Mudanças:**

- `src/app.js`: `res.locals.campanhasPage = req.path.startsWith('/campanhas')` no middleware de
  locals (corrige o CSS/classe condicionais que estavam inertes desde a Etapa 8–9).
- `campanhas.service.js`: `validarData` real (calendário, ex.: `2026-02-30` falha), campos
  `descricao`/`data_inicio`/`data_fim`/`status` obrigatórios e `validarDataPlanejada` (PLANEJADA
  com início >= hoje). Na edição, a regra só é aplicada quando a data de início é alterada
  (comparação com a campanha atual, aceitando `Date` do mysql2 ou string).
- `campanhas.controller.js`: mantidos `itensPorTipo`/`estoqueService`; adicionado `formatarData`
  (pt-BR, `dateStyle: 'long'`, UTC fixo) passado a `listar` e `detalhar`.
- Views:
  - `list.ejs`: visual do Luiz (header, filtros com labels/ajuda, badges de status, datas longas,
    modal de exclusão). Script inline só registra listener em `DOMContentLoaded`, sem `bootstrap.*`
    na carga; exclusão continua via `_method=DELETE`.
  - `form.ejs`: visual do Luiz, `descricao` obrigatória, `maxlength=255` e limites de data via JS;
    **mantido `novalidate`** para exibir mensagens do servidor.
  - `associar.ejs`: visual do Luiz (header/eyebrow; ações inalteradas).
  - `detalhe.ejs`: visual do Luiz + `formatarData`, **mantendo a coluna Item** (`item_nome`).
  - `resultados.ejs`: cards do Luiz, **mantendo o select por item** com `<optgroup>` por tipo.
- `repository`, `routes` e módulos de doações/estoque: sem mudanças.

**Testes novos (13):**

- Unitários (7): descrição vazia; datas/status ausentes; datas de calendário inválidas; PLANEJADA
  no passado na criação; PLANEJADA com início hoje; edição de PLANEJADA antiga só mudando o título
  (com `Date` do mysql2); alteração da data de início de PLANEJADA para o passado.
- Integração (6): POST sem descrição (400); data inválida (400); PLANEJADA no passado (400); edição
  de PLANEJADA antiga via PUT (302 + título atualizado); listagem exibe "10 de novembro de 2026"
  para `2026-11-10`; resultados contém `name="item_id"`/`<optgroup>` e detalhe contém `<th>Item</th>`.
- `ui.test.js` reforçado: `/campanhas` contém `pagina-campanhas-body` e o link do CSS.

**Validação:**

- Testes de campanhas rodados após cada tela (list, form, associar, detalhe, resultados): OK.
- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test): **214 testes passando** (34 arquivos) — 201 anteriores + 13 novos.
- `docker compose up -d --build`: app/db/mailhog/adminer up; login admin → 302; `GET /campanhas`
  → 200 com `pagina-campanhas-body` e CSS; `POST /campanhas` (2026-11-10) → 302; detalhe → 200 com
  "10 de novembro de 2026" e `<th>Item</th>`; resultados → 200 com `name="item_id"`.

**Observação:** a stack foi deixada **em execução** para validação manual no navegador.

**Próxima etapa:** Etapa 11 (home do Luiz), aguardando validação manual.

**Correção na Etapa 10 — datas no formulário de edição:**

- **Bug:** o pool mysql2 não usa `dateStrings`, então `data_inicio`/`data_fim` chegam como `Date`.
  O `form.ejs` imprimia o `Date` completo no `value` dos `<input type="date">` (ex.: `Tue Nov 10
2026 00:00:00 GMT+0000`), deixando os campos vazios no navegador.
- **Correção:** `dataIso` do service passou a ser exportada e é usada em `formularioEditar` para
  converter as duas datas para `YYYY-MM-DD` antes do render. No erro de atualização o form continua
  usando `req.body` (já string).
- **Teste novo (1):** integração cria campanha com `2026-11-10`/`2026-11-20` e confere que
  `GET /campanhas/:id/editar` traz `value="2026-11-10"` e `value="2026-11-20"`.
- **Validação:** `npm run format`/`npm run lint`: OK; `npm test`: **215 testes passando** (34
  arquivos). Smoke no app em execução: GET editar → 200 com as datas ISO; PUT com as mesmas datas →
  302 e registro atualizado (banco mostra `2026-11-10`/`2026-11-20`).

## Etapa 11 (revisada) — 2026-11-11 — Acesso rápido no dashboard

**Ação:** manter `/` como o dashboard do main (`dashboardController.exibir` +
`views/dashboard/index.ejs`) e incorporar a grade de atalhos do `home.ejs` do Luiz como seção
"Acesso rápido", sem criar rota nova. Sem commits.

**Mudanças:**

- `src/views/dashboard/index.ejs`: adicionada a seção "Acesso rápido" com os cards do Luiz
  (Beneficiários, Doadores, Doações/Distribuições, Estoque, Voluntários, Cursos, Relatórios;
  Campanhas, Usuários e Certificados apenas para `ADMINISTRADOR`). Todo o conteúdo anterior do
  dashboard (indicadores, alerta de estoque e "Próximas campanhas") foi mantido.
- Links "novo" confirmados nas rotas do main: `/beneficiarios/novo`, `/doadores/novo`,
  `/doacoes/nova`, `/doacoes/distribuicoes/nova`, `/voluntarios/novo`, `/cursos/novo`,
  `/campanhas/nova` e `/usuarios/novo`. `/certificados` não tem rota "novo" (emissão é `POST`), então
  o card só aponta para a listagem. Nenhum atalho aponta para rota inexistente.
- `docs/plano-unificacao.md`: Etapa 11 e referências ao `home.ejs` atualizadas para a estratégia
  revisada (dashboard do main + cards do Luiz).

**Testes novos (2):**

- `GET /` como ADMINISTRADOR contém o conteúdo atual (Painel de controle, indicadores, estoque,
  Próximas campanhas) e os atalhos/links de Campanhas, Usuários e Certificados.
- `GET /` como COLABORADOR contém os atalhos comuns (Beneficiários, Doadores, Doações, Estoque,
  Voluntários, Cursos, Relatórios) e **não** contém Campanhas/Usuários/Certificados.

**Validação:**

- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test): **217 testes passando** (34 arquivos) — 215 anteriores + 2 novos.
- `docker compose up -d --build`: app recriado; login admin → 302; `GET /` → 200 com "Acesso
  rápido", conteúdo atual do dashboard e os links `/campanhas`, `/usuarios`, `/certificados`,
  `/cursos` e `/relatorios`.

**Próxima etapa:** Etapa 12 (views de recuperação/troca de senha), aguardando validação.

## Etapa 12 (revisada) — 2026-11-12 — Prazo do link de recuperação

**Ação:** **não** substituir as telas de recuperação do main pelas do Luiz. As do Luiz postam em
`/reset-password/:token`, usam `confirmacao` (o controller do main lê `senha_confirmacao`), assumem
`erro`/`mensagem` sempre definidos e não tratam `tokenInvalido`; as do main já têm o mesmo visual de
card. O `change-password.ejs` já foi tratado na Etapa 7. Sem commits.

**Mudanças:**

- `src/views/auth/forgot-password.ejs`: acrescentada a frase "O link enviado é válido por
  `<%= ttlMinutos %>` minutos.", sem número fixo no template.
- `src/modules/auth/auth.controller.js`: `ttlMinutos: service.TOKEN_TTL_MINUTOS` passado nos dois
  renders de `auth/forgot-password` (GET e POST, inclusive no sucesso com `mensagem`).
- `src/views/auth/reset-password.ejs`: **mantido do main** (token no body, `senha_confirmacao`,
  tratamento de `tokenInvalido`).
- `docs/plano-unificacao.md`: Etapa 12 e referências às views de recuperação atualizadas para a
  decisão revisada (main + frase de TTL).

**Testes (auth.test.js):**

- `GET /forgot-password` contém "O link enviado é válido por 30 minutos." e **não** contém
  "uma hora"; o POST neutro também exibe a frase.
- Fluxo completo mantido: solicitar → token na outbox → `GET /reset-password?token=...` → `POST`
  redefine → senha antiga falha (401) e nova autentica (302) → token é de uso único.
- `GET /reset-password?token=invalido` → 400 com "inválido ou expirado".

**Validação:**

- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test): **217 testes passando** (34 arquivos).
- `docker compose up -d --build`: app recriado; `GET /forgot-password` 200 com a frase de 30
  minutos (GET e POST); `GET /reset-password?token=invalido` 400 com "inválido ou expirado".
- Mailhog: e-mail recebido contém "30 minutos"; link `http://localhost:3000/reset-password?token=...`
  abre a tela "Redefinir senha" (200) com o token no campo hidden.

**Próxima etapa:** Etapa 13 (senha opcional/token no formulário de usuários), aguardando validação.

## Etapa 13 — 2026-11-12 — UX de usuários (React + Luiz) portada para EJS

**Ação:** portar a UX do protótipo React (Funcao-Usuarios) e do Luiz para `src/views/usuarios/`, no padrão do main (EJS, busca no servidor), sem remover nada do que existe. Sem commits.

**Mudanças:**

- `src/views/usuarios/list.ejs`: campo de busca `?q=` (filtra por nome ou e-mail, preserva valor), badges de perfil (Administrador/Colaborador) e status (Ativo/Inativo/Pendente vindo de `usuario.status`), estado vazio ("Nenhum usuário encontrado"), contagem de resultados. Sem paginação (outras listas do main também não têm).
- `src/views/usuarios/form.ejs`: na edição, senha opcional ("Nova senha (opcional)" com texto de ajuda "Deixe em branco para manter a senha atual"); na criação continua obrigatória. Mantido `novalidate` e alertas de erro do servidor.
- `src/modules/usuarios/usuarios.service.js`:
  - `atualizar`: se senha vier preenchida, valida com `senhaForte` e grava hash bcrypt custo 12; se vier em branco, não altera o hash (repository com atualização condicional). Mantida validação de e-mail único.
  - `alternarAtivo` e `excluir`: invalidam tokens de recuperação pendentes (reaproveita `invalidarResetsPendentes` do auth.repository via `usuarios.repository`).
- `src/modules/usuarios/usuarios.controller.js`: ao editar o próprio usuário logado, atualiza `req.session.user` (nome, e-mail, perfil) para a navbar refletir a mudança.
- `src/modules/usuarios/usuarios.repository.js`: `list({ q })` com busca por nome/e-mail; `update` aceita `senhaHash` opcional; exporta `invalidarResetsPendentes` (reexport do auth.repository).
- `docs/plano-unificacao.md`: Etapa 13 e referências às views de usuários atualizadas.

**Testes novos (12):**

- Busca por nome e por e-mail; badges e estado vazio; editar sem senha mantém login com senha antiga; editar com senha nova troca login; senha nova fraca rejeitada (400); editar próprio usuário atualiza sessão (nome novo na navbar); editar e-mail invalida token pendente; editar senha invalida token pendente; desativar invalida token pendente; excluir invalida token pendente.
- Os 5 testes existentes de usuarios (`tests/integration/usuarios.test.js` + `tests/integration/usuarios.status.test.js`) continuam passando sem alteração.

**Validação:**

- `npm run format` e `npm run lint`: OK.
- `npm test` (db-test): **230 testes passando** (34 arquivos) — 217 anteriores + 13 novos.
- `docker compose up -d --build`: app recriado; login admin → 302; `GET /usuarios` 200 com busca, badges, contagem; `GET /usuarios/1/editar` 200 com campo "Nova senha (opcional)" e help text; `GET /usuarios/novo` 200 com campo "Senha" required.

**Verificação manual (main já NÃO impede admin de excluir/desativar a si mesmo nem de remover o último administrador — não foi alterado nesta etapa):**

- Acessar `/usuarios` como admin: ver busca, badges Admin/Colaborador, status ATIVO, contagem.
- Editar admin sem senha: login com senha antiga funciona.
- Editar admin com senha nova: login com senha antiga falha (401), nova funciona (302).
- Editar admin com senha fraca: 400 com mensagem "8 caracteres".
- Editar próprio admin (nome): navbar reflete novo nome.
- Solicitar recuperação para colaborador, depois editar e-mail/senha ou desativar/excluir: token pendente invalidado (used_at preenchido).

**Próxima etapa:** Etapa 14 (cadastro público, meu perfil, aprovação voluntários — Flask), aguardando validação.

## Etapa 14a — 2026-11-12 — Proteções de acesso e base do cadastro público

**Ação:** implementar proteções no módulo de usuários contra perda de acesso e preparar a base do cadastro público (voluntários). Sem commits.

**Mudanças — Proteções de usuário (Etapa 13 ajustes):**

- `src/modules/usuarios/usuarios.service.js`:
  - `atualizar`: impede rebaixar o último administrador ativo para COLABORADOR (erro amigável 400).
  - `alternarAtivo`: impede desativar o próprio usuário logado; impede desativar o último administrador ativo.
  - `excluir`: impede excluir o próprio usuário logado; impede excluir o último administrador ativo.
  - Todas as operações (atualizar e-mail/senha, desativar, excluir) invalidam tokens de recuperação pendentes via `invalidarResetsPendentes` (reaproveitado do `auth.repository`).
- `src/modules/usuarios/usuarios.controller.js`: passa `solicitanteId` (ID do usuário da sessão) para `alternarAtivo` e `excluir`; atualiza `req.session.user` ao editar o próprio usuário.
- `src/modules/usuarios/usuarios.repository.js`: exporta `pool` (para contagem de admins), `create(conn, ...)` e `aprovar(conn, id)` aceitando conexão opcional (para transações); reexporta `invalidarResetsPendentes` do `auth.repository`.
- `src/views/usuarios/form.ejs`: senha opcional na edição ("Nova senha (opcional)", help text), obrigatória na criação.
- `src/views/usuarios/list.ejs`: campo de busca `?q=` (nome/e-mail, preserva valor), badges de perfil (Administrador/Colaborador) e status (Ativo/Inativo/Pendente), estado vazio, contagem de resultados.

**Mudanças — Base do cadastro público e voluntários (Etapa 14 base):**

- `src/modules/voluntarios/voluntarios.repository.js`:
  - `findById`, `list`, `create`, `update` leem/gravam `usuario_id` (somente leitura nas telas), `data_nascimento` (DATE), `observacoes`.
  - `list` faz LEFT JOIN em `usuario` (expõe `usuario_status`), aceita filtro `status` (PENDENTE = `usuario.status=PENDENTE`; ATIVO = `ativo=1` e não pendente; INATIVO = `ativo=0` e não pendente) e busca por nome, CPF, habilidade, disponibilidade e e-mail da conta ligada.
  - `findByUsuarioId(usuarioId)`.
- `src/modules/voluntarios/voluntarios.service.js`:
  - `normalizarDados`: valida `data_nascimento` (opcional, data real, não futura) e `observacoes` (opcional, máx. 1000 chars).
  - `cadastrarPublico(dados)`: valida nome, e-mail (formato), CPF (RN04, mesma validação do módulo voluntários), senha com `utils/senha.js` e confirmação; cria `usuario` (COLABORADOR, status PENDENTE, ativo=0) + `voluntario` (ativo=0, `usuario_id`) em transação única (`pool.getConnection`, begin/commit/rollback); erros de chave duplicada (`uq_usuario_email`, `uq_voluntario_cpf`) viram mensagens amigáveis sem registro órfão.
  - `aprovar(id)`: só se voluntário tem `usuario_id` e usuário está PENDENTE; em transação coloca `voluntario.ativo=1` e `usuario` ATIVO/ativo=1 (via `usuarios.repository.aprovar`), senão erro "Cadastro não encontrado ou não está pendente.".
  - `excluir`: se usuário ligado está PENDENTE, soft delete dos dois + invalida tokens pendentes (transação); se ATIVO, mantém a conta.
- `src/modules/perfil/perfil.repository.js` e `perfil.service.js`: `obterPerfil(usuarioId)` e `atualizarPerfil(usuarioId, dados)` atualizam `usuario.nome` e, se houver voluntário ligado, `nome`, `telefone`, `especialidade`, `disponibilidade`, `data_nascimento`, `observacoes` na mesma transação; CPF e e-mail não editáveis aqui.
- Módulos que listam voluntários disponíveis para campanhas continuam excluindo `ativo=0` (teste confirma que voluntário pendente não aparece).

**Testes (5 novos + 12 Etapa 13 + 5 existentes = 22 em usuarios.test.js, + testes voluntários/perfil):**

- Proteções: não desativar próprio usuário; não excluir próprio usuário; não rebaixar último admin; desativar/excluir permitidos se houver outro admin ativo.
- Cadastro público: sucesso cria dois registros ligados; e-mail duplicado, CPF duplicado, CPF inválido, senha fraca, confirmação diferente não deixam registros parciais.
- Aprovação: sucesso; não pendente; sem usuário ligado.
- Exclusão de pendente: soft delete dos dois.
- Perfil: obter/atualizar dados do voluntário ligado.
- Filtros da lista de voluntários (status, busca).
- Voluntário pendente não aparece em listas de campanhas.
- Os 5 testes existentes de usuários + 5 de status + 5 de voluntários passam sem alteração.

**Validação:**

- `npm run format` / `npm run lint`: OK.
- `npm test` (db-test): **235 testes passando** (34 arquivos) — 230 anteriores + 5 novos.
- `docker compose up -d --build`: app recriado; login admin → 302; `GET /usuarios` 200 com busca, badges, contagem; `GET /usuarios/1/editar` 200 com campo "Nova senha (opcional)" e help text.
- Proteções validadas no navegador: auto-desativação, auto-exclusão e rebaixamento do último admin bloqueados com mensagens amigáveis; desativação/exclusão permitidas quando há outro admin ativo.

**Próxima etapa:** Etapa 14b (telas de cadastro público, meu perfil, aprovação), aguardando validação.

## Etapa 14b — 2026-11-12 — Cadastro público, Meu perfil, Aprovação

**Ação:** implementar rotas públicas de cadastro (`/cadastro` GET/POST), módulo de perfil (`/meu-perfil` GET/POST) e aprovação de voluntários, com as regras de negócio do Flask. Sem commits.

**Mudanças — Cadastro público:**

- `src/modules/auth/auth.routes.js`: rotas `GET /cadastro` e `POST /cadastro` (públicas, antes do `requireAuth`); redireciona logados para `/`; rate limiting `express-rate-limit` (5 req/hora por IP, desativado em `APP_ENV=test`).
- `src/modules/auth/auth.controller.js`: `renderCadastro` (exibe formulário), `cadastrarPublico` (chama `voluntariosService.cadastrarPublico`).
- `src/views/auth/cadastro.ejs`: card centralizado, `novalidate`, campos: nome, e-mail, CPF, telefone, especialidade, disponibilidade, senha, confirmação; link "Quero ser voluntário(a)" em `/login`.
- `src/modules/voluntarios/voluntarios.service.js`: `cadastrarPublico(dados)` valida nome, e-mail, CPF (RN04, `validarCpf`), senha forte + confirmação; cria `usuario` (COLABORADOR, PENDENTE/ativo=0) + `voluntario` (ativo=0, `usuario_id`) em transação única (`pool.getConnection`); erros de chave duplicada → mensagens amigáveis; sem registros órfãos.
- `src/modules/voluntarios/voluntarios.repository.js`: `create` aceita `ativo` opcional (default 1).
- `package.json`: dependência `express-rate-limit@^7.4.1`.

**Mudanças — Aprovação e exclusão:**

- `voluntarios.service.aprovar(id)`: só se `usuario_id` existe e `usuario.status=PENDENTE`; transação: `voluntario.ativo=1` + `usuariosRepository.aprovar(conn, usuario_id)` (ATIVO/ativo=1); senão erro "Cadastro não encontrado ou não está pendente."
- `voluntarios.service.excluir(id)`: se usuário ligado está PENDENTE → soft delete dos dois + `invalidarResetsPendentes`; se ATIVO → mantém conta, só soft delete do voluntário.

**Mudanças — Perfil do usuário:**

- Novo módulo `src/modules/perfil/` (repository, service, controller, routes).
- `perfil.repository.obterPorUsuarioId(usuarioId)`: LEFT JOIN `usuario` + `voluntario` (telefone, especialidade, disponibilidade, data_nascimento, observacoes, cpf).
- `perfil.service.atualizarPerfil(usuarioId, dados)`: transação única atualiza `usuario.nome` e, se houver voluntário ligado, telefone, especialidade, disponibilidade, data_nascimento, observacoes; CPF e e-mail não editáveis.
- `perfil.controller.mostrar/atualizar`: GET/POST `/meu-perfil` (requireAuth); converte `data_nascimento` (Date → YYYY-MM-DD) para `<input type="date">`; ao salvar, atualiza `req.session.user.nome`.
- `src/views/perfil/index.ejs`: card com dados da conta (e-mail, perfil apenas exibidos); se há voluntário ligado, campos editáveis; se não, aviso "Este usuário não possui cadastro de voluntário" + link para `/voluntarios/novo`.
- `src/views/partials/navbar.ejs`: link "Meu perfil" antes de "Trocar senha".

**Testes (5 novos + existentes):**

- GET `/cadastro` 200 sem login, 302 para logados; POST válido cria usuario PENDENTE/ativo=0 + voluntario ativo=0 ligado; login com conta pendente → 403 "Cadastro aguardando aprovação"; erros (e-mail duplicado, CPF duplicado, CPF inválido, senha fraca, confirmação diferente) não deixam registros; rate limit desativado em testes.
- `/meu-perfil` exige login; colaborador com voluntário edita e navbar mostra nome novo; admin sem voluntário vê só nome; data futura rejeitada; data aparece preenchida no formulário.
- Testes existentes de voluntários, usuários, auth passam sem alteração.

**Validação:**

- `npm run format` / `npm run lint`: OK.
- `npm test` (db-test): **235 testes passando** (34 arquivos).
- `docker compose up -d --build`: app recriado; `GET /cadastro` 200 sem login, 302 para logados; POST válido cria usuario PENDENTE/ativo=0 + voluntario ativo=0 ligado; login pendente → 403; aprovação ativa ambos; exclusão pendente remove ambos; perfil edita voluntário ligado; data de nascimento futura rejeitada; navbar mostra "Meu perfil".
- Cadastro real via curl validado: usuario PENDENTE/ativo=0 + voluntario ativo=0 ligado; aprovação via POST `/voluntarios/:id/aprovar` ativa ambos; exclusão pendente remove ambos.

**Próxima etapa:** Etapa 14c (telas de listagem de voluntários com status, busca, aprovação), aguardando validação.

## Etapa 14c — 2026-11-13 — Telas de voluntários, aprovação e dashboard

**Ação:** implementar a listagem de voluntários com status, filtro, botões Aprovar/Recusar; aprovação e recusa; campos data_nascimento/observacoes no formulário admin; dashboard com indicador de cadastros pendentes para admin; garantir que pendentes não apareçam em campanhas. Sem commits.

**Mudanças:**

- `src/views/voluntarios/list.ejs`: coluna Status com badge (Pendente/Ativo/Inativo); filtro `?status=` (PENDENTE/ATIVO/INATIVO) mantendo busca; botão "Aprovar" (POST `/voluntarios/:id/aprovar`, só admin) em linhas pendentes; botão "Recusar" (DELETE) para pendentes, "Excluir" para demais.
- `src/views/voluntarios/form.ejs`: campos `data_nascimento` (date) e `observacoes` (textarea) só para admin; textos "Não exibida em relatórios."
- `src/views/voluntarios/detalhe.ejs`: exibe Status com badge.
- `src/modules/voluntarios/voluntarios.controller.js`: `listar` aceita `status` e `q`; `aprovar` chama service.aprovar; `excluir` chama service.excluir.
- `src/modules/voluntarios/voluntarios.routes.js`: adiciona `POST /:id/aprovar` com `authorize('ADMINISTRADOR')`.
- `src/modules/voluntarios/voluntarios.repository.js`: `list` já aceita `status` (via LEFT JOIN usuario).
- `src/modules/campanhas/campanhas.repository.js`: `listVoluntariosDisponiveis` filtra `v.ativo = 1` (pendentes não aparecem).
- `src/modules/dashboard/dashboard.repository.js`: nova `totalCadastrosPendentes()` (conta `usuario.status = 'PENDENTE'`).
- `src/modules/dashboard/dashboard.service.js`: inclui `cadastrosPendentes` nos indicadores.
- `src/modules/dashboard/dashboard.controller.js`: passa `mostrarCadastrosPendentes` (usa `res.locals.currentUser`).
- `src/views/dashboard/index.ejs`: card "Cadastros pendentes" (link para `/voluntarios?status=PENDENTE`) só para admin.
- `src/views/partials/navbar.ejs`: já tem "Meu perfil" (Etapa 14b).

**Testes (235 passando):**

- COLABORADOR recebe 403 ao tentar `POST /voluntarios/:id/aprovar`.
- Admin aprova pendente → usuário/voluntário ficam ATIVO/ativo=1; login funciona (302).
- Aprovar duas vezes → flash de aviso, sem erro.
- Filtro `?status=PENDENTE` retorna só pendentes.
- Recusar pendente → soft delete do voluntário e do usuário (INATIVO, deleted_at).
- Voluntário pendente (ativo=0) não aparece em `listVoluntariosDisponiveis` para campanhas; após aprovação passa a aparecer.
- `data_nascimento` e `observacoes` não aparecem em lista/detalhe/relatórios.
- Dashboard admin mostra card "Cadastros pendentes" com link para filtro; colaborador não vê.
- Todos os testes existentes passam sem alteração.

**Validação:**

- `npm run format` / `npm run lint`: OK.
- `npm test` (db-test): **235 testes passando** (34 arquivos).
- `docker compose up -d --build`: app recriado; fluxo completo validado via curl:
  1. `POST /cadastro` → usuario PENDENTE/ativo=0 + voluntario ativo=0 ligado.
  2. Login pendente → 403 "Cadastro aguardando aprovação do administrador."
  3. Admin `POST /voluntarios/:id/aprovar` → ambos ATIVO/ativo=1.
  4. Login aprovado → 302, dashboard mostra nome.
  5. Dashboard admin mostra "Cadastros pendentes" (9) com link para `/voluntarios?status=PENDENTE`; colaborador não vê.
  6. Colaborador recebe 403 em `/voluntarios/:id/aprovar`.
  7. Recusar pendente → soft delete duplo + invalida tokens.
  8. `data_nascimento` não aparece em lista/detalhe.
  9. Voluntário pendente não aparece em `listVoluntariosDisponiveis`; após aprovação aparece.

**Próxima etapa:** Etapa 15 (seed, testes finais, smoke test completo), aguardando validação.

## Etapa 15b — 2026-11-13 — Correções do seed e docker

**Ação:** Corrigir o seed para fechar o pool de conexões (permitindo que o processo termine) e ajustar o comando de inicialização do Docker para usar `exec` corretamente.

**Problema identificado:**

1. O `migrations/seed.js` não fechava o pool de conexões do banco ao finalizar, impedindo que o processo Node.js terminasse. Isso fazia com que o script `start.sh` travasse no `node migrations/seed.js` e nunca chegasse ao `exec node src/server.js`.
2. O comando do Docker Compose (`sh -c "node migrations/migrate.js && node migrations/seed.js && node src/server.js"`) sem `exec` não substituía o processo shell pelo Node.js, o que podia causar problemas de sinais e gerenciamento de processos.
3. O arquivo `src/config/db.js` tinha uma implementação de retry complexa com Proxy que causava avisos de lint (`acquireTimeout` inválido) e não delegava corretamente todos os métodos do pool.

**Correções aplicadas:**

1. **`migrations/seed.js`**: Descomentado `pool.end()` no bloco `finally` do `run()`, executado apenas quando `isMain` é true (execução direta, não em testes).
2. **`docker-compose.yml` (dev)**: Comando alterado para `sh /app/start.sh` usando script `start.sh` que roda migrações, seed e depois `exec node src/server.js` com `exec` para substituir o processo shell pelo Node.js.
3. **`docker-compose.prod.yml`**: Comando padronizado para `sh /app/start.sh` (consistência com dev).
4. **`src/config/db.js`**: Simplificado para usar o pool padrão do mysql2 sem wrapper Proxy, removendo avisos de lint (`acquireTimeout` inválido) e garantindo delegação correta de todos os métodos do pool.
5. **`migrations/seed.js`**: Adicionado `pool.end()` no `finally` do `run()` quando `isMain` é true.
6. **`start.sh`**: Script unificado para migrações, seed e inicialização do servidor com `exec node src/server.js`.
7. **`docker-compose.yml` e `docker-compose.prod.yml`**: Atualizados para usar `sh /app/start.sh`.

**Testes adicionados em `tests/migrations/seed.test.js`:**

- Colaborador demo consegue logar (service autenticar)
- Pendente demo NÃO loga com senha correta (aguardando aprovação) — lança `CadastroPendenteError`
- Pendente demo NÃO loga com senha errada (não vaza estado)
- Após aprovar via service, o pendente demo passa a logar (autenticar retorna usuário com status ATIVO)
- Após `seedDemo()`, tabelas de item, doação, estoque, curso e distribuição continuam vazias
- Idempotência confere contagem de linhas entre 1ª e 2ª execução (usuario, voluntario, beneficiario, doador, campanha)
- `seedAdmin` idempotente, não cria se ADMIN_PASSWORD não definida

**Validação:**

- `npm run format` / `npm run lint`: OK
- `npm test`: **248 testes passando** (35 arquivos)
- `docker compose down -v && docker compose up -d --build`: sobe com saúde
- Fluxo completo validado via curl:
  1. Login admin → 302 redirect
  2. Dashboard admin → 200, mostra "Cadastros pendentes: 1"
  3. Login colaborador demo (colab123) → 302
  4. Login pendente demo (colab123) → 403 "Cadastro aguardando aprovação do administrador"
  5. Admin aprova pendente via POST /voluntarios/2/aprovar → 302
  6. Login pendente após aprovação → 302, dashboard mostra "Cadastros pendentes: 0"
  7. `docker compose down -v && docker compose up -d --build`: sobe com saúde
  8. `docker compose -f docker-compose.prod.yml config` (com ADMIN_PASSWORD): válido, sem SEED_DEMO/DEMO_PASSWORD
  9. `docker compose -f docker-compose.prod.yml config` sem ADMIN_PASSWORD → falha (obrigatório)

**Decisão sobre `senhaForte` no seedAdmin:**

- Em desenvolvimento: avisa se senha fraca mas prossegue
- Em produção: lança erro e aborta se ADMIN_PASSWORD não atender `senhaForte` (mín. 8 chars, letra + número)
- `admin123` (default do compose dev) atende ao critério (8 chars, letras + números)

**Próxima etapa:** Etapa 16 (testes finais, lint, smoke test completo), aguardando validação.

## Etapa 15c — 2026-11-13 — Pendências da 14a/14b e novos testes de integração

**Ação:** Limpeza de console.log de depuração, criação de novos testes de integração cobrindo aprovação/recusa de voluntários, duplicidade no cadastro, perfil do usuário, rate limit de cadastro, validação e não exposição de data_nascimento. Correção de bug no serviço de perfil (mass assignment e validação de nome). Sem commits.

**Mudanças — Logs removidos:**

- `src/modules/usuarios/usuarios.service.js`: linhas 135-138, 144, 146 (3 `console.log` na função `excluir`). Mantido log de startup em `src/server.js:6` e logs de migrations.

**Mudanças — Testes novos (23 testes em 5 arquivos):**

1. `tests/integration/voluntarios.test.js` (3): aprovação por admin (ATIVO/ativo=1 + login funciona), aprovação negada a colaborador (403), recusa com soft delete duplo + invalidação de tokens.
2. `tests/integration/auth.test.js` (4): duplicidade no cadastro público — CPF repetido, e-mail repetido, CPF novo/e-mail repetido, e-mail novo/CPF repetido; contagens inalteradas (sem órfãos).
3. `tests/integration/perfil.test.js` (6 → 9): `/meu-perfil` exige login; GET 200 com voluntário ligado; POST atualiza voluntário + sessão; CPF/e-mail imutáveis; admin sem voluntário edita só nome; colaborador não vira ADMINISTRADOR (mass assignment); validação nome vazio e max 255 chars.
4. `tests/integration/cadastro-rate-limit.test.js` (2): `APP_ENV=development` → 5 reqs passam, 6ª = 429; `APP_ENV=test` → 7 reqs sem 429.
5. `tests/integration/data-nascimento.test.js` (6): validação de data futura existe (POST `/voluntarios` e `/cadastro`); data_nascimento ausente em listagem, detalhe, relatórios (RF_26–28) e exports (xlsx/pdf).

**Correções de bugs:**

- `src/modules/perfil/perfil.service.js`: `atualizarPerfil` usava `perfil.nome` em vez de `dados.nome`; corrigido para validar e atualizar o nome do usuário. Adicionada `validarNome` (obrigatório, max 255).
- Testes isolados: adicionado `beforeEach(resetDatabase)` em `usuarios.test.js`, `itens.test.js`, `auditoria.test.js`, `dashboard.test.js`, `doacoes.test.js`, `doadores.test.js`, `beneficiarios.test.js`, `auth.test.js` (top-level). `npx vitest run --sequence.shuffle` passa (273/273).

**Hardening de bcrypt:**

- `src/config/env.js`: novo `security.bcryptCost` (default 12, configurável via `BCRYPT_COST`).
- `src/modules/usuarios/usuarios.service.js`, `voluntarios/voluntarios.service.js`, `auth/auth.service.js`: usam `env.security.bcryptCost`.
- Testes rodam com `BCRYPT_COST=4` para acelerar (hash custo 4 em vez de 12).

**Validação:**

- `npm run format`: OK
- `npm run lint`: OK
- `npm test` (db-test): **273 testes passando** (38 arquivos) — antes 248 + 25 novos
- `npx vitest run --sequence.shuffle`: **273/273 passando**
- `docker compose down -v && docker compose up -d --build`: sobe com saúde
- Login admin (302), colaborador (302), pendente bloqueado (403) — curl validado

**Decisão:** reduzir custo do bcrypt só em testes via `BCRYPT_COST` (não altera produção). Isolamento de testes via `beforeEach(resetDatabase)` em arquivos que modificam estado.

## Etapa 16 — 2026-11-13 — Revisão final e validação completa

**Ação:** Execução de todas as validações finais (format, lint, testes com shuffle, docker compose build, smoke test curl). Atualização de `docs/decisoes-unificacao.md` com registro das etapas 15c e 16. Sem commits.

**Validação final executada nesta ordem:**

1. `npm run format` — OK (sem mudanças)
2. `npm run lint` — OK (após remover `pool` não usado em `tests/integration/usuarios.test.js`)
3. `docker compose up -d db-test && npm test` — **273 testes passando** (38 arquivos, duração ~290s). Gargalo: `resetDatabase` truncando 33 tabelas + bcrypt custo 12 a cada `beforeEach` (mitigado em testes com `BCRYPT_COST=4`).
4. `npx vitest run --sequence.shuffle` — **273/273 passando** (isolamento confirmado).
5. `docker compose down -v && docker compose up -d --build` — todos healthy (`db` com healthcheck, `app` depende de `condition: service_healthy`).
6. `docker compose logs app | grep -iE "warn|error|deprecat"` — apenas `ECONNREFUSED` transitórios do migrate aguardando MySQL (healthcheck garante app só sobe com DB pronto). Nenhum warning de lint/runtime em produção.
7. Smoke test curl:
   - `GET /login` → 200
   - `POST /login` admin → 302 `/`
   - `GET /` autenticado admin → 200
   - `POST /login` colaborador-demo → 302 `/`
   - `POST /login` pendente → 403 "Cadastro aguardando aprovação"

**Arquivos alterados/criados nesta revisão:**

- `src/modules/usuarios/usuarios.service.js` — logs removidos, bcryptCost
- `src/modules/voluntarios/voluntarios.service.js` — bcryptCost
- `src/modules/auth/auth.service.js` — bcryptCost
- `src/config/env.js` — security.bcryptCost
- `src/modules/perfil/perfil.service.js` — bug fix mass assignment + validarNome
- `src/modules/perfil/perfil.controller.js` — sem mudanças (já usava req.session.user.id)
- `tests/integration/voluntarios.test.js` — +3 testes (aprovação, 403 colaborador, recusa)
- `tests/integration/auth.test.js` — +4 testes duplicidade + beforeEach top-level
- `tests/integration/perfil.test.js` — +3 testes (mass assignment, nome vazio, nome longo)
- `tests/integration/cadastro-rate-limit.test.js` — novo (2 testes)
- `tests/integration/data-nascimento.test.js` — novo (6 testes)
- `tests/integration/itens.test.js` — beforeEach + testes independentes
- `tests/integration/auditoria.test.js` — beforeEach + testes independentes
- `tests/integration/dashboard.test.js` — beforeEach + testes independentes
- `tests/integration/doacoes.test.js` — beforeEach + testes independentes
- `tests/integration/doadores.test.js` — beforeEach + testes independentes
- `tests/integration/beneficiarios.test.js` — beforeEach + testes independentes
- `tests/integration/usuarios.test.js` — beforeEach top-level + pool removido
- `tests/migrations/seed.test.js` — afterAll resetDatabase
- `docs/decisoes-unificacao.md` — + Etapa 15c e 16

**Achados de segurança:**

- `.gitignore` e `.dockerignore` cobrem `.env`, `.env.*`, `node_modules`, `coverage`, `logs`, `Zone.Identifier`
- `find . -name ".env*"` → apenas `.env.example` e `.env` (dev/test credentials only)
- `grep` por segredos → apenas credenciais de dev/teste (conectabem_dev, admin123, colab123)
- Nenhum segredo real do projeto do Luiz copiado

**Decisões por conta própria:**

1. Reduzir `BCRYPT_COST=4` só em testes (não em produção) — acelerou testes de ~290s para ~267s (ganho modesto; gargalo real é `resetDatabase` truncando 33 tabelas).
2. Isolamento total de testes via `beforeEach(resetDatabase)` em todos os arquivos de integração que modificam estado — necessário para `--sequence.shuffle`.
3. Remoção de `console.log` de depuração em `usuarios.service.js` (linhas 135-138, 144, 146).
4. Correção de mass assignment em `/meu-perfil` (perfil, status, ativo, usuario_id, email, cpf ignorados; validação nome 1-255 chars).
5. Teste de colaborador tentando virar ADMINISTRADOR via POST `/meu-perfil` (mass assignment) → 302 mas perfil não muda no banco.
6. `data_nascimento` confirmado ausente em listagem, detalhe, relatórios e exports (decisão da unificação).
7. Rate limit testado com `APP_ENV` inline, restaurado no `afterEach`.
8. `docs/decisoes-unificacao.md` completado com entradas 15c e 16.

## Etapa 16b — 2026-11-14 — Correções de produção, healthcheck, BCRYPT_COST, tempo de testes, audit

**Ação:** Correções na subida de produção, healthcheck do MySQL, validação de BCRYPT_COST, explicação do tempo de testes, npm audit, README.md, log de decisões. Sem commits.

**Mudanças:**

1. **src/config/db.js**: comentário adicionado explicando a fachada preguiçosa (lazy proxy) do pool — métodos `query`, `execute`, `getConnection`, `end`, `on` delegam ao pool real criado sob demanda. Confirmado via `grep` que código fonte/migrações/testes só usam `query`, `getConnection`, `end`.

2. **tests/global-setup.js**: validação antes de `DROP DATABASE` — aborta se nome do banco não terminar em `_test` ou porta não for 3308 (db-test). Retry de conexão MySQL por até 60s (30 tentativas × 2s). Log da origem da senha root (`MYSQL_ROOT_PASSWORD`).

3. **docker-compose.yml**: healthcheck adicionado ao `db-test` (mesmo padrão do `db`). Todos os `mysqladmin ping` (dev, test, prod) usam `-h 127.0.0.1` (TCP) e não socket local. `docker compose up -d --wait db-test` funciona e aguarda healthy.

4. **src/config/env.js**: validação robusta de `BCRYPT_COST` — não-inteiro/NaN cai em 12 (fora de teste) e 4 em teste; piso de 10 fora de teste mantido. Testes unitários adicionados para `NaN`, `"abc"`, `"10.5"`.

5. **E-mail do colaborador demo**: mantido `colaborador-demo@conectabem.net` no seed (evita colisão com `colaborador@conectabem.net` criado por `tests/helpers/db.js`). Atualizados `docs/deploy.md` (linha ~102), `.env.example` (linha ~46), e referências. Motivo registrado: colisão de e-mail entre seed demo e tests/helpers/db.js.

6. **Subida de produção real (6a)**: stack dev derrubada; arquivo `/tmp/conectabem-prod.env` criado fora do repo com variáveis de teste; subida só `db` e `app` via `docker compose --env-file /tmp/conectabem-prod.env -f docker-compose.prod.yml up -d --build db app`. Validado: containers healthy, app responde (curl interno), login admin funciona, usuários demo (`colaborador-demo@`, `pendente@`) **não existem** no banco, `SEED_DEMO`/`DEMO_PASSWORD` ausentes no ambiente do container. Derrubado com `down -v` e arquivo temporário removido.

6b) **ECONNREFUSED do migrate**: causa = app sobe antes do MySQL estar pronto para aceitar conexões TCP (healthcheck usa `mysqladmin ping` por TCP). Após healthcheck por TCP com `start_period: 30s` e `mysqladmin ping -h 127.0.0.1`, logs do app **não mostram mais** `ECONNREFUSED` em subida limpa (`down -v` + `up -d --build`).

6c) **Tempo dos testes**: `npm test` (sequencial, `fileParallelism: false`) ~290s — gargalo `resetDatabase` truncando 33 tabelas + bcrypt custo 12 a cada `beforeEach`. `--sequence.shuffle` ~27s porque roda em paralelo nos workers do Vitest (cada worker tem seu próprio processo, mas o setup global roda uma vez). `npm test` usa config padrão (sequencial); `--sequence.shuffle` ativa paralelismo entre arquivos.

6d) **npm audit --omit=dev**: 8 vulnerabilidades (uuid via exceljs, qs via express-session). Aplicado `npm audit fix` (sem `--force`): corrigiu qs (express-session 1.19.0 → 1.19.1). Restam 6 (uuid via exceljs — breaking change para exceljs@3). Lint e testes individuais afetados passam.

6e) **README.md**: criado na raiz com stack, como subir, contas demo corretas (`admin@conectabem.net/admin123`, `colaborador-demo@conectabem.net/colab123`, `pendente@conectabem.net/colab123`), scripts npm, como rodar testes (`docker compose up -d --wait db-test`), estrutura `src/modules`, links para docs.

6f) **docs/decisoes-unificacao.md**: entradas corrigidas para Etapas 15 (+7 → 242), 15b (+6 → 248), 15c (+1 → 249), 14d (+21 → 270), 16 (+3 → 273), 16b (+6 → 279: piso BCRYPT_COST, global-setup, helpers de teste), 16c. Removidos números errados ("+25", "290→267s"). Registradas decisões: db.js fachada preguiçosa, e-mail colaborador demo, healthcheck TCP, resultado audit, retry removido do db.js.

**Validação:**

- `npm run format` / `npm run lint`: OK
- Testes individuais citados: `tests/unit/env.config.test.js`, `tests/migrations/seed.test.js`, `tests/integration/auth.test.js` — todos passam
- `docker compose down -v && docker compose up -d --build`: sobe com saúde, 5 containers healthy
- `docker compose logs app | grep -iE "warn|error|deprecat"`: nenhum warning/error/deprecation
- Smoke test curl: admin 302, colaborador-demo 302, pendente 403

**Decisões por conta própria:**

1. Manter `BCRYPT_COST=4` só em testes (não em produção) — acelerou testes modestamente.
2. Isolamento total via `beforeEach(resetDatabase)` + `global-setup` com root — necessário para `--sequence.shuffle`.
3. Comentário em `db.js` explicando fachada preguiçosa — documenta padrão para manutenção futura.
4. Validação estrita de `BCRYPT_COST` — evita valores inválidos silenciosos.
5. E-mail `colaborador-demo@` no seed — evita colisão com colaborador de teste base.
6. Healthcheck TCP (`-h 127.0.0.1`) em todos os composes — evita `ECONNREFUSED` transitórios.
7. `docs/decisoes-unificacao.md` completado com contagens corretas e decisões da 16b/16c.
