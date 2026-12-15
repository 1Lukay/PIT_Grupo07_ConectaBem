# Registrar Doações e Distribuições

|                 |                            |
| --------------- | -------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]       |
| **RA**          | [RA]                       |
| **Caso de uso** | UC05 — Registrar Doações   |
| **Requisitos**  | RF_13, RF_15, RF_17 · RN03 |

## O que esta função faz

Entrada de doações (o item é criado automaticamente pelo nome digitado) e distribuição para beneficiários. O estoque é atualizado na mesma transação.

## Quem pode usar

| Operação                                      | Administrador | Colaborador |
| --------------------------------------------- | ------------- | ----------- |
| Registrar e consultar doações e distribuições | Sim           | Sim         |

## Rotas

| Rota                                                            | Ação                        |
| --------------------------------------------------------------- | --------------------------- |
| `GET /doacoes`                                                  | Doações recebidas (filtros) |
| `GET /doacoes/nova · POST /doacoes`                             | Registrar doação            |
| `GET /doacoes/distribuicoes`                                    | Distribuições               |
| `GET /doacoes/distribuicoes/nova · POST /doacoes/distribuicoes` | Registrar distribuição      |

## Regras principais

- Estoque atualizado automaticamente (RN03), com trava contra duas saídas simultâneas.
- Distribuição acima do saldo é recusada.
- Só beneficiários ativos recebem doação.
- Data vazia = hoje (horário de Brasília); data futura é recusada.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra Doações → Nova doação, digite um item (ex.: "Arroz 5kg") e a quantidade.
2. Depois registre uma distribuição para um beneficiário e confira o Estoque.

## Arquivos

- `doacoes.controller.js`
- `doacoes.repository.js`
- `doacoes.routes.js`
- `doacoes.service.js`
