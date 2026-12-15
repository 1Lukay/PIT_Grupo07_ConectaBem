# Emitir Certificados

|                 |                            |
| --------------- | -------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]       |
| **RA**          | [RA]                       |
| **Caso de uso** | UC13 — Emitir Certificados |
| **Requisitos**  | RF_35                      |

## O que esta função faz

Emissão do certificado de conclusão com código de validação único.

## Quem pode usar

| Operação           | Administrador | Colaborador |
| ------------------ | ------------- | ----------- |
| Emitir e consultar | Sim           | Não (403)   |

## Rotas

| Rota                                | Ação              |
| ----------------------------------- | ----------------- |
| `GET /certificados`                 | Turmas encerradas |
| `GET /certificados/turmas/:turmaId` | Alunos aptos      |
| `POST /certificados`                | Emitir            |

## Regras principais

- Só para turma encerrada e frequência mínima de 75%.
- Um certificado por matrícula; a matrícula passa a Concluída.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Encerre uma turma com frequência lançada → Certificados → Emitir.

## Arquivos

- `certificados.controller.js`
- `certificados.repository.js`
- `certificados.routes.js`
- `certificados.service.js`
