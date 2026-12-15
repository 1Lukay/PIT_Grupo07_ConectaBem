# Meu Perfil

|                 |                      |
| --------------- | -------------------- |
| **Responsável** | [NOME DO INTEGRANTE] |
| **RA**          | [RA]                 |
| **Caso de uso** | Apoio ao UC01        |
| **Requisitos**  | —                    |

## O que esta função faz

O usuário logado vê e atualiza os próprios dados.

## Quem pode usar

| Operação                      | Administrador | Colaborador |
| ----------------------------- | ------------- | ----------- |
| Ver e editar o próprio perfil | Sim           | Sim         |

## Rotas

| Rota                   | Ação         |
| ---------------------- | ------------ |
| `GET/POST /meu-perfil` | Ver e salvar |

## Regras principais

- Cada usuário só altera os próprios dados.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Clique em "Meu perfil" no menu superior.

## Arquivos

- `perfil.controller.js`
- `perfil.repository.js`
- `perfil.routes.js`
- `perfil.service.js`
