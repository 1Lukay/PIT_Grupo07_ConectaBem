# Emitir Relatórios

|                 |                             |
| --------------- | --------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]        |
| **RA**          | [RA]                        |
| **Caso de uso** | UC12 — Emitir Relatórios    |
| **Requisitos**  | RF_26, RF_27, RF_28, RF_29a |

## O que esta função faz

Relatórios de doações, atendimentos e campanhas, com filtros e exportação em PDF e Excel (.xlsx).

## Quem pode usar

| Operação                          | Administrador | Colaborador |
| --------------------------------- | ------------- | ----------- |
| Relatório de atendimentos         | Sim           | Sim         |
| Relatórios de doações e campanhas | Sim           | Não (403)   |

## Rotas

| Rota                           | Ação                                     |
| ------------------------------ | ---------------------------------------- |
| `GET /relatorios`              | Menu                                     |
| `GET /relatorios/atendimentos` | Atendimentos por período                 |
| `GET /relatorios/doacoes`      | Doações recebidas e distribuídas — admin |
| `GET /relatorios/campanhas`    | Resultados de campanhas — admin          |

## Regras principais

- Período com data inicial maior que a final é recusado.
- Os botões de exportação mantêm os filtros aplicados.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra Relatórios → escolha um período → Exportar PDF / Excel.

## Arquivos

- `relatorios.controller.js`
- `relatorios.repository.js`
- `relatorios.routes.js`
- `relatorios.service.js`
