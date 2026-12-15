# Gerenciar Doadores

|                 |                            |
| --------------- | -------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]       |
| **RA**          | [RA]                       |
| **Caso de uso** | UC04 — Gerenciar Doadores  |
| **Requisitos**  | RF_09, RF_10, RF_11, RF_12 |

## O que esta função faz

Cadastro de doadores pessoa física (CPF) e jurídica (CNPJ), com busca por nome, documento ou tipo, e o histórico de doações de cada doador (RF_10).

## Quem pode usar

| Operação                               | Administrador | Colaborador |
| -------------------------------------- | ------------- | ----------- |
| Consultar, cadastrar e ver o histórico | Sim           | Sim         |
| Editar e excluir                       | Sim           | Não (403)   |

## Rotas

| Rota                                           | Ação                                   |
| ---------------------------------------------- | -------------------------------------- |
| `GET /doadores`                                | Lista e busca                          |
| `GET /doadores/novo · POST /doadores`          | Cadastro                               |
| `GET /doadores/:id`                            | Detalhe e histórico de doações (RF_10) |
| `GET /doadores/:id/editar · PUT /doadores/:id` | Edição — admin                         |
| `DELETE /doadores/:id`                         | Exclusão lógica — admin                |

## Regras principais

- CPF ou CNPJ validado e único (inclusive entre excluídos).
- Exclusão lógica: o histórico de doações é preservado.
- O histórico mostra total de doações, data da última, resumo por tipo e quem registrou cada doação.
- Consultas e alterações são auditadas (LGPD).

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra Doadores, cadastre um PF e um PJ e use a busca.
2. Registre uma doação para um deles (Doações → Nova doação).
3. Volte a Doadores e clique em "Histórico" (ou no nome) para ver as doações dele.

## Arquivos

- `doadores.controller.js`
- `doadores.repository.js`
- `doadores.routes.js`
- `doadores.service.js`
