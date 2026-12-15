# Registrar Frequência

|                 |                             |
| --------------- | --------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]        |
| **RA**          | [RA]                        |
| **Caso de uso** | UC10 — Registrar Frequência |
| **Requisitos**  | RF_33, RF_34 · RN01         |

## O que esta função faz

Lançamento de presença e falta por aula, com cancelamento automático após 3 faltas seguidas.

## Quem pode usar

| Operação          | Administrador | Colaborador |
| ----------------- | ------------- | ----------- |
| Lançar frequência | Sim           | Não (403)   |

## Rotas

| Rota                                   | Ação                      |
| -------------------------------------- | ------------------------- |
| `GET/POST /frequencia/turmas/:turmaId` | Tela e lançamento da aula |

## Regras principais

- 3 faltas consecutivas cancelam a matrícula (RN01).
- Não lança aula futura nem a mesma aula duas vezes; turma encerrada não recebe lançamento.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Como administrador, abra uma turma com alunos → Lançar frequência.

## Arquivos

- `frequencia.controller.js`
- `frequencia.repository.js`
- `frequencia.routes.js`
- `frequencia.service.js`
