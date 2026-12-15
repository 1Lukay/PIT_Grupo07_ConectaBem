# Painel de Controle (Dashboard)

|                 |                             |
| --------------- | --------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]        |
| **RA**          | [RA]                        |
| **Caso de uso** | UC14 — Visualizar Dashboard |
| **Requisitos**  | RF_29 · RF_S04              |

## O que esta função faz

Tela inicial após o login, com indicadores: beneficiários ativos, doações do mês, voluntários, próximas campanhas, cadastros pendentes e alertas de estoque mínimo.

## Quem pode usar

| Operação     | Administrador | Colaborador |
| ------------ | ------------- | ----------- |
| Ver o painel | Sim           | Sim         |

## Rotas

| Rota    | Ação   |
| ------- | ------ |
| `GET /` | Painel |

## Regras principais

- Sem dados, mostra indicadores zerados com orientação.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Faça login: o painel é a primeira tela.

## Arquivos

- `dashboard.controller.js`
- `dashboard.repository.js`
- `dashboard.service.js`
