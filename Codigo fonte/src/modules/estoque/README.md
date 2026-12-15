# Controlar Estoque

|                 |                              |
| --------------- | ---------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]         |
| **RA**          | [RA]                         |
| **Caso de uso** | UC06 — Controlar Estoque     |
| **Requisitos**  | RF_14, RF_16, RF_17 · RF_S04 |

## O que esta função faz

Saldo por item, com busca, filtro por tipo e alerta de itens abaixo do estoque mínimo.

## Quem pode usar

| Operação                                   | Administrador | Colaborador |
| ------------------------------------------ | ------------- | ----------- |
| Consultar e definir estoque mínimo         | Sim           | Sim         |
| Cadastrar, editar e ativar/desativar itens | Sim           | Não (403)   |

## Rotas

| Rota                                                     | Ação                     |
| -------------------------------------------------------- | ------------------------ |
| `GET /estoque`                                           | Saldo por item           |
| `GET /estoque/itens/novo · POST /estoque/itens`          | Novo item — admin        |
| `GET /estoque/itens/:id/editar · PUT /estoque/itens/:id` | Editar item — admin      |
| `PUT /estoque/itens/:id/ativo`                           | Ativar/desativar — admin |
| `PUT /estoque/:itemId/minimo`                            | Definir estoque mínimo   |

## Regras principais

- Cada item nasce com saldo zero; o saldo só muda por doação ou distribuição.
- O tipo do item não pode ser alterado depois de criado.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra Estoque, defina um mínimo maior que o saldo e veja o alerta.

## Arquivos

- `estoque.controller.js`
- `estoque.repository.js`
- `estoque.routes.js`
- `estoque.service.js`
