# Gerenciar Cursos, Oficinas e Turmas

|                 |                                    |
| --------------- | ---------------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]               |
| **RA**          | [RA]                               |
| **Caso de uso** | UC08 — Gerenciar Cursos e Oficinas |
| **Requisitos**  | RF_30, RF_31, RF_36                |

## O que esta função faz

Cadastro de cursos/oficinas e das turmas de cada curso (período, horário, dias, capacidade, status).

## Quem pode usar

| Operação                    | Administrador | Colaborador |
| --------------------------- | ------------- | ----------- |
| Consultar cursos e turmas   | Sim           | Sim         |
| Cadastrar, editar e excluir | Sim           | Não (403)   |

## Rotas

| Rota                                                            | Ação                      |
| --------------------------------------------------------------- | ------------------------- |
| `GET /cursos · GET /cursos/:id`                                 | Lista e detalhe           |
| `GET /cursos/novo · POST /cursos`                               | Novo curso — admin        |
| `GET /cursos/:id/editar · PUT /cursos/:id · DELETE /cursos/:id` | Editar/excluir — admin    |
| `GET /cursos/:id/turmas/nova · POST /cursos/:id/turmas`         | Nova turma — admin        |
| `GET /cursos/turmas/:turmaId`                                   | Detalhe da turma e alunos |

## Regras principais

- Turma pertence a um curso e tem capacidade própria.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Entre como administrador → Cursos → Novo curso → Nova turma.

## Arquivos

- `cursos.controller.js`
- `cursos.repository.js`
- `cursos.routes.js`
- `cursos.service.js`
