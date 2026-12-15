# ConectaBem.net

Sistema de gestão institucional do projeto **Corrente do Bem**: cadastro e
acompanhamento de beneficiários, doadores, voluntários, doações, estoque,
campanhas, cursos, matrículas, frequência, certificados e relatórios.

## Equipe e funções

Integrantes (Grupo 07):

| Integrante                    | RA          |
| ----------------------------- | ----------- |
| Felipe Ferreira dos Santos    | 10482418197 |
| Lucas da Silva Marques        | 10482429539 |
| Luiz Henrique da Silva Garcia | 10482428872 |
| Maria Eduarda Souza Fernandes | 10482428569 |
| Matheus Alves Vital           | 10482625817 |

Cada integrante é responsável por uma função. O README de cada módulo (link na
coluna "Módulo") explica o que ela faz, quem pode usar, as rotas, as regras e
como testar no navegador.

| Integrante                 | RA          | Função                             | Módulo                                               |
| -------------------------- | ----------- | ---------------------------------- | ---------------------------------------------------- |
| Felipe Ferreira dos Santos | 10482418197 | Gerenciar Beneficiários (UC03)     | [beneficiarios](src/modules/beneficiarios/README.md) |
| [NOME DO INTEGRANTE]       | [RA]        | Autenticação (UC01)                | [auth](src/modules/auth/README.md)                   |
| [NOME DO INTEGRANTE]       | [RA]        | Gerenciar Usuários (UC02)          | [usuarios](src/modules/usuarios/README.md)           |
| [NOME DO INTEGRANTE]       | [RA]        | Gerenciar Doadores (UC04)          | [doadores](src/modules/doadores/README.md)           |
| [NOME DO INTEGRANTE]       | [RA]        | Registrar Doações (UC05)           | [doacoes](src/modules/doacoes/README.md)             |
| [NOME DO INTEGRANTE]       | [RA]        | Controlar Estoque (UC06)           | [estoque](src/modules/estoque/README.md)             |
| [NOME DO INTEGRANTE]       | [RA]        | Gerenciar Voluntários (UC07)       | [voluntarios](src/modules/voluntarios/README.md)     |
| [NOME DO INTEGRANTE]       | [RA]        | Gerenciar Cursos e Oficinas (UC08) | [cursos](src/modules/cursos/README.md)               |
| [NOME DO INTEGRANTE]       | [RA]        | Realizar Matrícula (UC09)          | [matriculas](src/modules/matriculas/README.md)       |
| [NOME DO INTEGRANTE]       | [RA]        | Registrar Frequência (UC10)        | [frequencia](src/modules/frequencia/README.md)       |
| [NOME DO INTEGRANTE]       | [RA]        | Gerenciar Campanhas (UC11)         | [campanhas](src/modules/campanhas/README.md)         |
| [NOME DO INTEGRANTE]       | [RA]        | Emitir Relatórios (UC12)           | [relatorios](src/modules/relatorios/README.md)       |
| [NOME DO INTEGRANTE]       | [RA]        | Emitir Certificados (UC13)         | [certificados](src/modules/certificados/README.md)   |
| [NOME DO INTEGRANTE]       | [RA]        | Painel de Controle (UC14)          | [dashboard](src/modules/dashboard/README.md)         |
| [NOME DO INTEGRANTE]       | [RA]        | Meu Perfil                         | [perfil](src/modules/perfil/README.md)               |

## Como rodar o sistema completo no navegador

Há dois caminhos. O **Docker** é o mais simples: ele sobe o banco, cria as
tabelas, cria os usuários de teste e liga o sistema com um só comando.

### Opção A — com Docker (recomendado)

