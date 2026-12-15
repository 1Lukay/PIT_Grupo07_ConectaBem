# Revisão do ConectaBem.net — o que mudou nesta versão

Este pacote é o projeto **ConectaBem** completo, já com todas as melhorias
abaixo aplicadas. Basta substituir a pasta antiga por esta e rodar
`npm install` + `npm run migrate` (há **1 migration nova**, a `028`).

- **Base:** `ConectaBem.zip` de 20/11/2026 (versão unificada).
- **Testes:** a suíte original tinha 283 testes passando. Esta versão tem
  **350 testes (42 arquivos), todos passando** contra MySQL 8, além de lint
  (ESLint) e formatação (Prettier) ok.
- **Nada foi removido** das funções de ninguém: as mudanças nos módulos dos
  colegas são correções pontuais, cada uma com um comentário no código
  explicando o motivo.

---

## 1. Correções que valem para o sistema inteiro

| Problema encontrado                                                                                                                                                                                          | Risco | O que foi feito                                                                                                                     | Arquivos                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Nenhum controller tratava erro assíncrono. No Express 4, se o banco falhasse dentro de um `await`, a página **ficava carregando para sempre** e o Node podia **derrubar o servidor** (`unhandledRejection`). | Alto  | Um único ponto envolve todas as rotas e manda o erro para o `errorHandler` (página 500 amigável). Nenhum controller precisou mudar. | `src/utils/asyncHandler.js`, `src/app.js`        |
| "Hoje" calculado em **UTC** (`toISOString()`): depois das **21h** o sistema gravava doações, distribuições e matrículas com a **data do dia seguinte**.                                                      | Médio | Utilitário de datas no fuso `America/Sao_Paulo`.                                                                                    | `src/utils/datas.js`                             |
| Datas validadas só por regex: `2026-02-31` passava e o MySQL respondia **erro 500**.                                                                                                                         | Médio | `isDataValida()` confere se o dia existe.                                                                                           | `src/utils/datas.js` e services                  |
| Usuário **desativado/excluído pelo admin continuava logado** por até 8h (a sessão não era revalidada). Mudança de perfil também só valia no próximo login.                                                   | Alto  | `requireAuth` confere no banco, a cada requisição, se o usuário ainda está ativo e atualiza o perfil.                               | `src/middlewares/auth.js`                        |
| Login **sem limite de tentativas** (força bruta). O cadastro público tinha limite; o login não.                                                                                                              | Médio | 10 tentativas erradas a cada 15 min por IP+e-mail (desligado em teste).                                                             | `src/modules/auth/auth.routes.js`                |
| Nome do usuário inserido **sem escape** no HTML do e-mail de recuperação (o nome vem do cadastro público).                                                                                                   | Baixo | `escapeHtml()` no corpo HTML.                                                                                                       | `src/modules/auth/auth.service.js`               |
| `npm run seed` **não fazia nada no Windows** (checagem de "arquivo principal" quebrava com `C:\...`). Também imprimia linhas `[DEBUG]`.                                                                      | Médio | Mesmo padrão do `migrate.js` (`pathToFileURL`); logs de debug removidos.                                                            | `migrations/seed.js`                             |
| Auditoria gravava `NaN` como id quando a URL tinha um id inválido.                                                                                                                                           | Baixo | `parseId()`.                                                                                                                        | `src/middlewares/audit.js`, `src/utils/erros.js` |

- **Docker:** o `docker-compose.yml` montava a pasta do projeto sobre `/app` e escondia o
  `node_modules` da imagem; quem descompactava o zip e rodava `docker compose up` sem
  `npm install` antes via o app falhar. Foi adicionado o volume `/app/node_modules`.
- **READMEs:** o README principal agora tem a tabela da equipe, o passo a passo para rodar
  no navegador (com e sem Docker) e explica como o grupo compartilha código e dados. Cada
  módulo ganhou um `README.md` próprio em `src/modules/<modulo>/`.

Utilitários novos, disponíveis para todos os módulos e views:
`formatarDataBR`, `formatarDataHoraBR`, `formatarCpf`, `formatarTelefone`,
`formatarMoeda` e `hojeISO` (registrados em `app.locals`), além de
`ErroValidacao`/`NaoEncontrado` (erros com status HTTP).

---

## 2. Correções por módulo (funções dos colegas)

### Doações e distribuição (UC05)

