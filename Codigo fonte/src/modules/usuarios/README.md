# Gerenciar Usuários

|                 |                           |
| --------------- | ------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]      |
| **RA**          | [RA]                      |
| **Caso de uso** | UC02 — Gerenciar Usuários |
| **Requisitos**  | RF_04                     |

## O que esta função faz

Cadastro, edição, ativação/desativação e exclusão das contas de acesso (administradores e colaboradores).

## Quem pode usar

| Operação           | Administrador | Colaborador |
| ------------------ | ------------- | ----------- |
| Todas as operações | Sim           | Não (403)   |

## Rotas

| Rota                                           | Ação             |
| ---------------------------------------------- | ---------------- |
| `GET /usuarios`                                | Lista            |
| `GET /usuarios/novo · POST /usuarios`          | Cadastro         |
| `GET /usuarios/:id/editar · PUT /usuarios/:id` | Edição           |
| `POST /usuarios/:id/ativo`                     | Ativar/desativar |
| `DELETE /usuarios/:id`                         | Exclusão lógica  |

## Regras principais

- E-mail único.
- O administrador não pode desativar nem excluir a si mesmo.
- O último administrador ativo não pode ser excluído.
- Trocar e-mail ou senha invalida links de recuperação de senha pendentes.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Entre como administrador e abra Usuários no menu.
2. Cadastre um colaborador, saia e entre com ele para ver o menu reduzido.

## Arquivos

- `usuarios.controller.js`
- `usuarios.repository.js`
- `usuarios.routes.js`
- `usuarios.service.js`