1. Instale o **Docker Desktop** (https://www.docker.com/products/docker-desktop) e abra-o.
2. Descompacte o `ConectaBem_revisado.zip` e abra um terminal **dentro da pasta `ConectaBem`**.
3. Rode:
   ```bash
   docker compose up -d --build
   ```
   Na primeira vez demora alguns minutos (baixa o MySQL e instala as dependências).
4. Abra no navegador: **http://localhost:3000**
5. Entre com uma das contas de teste (tabela abaixo).

Para desligar: `docker compose down`. Os dados ficam guardados para a próxima
vez; para apagar tudo e começar do zero: `docker compose down -v`.

Endereços úteis com o Docker ligado:

| Endereço              | Para quê                                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| http://localhost:3000 | O sistema                                                                                       |
| http://localhost:8025 | Caixa de e-mail de teste (Mailhog) — links de recuperação de senha                              |
| http://localhost:8080 | Adminer — ver as tabelas do banco (servidor `db`, usuário `conectabem`, senha `conectabem_dev`) |

### Opção B — sem Docker (Node.js + MySQL instalados no PC)

1. Instale o **Node.js 20 ou mais novo** e o **MySQL 8**.
2. No MySQL, crie o banco e o usuário:
   ```sql
   CREATE DATABASE conectabem CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'conectabem'@'localhost' IDENTIFIED BY 'conectabem_dev';
   GRANT ALL ON conectabem.* TO 'conectabem'@'localhost';
   ```
3. No arquivo `.env`, troque `DB_HOST=db` por `DB_HOST=localhost` (e `DB_PORT` pela porta do seu MySQL, normalmente 3306).
4. No terminal, dentro da pasta `ConectaBem`:
   ```bash
   npm install
   npm run migrate
   npm run seed
   npm start
   ```
   O `npm run seed` usa `ADMIN_PASSWORD` e `SEED_DEMO` do `.env` para criar as contas de teste.
5. Abra **http://localhost:3000**.

### Contas de teste (somente desenvolvimento)

| Perfil        | E-mail                            | Senha      | Observação                                   |
| ------------- | --------------------------------- | ---------- | -------------------------------------------- |
| Administrador | `admin@conectabem.net`            | `admin123` | Acesso a tudo                                |
| Colaborador   | `colaborador-demo@conectabem.net` | `colab123` | Menu reduzido (matriz de acesso)             |
| Pendente      | `pendente@conectabem.net`         | `colab123` | Não entra até o admin aprovar em Voluntários |

> Use estas contas só em desenvolvimento. Em produção, defina senhas próprias (ver `docs/deploy.md`).

### Roteiro rápido para ver todas as funções

1. Entre como **Administrador** → o **Painel** abre com os indicadores.
2. **Beneficiários** → cadastre alguém → no detalhe, registre um atendimento → abra o **Relatório** de beneficiários.
3. **Doadores** → cadastre um doador → **Doações** → registre uma doação → confira o **Estoque**.
4. **Doações → Distribuições** → distribua para o beneficiário → veja a doação no detalhe dele.
5. **Voluntários** → aprove o "Rafael Costa Lima" (cadastro pendente).
6. **Campanhas** → abra a campanha demo → associe um voluntário → registre resultados.
7. **Cursos** → crie curso e turma → **Realizar matrícula** → **Lançar frequência** → encerre a turma → **Certificados**.
8. **Relatórios** → gere e exporte em PDF/Excel.
9. Saia e entre como **Colaborador** para ver as permissões reduzidas.

## O trabalho de um integrante altera o dos outros?

**Não automaticamente.** Cada pessoa que descompacta o zip tem a **própria cópia**:

- **Código:** se você alterar um arquivo na sua pasta, só a sua cópia muda. Os
  colegas só recebem a alteração quando você enviar a nova versão (zip ou Git).
- **Dados (cadastros):** cada computador tem o **próprio banco MySQL**. Um
  beneficiário cadastrado no seu PC não aparece no PC de outro integrante.

Para o grupo trabalhar junto:

| Objetivo                        | Como fazer                                                                                                                                                                               |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Todos com o **mesmo código**    | Usar um repositório no **GitHub**: cada um faz `git pull` antes de começar e `git push` ao terminar. O projeto já tem CI (`.github/workflows/ci.yml`) que roda os testes a cada envio.   |
| Todos vendo os **mesmos dados** | Publicar o sistema em um servidor (ver `docs/deploy.md`). Aí todos acessam o mesmo endereço e o mesmo banco: o que um cadastra, os outros veem na hora.                                  |
| Trocar por zip (como agora)     | Combinar quem é a "versão oficial" e mandar sempre a pasta inteira, avisando o que mudou. Quem alterou algo depois da última versão precisa juntar com cuidado para não perder trabalho. |

## Estrutura do projeto

```
src/
├── app.js                 # Configuração do Express (rotas, sessão, views)
├── server.js              # Liga o servidor
├── config/                # Banco, sessão e variáveis de ambiente
├── middlewares/           # Login obrigatório, permissões, auditoria, erros
├── modules/<modulo>/      # Uma pasta por função (com README próprio)
│   ├── <modulo>.routes.js      # Rotas + permissões
│   ├── <modulo>.controller.js  # Recebe a requisição e escolhe a tela
│   ├── <modulo>.service.js     # Regras de negócio
│   └── <modulo>.repository.js  # SQL
├── utils/                 # Datas, CPF/CNPJ, formatação, exportação, e-mail
├── views/                 # Telas EJS (Bootstrap 5)
└── public/                # CSS e JavaScript das telas
migrations/                # Criação das tabelas (001 a 028) e seed
tests/                     # Testes unitários e de integração
docs/                      # Deploy, decisões e Wiki de Beneficiários
```

## Tecnologias

Node.js 20+, Express, EJS com Bootstrap 5, MySQL 8 (mysql2), Docker, Vitest e Supertest.

## Scripts

| Comando                           | O que faz                                                                         |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `npm start`                       | Liga o sistema                                                                    |
| `npm run dev`                     | Liga com recarga automática (nodemon)                                             |
| `npm run migrate`                 | Cria/atualiza as tabelas                                                          |
| `npm run seed`                    | Cria o administrador e os dados de demonstração                                   |
| `npm test`                        | Roda os testes (precisa do banco de teste: `docker compose up -d --wait db-test`) |
| `npm run lint` · `npm run format` | Verificação e formatação do código                                                |

A suíte tem 350 testes (42 arquivos) e leva cerca de 10 minutos.

## Documentação

- [Revisão do grupo](REVISAO_GRUPO.md) — o que mudou nesta versão, módulo por módulo
- [Wiki — Gerenciar Beneficiários](docs/wiki-gerenciar-beneficiarios.pdf)
- [ERS — Especificação de Requisitos (v2)](docs/ERS_ConectaBem_v2.pdf)
- [Documentação completa](documentacao_conectabem.md) — requisitos, casos de uso, modelo de dados
- [Deploy em produção](docs/deploy.md) — servidor, HTTPS e backup
- [Decisões de arquitetura](docs/decisoes.md) e [da unificação](docs/decisoes-unificacao.md)