- Distribuição para **beneficiário inativo** era aceita (a matrícula já
  bloqueava, a doação não). Agora é bloqueada e o select só mostra ativos.
- Data vazia agora usa o dia de hoje no fuso de Brasília, e data **futura** ou
  inexistente é rejeitada.

### Matrículas (UC09)

- Mesma correção de data (fuso e dia inexistente, sem data futura); o
  formulário também usava UTC no valor padrão.
- Duas matrículas simultâneas do mesmo aluno: a 2ª dava **erro 500** (UNIQUE do
  banco). Agora mostra a mensagem amigável.
- O select de beneficiários mostra apenas os ativos.

### Frequência (UC10)

- `2026-02-31` causava erro 500 e era possível lançar frequência de **aula
  futura**. Lançar falta antecipada podia **cancelar a matrícula pela RN01**
  indevidamente. As duas situações agora são bloqueadas.

### Campanhas (UC11)

- **Excluir campanha** fazia `DELETE` direto: atendimentos e distribuições
  perdiam o vínculo e sumiam do relatório de campanhas (RF_28). Agora só exclui
  se ainda **não houver resultados**; caso haja, orienta a marcar como
  Encerrada.
- Registrar atendimento: valida se a campanha existe, se o beneficiário está
  **ativo** (mesma regra do módulo Beneficiários) e rejeita data futura.
- Associar voluntário **inativo/pendente** era permitido; agora é bloqueado.

### Doadores (UC04)

- Cadastrar CPF/CNPJ de um doador **excluído** mostrava a mensagem crua do
  MySQL (`Duplicate entry...`). Agora a mensagem é clara.
- Era possível **editar um doador excluído** digitando a URL; editar/excluir um
  id inexistente dizia "sucesso". Os dois casos foram corrigidos (404).

- **Novo — histórico de doações por doador (RF_10):** a ERS pedia e o planejamento marcava
  como feito, mas não havia tela. Agora `GET /doadores/:id` mostra todas as doações do
  doador, total, última doação e resumo por tipo; a lista de doadores e a de doações têm
  link para ela. Liberado aos dois perfis e auditado.

### Relatórios (UC12)

- Período com dia inexistente gerava erro 500; agora mostra mensagem.
  O nome do arquivo exportado usa a data de Brasília.

### Cursos (UC08)

- Data da matrícula na tela da turma passa a usar o formatador comum.

---

## 3. Módulo Beneficiários (UC03) — refeito do zero

Responsável: **Felipe Ferreira dos Santos**. Atende RF_05 a RF_08 e RN04,
conforme a Wiki da função (versão 2 em `docs/wiki-gerenciar-beneficiarios.docx`
e `.pdf`).

**Banco** — migration `028_beneficiario_socioeconomico.sql`: e-mail,
composição familiar, renda familiar, observações internas, motivo e data da
inativação; `situacao_social` passa a TEXT. As tabelas `atendimento`,
`distribuicao` e `matricula` não mudaram.

**Telas**

- **Lista:** indicadores (cadastrados, ativos, inativos, atendimentos no mês),
  busca por nome ou CPF com ou sem pontuação, filtro de status, ordenação
  (nome, mais recentes, último atendimento), paginação, CPF/telefone com
  máscara, idade e total de atendimentos.
- **Cadastro/edição:** seções (dados pessoais, contato, socioeconômico),
  máscara de CPF e telefone, aviso imediato de CPF inválido, contador de
  caracteres e marcação de "dado sensível" (LGPD).
- **Detalhe (novo):** dados completos, **histórico de atendimentos** em linha
  do tempo (data/hora, descrição, observação, campanha e quem registrou),
  formulário para registrar atendimento, **doações recebidas** e **cursos**
  do beneficiário.
- **Inativar** (com motivo obrigatório), **reativar** e **excluir** (lógico).

**Regras**

- Nome (3–255) e CPF obrigatórios; CPF validado, único e salvo só com dígitos.
- CPF de beneficiário excluído: avisa para procurar um administrador (sem erro
  500).
- Nascimento real, não futuro, até 130 anos; telefone com DDD; e-mail válido;
  família de 1 a 30 pessoas; renda ≥ 0 (aceita `1.234,56`).
- Atendimento: descrição obrigatória (até 255), sem data futura (vazio =
  agora), autor = usuário logado, bloqueado para beneficiário inativo.
