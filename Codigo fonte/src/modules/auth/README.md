# Autenticação (login, logout e recuperação de senha)

|                 |                            |
| --------------- | -------------------------- |
| **Responsável** | [NOME DO INTEGRANTE]       |
| **RA**          | [RA]                       |
| **Caso de uso** | UC01 — Realizar Login      |
| **Requisitos**  | RF_01, RF_02, RF_03 · RN05 |

## O que esta função faz

Porta de entrada do sistema. Faz login por e-mail e senha, logout, troca de senha do usuário logado, recuperação de senha por e-mail (link válido por 30 minutos) e o cadastro público de voluntário, que fica pendente até um administrador aprovar.

## Quem pode usar

| Operação                                       | Administrador   | Colaborador     |
| ---------------------------------------------- | --------------- | --------------- |
| Login, recuperação de senha e cadastro público | Sim (sem login) | Sim (sem login) |
| Trocar a própria senha                         | Sim             | Sim             |

## Rotas

| Rota                        | Ação                           |
| --------------------------- | ------------------------------ |
| `GET/POST /login`           | Tela e envio do login          |
| `POST /logout`              | Encerra a sessão               |
| `GET/POST /change-password` | Troca de senha (logado)        |
| `GET/POST /forgot-password` | Pede o link de recuperação     |
| `GET/POST /reset-password`  | Define a nova senha pelo link  |
| `GET/POST /cadastro`        | Cadastro público de voluntário |

## Regras principais

- Senhas guardadas com bcrypt; mínimo de 8 caracteres com letras e números.
- Após 10 tentativas erradas em 15 minutos (por IP + e-mail) o login é bloqueado temporariamente.
- Conta pendente de aprovação não entra e recebe aviso próprio.
- A sessão expira em 8 horas e é revalidada a cada acesso: usuário desativado sai na hora.

## Como testar no navegador

Com o sistema rodando (ver o README principal, seção "Como rodar"):

1. Abra http://localhost:3000/login e entre com admin@conectabem.net / admin123.
2. Clique em "Esqueci minha senha", informe o e-mail e abra o link em http://localhost:8025 (Mailhog).
3. Use "Trocar senha" no menu superior.

## Arquivos

- `auth.controller.js`
- `auth.repository.js`
- `auth.routes.js`
- `auth.service.js`
