# Gerenciar Voluntários

|                 |                              |
| --------------- | ---------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]         |
| **RA**          | [RA]                         |
| **Caso de uso** | UC07 — Gerenciar Voluntários |
| **Requisitos**  | RF_18, RF_19, RF_20, RF_21   |

## O que esta função faz

Cadastro de voluntários com habilidades e disponibilidade, aprovação de cadastros públicos pendentes e histórico de participação em campanhas.

## Quem pode usar

| Operação                             | Administrador | Colaborador |
| ------------------------------------ | ------------- | ----------- |
| Consultar e ver detalhe              | Sim           | Sim         |
| Cadastrar, editar, excluir e aprovar | Sim           | Não (403)   |

## Rotas

| Rota                                                 | Ação                              |
| ---------------------------------------------------- | --------------------------------- |
| `GET /voluntarios`                                   | Lista e busca                     |
| `GET /voluntarios/:id`                               | Detalhe                           |
| `GET /voluntarios/novo · POST /voluntarios`          | Cadastro — admin                  |
| `GET /voluntarios/:id/editar · PUT /voluntarios/:id` | Edição — admin                    |
| `POST /voluntarios/:id/aprovar`                      | Aprovar cadastro pendente — admin |
| `DELETE /voluntarios/:id`                            | Exclusão lógica — admin           |

## Regras principais

- CPF validado e único.
- Aprovar ativa ao mesmo tempo o voluntário e a conta de acesso.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra Voluntários → filtre por Pendente → "Rafael Costa Lima" → Aprovar.

## Arquivos

- `voluntarios.controller.js`
- `voluntarios.repository.js`
- `voluntarios.routes.js`
- `voluntarios.service.js`
