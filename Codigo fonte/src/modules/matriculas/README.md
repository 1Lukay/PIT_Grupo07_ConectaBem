# Realizar Matrícula

|                 |                             |
| --------------- | --------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]        |
| **RA**          | [RA]                        |
| **Caso de uso** | UC09 — Gerenciar Matrículas |
| **Requisitos**  | RF_32 · RN02                |

## O que esta função faz

Matrícula de um beneficiário em uma turma, verificando vagas.

## Quem pode usar

| Operação           | Administrador | Colaborador |
| ------------------ | ------------- | ----------- |
| Realizar matrícula | Sim           | Sim         |

## Rotas

| Rota                                                 | Ação                     |
| ---------------------------------------------------- | ------------------------ |
| `GET /matriculas/nova?turma_id=… · POST /matriculas` | Formulário e confirmação |

## Regras principais

- Sem vaga, a matrícula não é feita (RN02), mesmo com duas tentativas ao mesmo tempo.
- Beneficiário inativo ou já matriculado na turma é recusado; turma encerrada não aceita matrícula.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra uma turma em Cursos → "Realizar matrícula" → escolha o beneficiário.

## Arquivos

- `matriculas.controller.js`
- `matriculas.repository.js`
- `matriculas.routes.js`
- `matriculas.service.js`
