# Gerenciar Campanhas

|                 |                            |
| --------------- | -------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]       |
| **RA**          | [RA]                       |
| **Caso de uso** | UC11 — Gerenciar Campanhas |
| **Requisitos**  | RF_22, RF_23, RF_24, RF_25 |

## O que esta função faz

Planejamento e acompanhamento de campanhas e ações sociais: voluntários associados e resultados (beneficiários atendidos e doações distribuídas).

## Quem pode usar

| Operação           | Administrador | Colaborador |
| ------------------ | ------------- | ----------- |
| Todas as operações | Sim           | Não (403)   |

## Rotas

| Rota                                                | Ação                                   |
| --------------------------------------------------- | -------------------------------------- |
| `GET /campanhas`                                    | Lista com filtros                      |
| `GET /campanhas/nova · POST /campanhas`             | Cadastro                               |
| `GET /campanhas/:id`                                | Detalhe                                |
| `GET /campanhas/:id/editar · PUT /campanhas/:id`    | Edição                                 |
| `DELETE /campanhas/:id`                             | Exclusão (só sem resultados)           |
| `GET/POST /campanhas/:id/voluntarios`               | Associar voluntário                    |
| `GET /campanhas/:id/resultados`                     | Registrar resultados                   |
| `POST /campanhas/:id/atendimentos · /distribuicoes` | Atendimento / distribuição da campanha |

## Regras principais

- Término não pode ser antes do início; campanha planejada não começa no passado.
- Campanha com resultados não pode ser excluída (marque como Encerrada).
- Só voluntários e beneficiários ativos participam.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Entre como administrador → Campanhas → abra a campanha demo → Registrar resultados.

## Arquivos

- `campanhas.controller.js`
- `campanhas.repository.js`
- `campanhas.routes.js`
- `campanhas.service.js`