- Id inválido ou inexistente na URL → 404.

**Permissões (matriz §12.2)**

| Operação                                  | Admin | Colaborador |
| ----------------------------------------- | ----- | ----------- |
| Consultar, cadastrar, editar, ver detalhe | Sim   | Sim         |
| Registrar atendimento                     | Sim   | Sim         |
| Inativar / reativar                       | Sim   | Não (403)   |
| Excluir                                   | Sim   | Não (403)   |

**Rotas**

| Método e rota                                              | Ação                             |
| ---------------------------------------------------------- | -------------------------------- |
| `GET /beneficiarios`                                       | Lista (q, status, ordem, pagina) |
| `GET /beneficiarios/novo` · `POST /beneficiarios`          | Cadastro                         |
| `GET /beneficiarios/:id`                                   | Detalhe e histórico              |
| `GET /beneficiarios/:id/editar` · `PUT /beneficiarios/:id` | Edição                           |
| `POST /beneficiarios/:id/atendimentos`                     | Registrar atendimento            |
| `POST /beneficiarios/:id/status`                           | Inativar/reativar (admin)        |
| `DELETE /beneficiarios/:id`                                | Exclusão lógica (admin)          |

**Novo — Relatório de Beneficiários (RF_S07, função de saída).** A ERS tinha
funções de saída (RF_S) para doações, atendimentos, campanhas, estoque, painel e
certificados, mas nenhuma sobre o público atendido. Em `GET /beneficiarios/relatorio`
(também no menu Relatórios): indicadores, alerta de ativos sem atendimento há mais de
90 dias, distribuição por faixa de idade e de renda per capita, motivos de
inativação e lista detalhada, com filtros (status, período de cadastro, faixas).
Imprimir para os dois perfis; exportar PDF/planilha só o administrador. CPF sempre
mascarado e acesso auditado (LGPD). Código em `beneficiarios.relatorio.js` e
`views/beneficiarios/relatorio.ejs`; testes em
`tests/unit/beneficiarios.relatorio.test.js` e no teste de integração do módulo.

O contrato usado pelos outros módulos foi mantido (`findById`, `listar`) e
ganhou `listarAtivos()` e `obterAtivoParaAtendimento()`.

---

## 4. Testes

- `tests/integration/beneficiarios.test.js`: cenários de ponta a ponta do
  módulo (cadastro, duplicidade, CPF excluído, edição, buscas, status,
  atendimentos válidos/inválidos, 404, permissões e integração com doações).
- `tests/unit/beneficiarios.service.test.js`: regras sem banco.
- `tests/unit/datas.test.js` e `tests/unit/asyncHandler.test.js`: utilitários
  novos.
- Ajuste em 2 testes existentes: os mocks de beneficiário/voluntário passaram a
  incluir `ativo: 1` (o formato real do banco), por causa das novas regras.

## 5. Como rodar

```bash
npm install
docker compose up -d --build     # ou MySQL local
npm run migrate                  # aplica a 028
npm run seed                     # ADMIN_PASSWORD definido no .env
npm test                         # precisa do db-test (porta 3308)
```

## 6. Pendências que ficam para o grupo decidir

- Voluntários: a exclusão de cadastro pendente faz 3 passos fora de transação;
  vale colocar numa transação.
- Não há proteção CSRF nos formulários (o cookie `SameSite=Lax` reduz o risco,
  mas não elimina).
- Um CPF de beneficiário/doador excluído não pode ser recadastrado (o UNIQUE
  considera os excluídos). Reativar um registro excluído exigiria uma tela de
  administração.

## 7. ERS atualizada (v2)

Em `docs/ERS_ConectaBem_v2.docx` (e `.pdf`), cópia da "ERS ATUALIZADA" com:

- tecnologias adotadas (Node.js/Express/EJS, MySQL 8, Bootstrap 5, Docker) no
  lugar de "PHP ou Node.js";
- recuperação de senha por e-mail registrada como implementada (seções 1.6, 3.4 e 6);
- novos atributos de Beneficiário e a entidade Atendimento no modelo conceitual (10.1);
- **seção 13 (Notas de Consistência e Pontos em Aberto)**, que o sumário e o texto
  citavam mas não existia no documento, incluindo as decisões de implementação e as
  pendências. O RF_10 (histórico por doador), que faltava, foi implementado.
