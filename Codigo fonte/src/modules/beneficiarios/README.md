# Gerenciar Beneficiários

|                 |                                            |
| --------------- | ------------------------------------------ |
| **Responsável** | Felipe Ferreira dos Santos                 |
| **RA**          | 10482418197                                |
| **Caso de uso** | UC03 — Gerenciar Beneficiários             |
| **Requisitos**  | RF_05, RF_06, RF_07, RF_08 · RN04 · RF_S07 |

## O que esta função faz

Cadastro e acompanhamento das pessoas atendidas. Cada beneficiário tem dados pessoais, contato, situação socioeconômica, status (ativo/inativo) e um histórico consolidado: atendimentos, doações recebidas e cursos. A Wiki completa está em `docs/wiki-gerenciar-beneficiarios.docx`.

## Quem pode usar

| Operação                                  | Administrador | Colaborador |
| ----------------------------------------- | ------------- | ----------- |
| Consultar, cadastrar, editar, ver detalhe | Sim           | Sim         |
| Registrar atendimento                     | Sim           | Sim         |
| Inativar/reativar e excluir               | Sim           | Não (403)   |
| Ver e imprimir o relatório                | Sim           | Sim         |
| Exportar o relatório (PDF/planilha)       | Sim           | Não (403)   |

## Rotas

| Rota                                                     | Ação                                                     |
| -------------------------------------------------------- | -------------------------------------------------------- |
| `GET /beneficiarios`                                     | Lista com busca, status, ordem e paginação               |
| `GET /beneficiarios/novo · POST /beneficiarios`          | Cadastro                                                 |
| `GET /beneficiarios/:id`                                 | Detalhe e histórico                                      |
| `GET /beneficiarios/:id/editar · PUT /beneficiarios/:id` | Edição                                                   |
| `POST /beneficiarios/:id/atendimentos`                   | Registrar atendimento                                    |
| `POST /beneficiarios/:id/status`                         | Inativar (com motivo) ou reativar — admin                |
| `DELETE /beneficiarios/:id`                              | Exclusão lógica — admin                                  |
| `GET /beneficiarios/relatorio`                           | Relatório (RF_S07); `?formato=pdf\|xlsx` exporta — admin |

## Regras principais

- CPF obrigatório, validado e único, inclusive entre excluídos (RN04).
- Atendimento exige descrição, não aceita data futura e o autor é o usuário logado.
- Beneficiário inativo não recebe atendimento, doação nem matrícula.
- Consultas e alterações vão para o log de auditoria (LGPD), sem dados sensíveis.

## Relatório de Beneficiários (RF_S07 — função de saída)

Em **Beneficiários → Relatório** (ou **Relatórios → Beneficiários**). Mostra o perfil do público atendido:

- **Indicadores:** total, ativos e inativos, média de pessoas por família, renda familiar média, renda per capita média, atendimentos, doações recebidas e matrículas.
- **Alerta:** beneficiários ativos que nunca foram atendidos ou estão há mais de 90 dias sem atendimento.
- **Gráficos:** por faixa de idade, por renda per capita (renda familiar ÷ pessoas) e motivos de inativação.
- **Lista** com idade, família, renda per capita, status, último atendimento e totais.
- **Filtros:** status, período de cadastro, faixa de idade e faixa de renda.
- **Saída:** botão Imprimir (também salva em PDF pelo navegador) para todos; **Exportar PDF** e **Exportar planilha (.xlsx)** só para o administrador.
- **LGPD:** CPF sempre mascarado (`***.982.247-**`), inclusive nos arquivos, e cada geração fica no log de auditoria.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra Beneficiários no menu e cadastre alguém (CPF de teste: 529.982.247-25).
2. No detalhe, registre um atendimento e veja o histórico.
3. Como administrador, inative informando o motivo e depois reative.
4. Clique em **Relatório**: veja os gráficos, filtre por status e exporte em PDF ou planilha.

## Arquivos

- `beneficiarios.controller.js`
- `beneficiarios.relatorio.js` (cálculos do relatório)
- `beneficiarios.repository.js`
- `beneficiarios.routes.js`
- `beneficiarios.service.js`
