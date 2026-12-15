# ConectaBem.net — Grupo 07 · PIT

Entrega final do **Projeto Integrador de Tecnologias (PIT)** do curso Superior de Tecnologia em **Análise e Desenvolvimento de Sistemas (EAD)** da **Universidade do Oeste Paulista (Unoeste)**.

## Descrição do grupo

O **Grupo 07** é formado por cinco alunos de ADS que desenvolveram, ao longo do PIT, um sistema web para uma organização social: do levantamento de requisitos na instituição à especificação (ERS), ao desenvolvimento, aos testes e à implantação. Cada integrante ficou responsável por funções do sistema, e o grupo trabalhou com Scrum, organizando o trabalho em sprints.

## Integrantes

| Nome                          | RA          |
| ----------------------------- | ----------- |
| Felipe Ferreira dos Santos    | 10482418197 |
| Lucas da Silva Marques        | 10482429539 |
| Luiz Henrique da Silva Garcia | 10482428872 |
| Maria Eduarda Souza Fernandes | 10482428569 |
| Matheus Alves Vital           | 10482625817 |

## Descrição do projeto

O **ConectaBem.net** é um sistema web gratuito de gestão para organizações sociais. Ele substitui cadernos e planilhas e reúne em um só lugar as pessoas atendidas, as doações, os voluntários e as atividades da instituição.

**Funcionalidades**

| Módulo                          | O que faz                                                                                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login e usuários                | Acesso com e-mail e senha, recuperação de senha por e-mail, perfis Administrador e Colaborador e aprovação de novos cadastros.                                   |
| Beneficiários                   | Cadastro com dados pessoais e socioeconômicos, histórico de atendimentos, inativação com motivo e relatório do público atendido (CPF mascarado, conforme a LGPD). |
| Doadores e doações              | Cadastro de doadores (CPF ou CNPJ validados), registro de doações e histórico de doações por doador.                                                             |
| Estoque e distribuição          | Controle por item, entrega de doações aos beneficiários com baixa automática e alerta de estoque mínimo.                                                         |
| Voluntários e campanhas         | Cadastro e aprovação de voluntários, campanhas com voluntários associados e registro de resultados.                                                              |
| Cursos e oficinas               | Cursos e turmas, matrícula com controle de vagas, frequência (cancelamento após 3 faltas seguidas) e certificados com código de validação.                       |
| Painel e relatórios             | Indicadores na tela inicial e relatórios de doações, atendimentos, campanhas e beneficiários, exportáveis em PDF e planilha.                                     |

**Tecnologias:** Node.js 20, Express, EJS, MySQL 8, Bootstrap 5, Docker e Vitest (350 testes automatizados).

**Segurança:** senhas com hash (bcrypt), proteção contra SQL injection e XSS, limite de tentativas de login, sessão revalidada a cada acesso, exclusão lógica e log de auditoria de acesso a dados pessoais (LGPD).

## Organização do repositório

| Pasta / arquivo   | Conteúdo                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| `README.md`       | Este arquivo: grupo, integrantes, projeto e organização.                                                         |
| `documentacao/`   | **ERS — versão final** (PDF e Word) e a Wiki da função Gerenciar Beneficiários.                                  |
| `codigo-fonte/`   | Código-fonte completo do sistema, com testes, migrations do banco e Docker. Veja `codigo-fonte/README.md`.       |
| `video/`          | Vídeo de apresentação das funcionalidades implementadas (ou o link para ele).                                    |
| `fotos/`          | Registros fotográficos da presença do grupo na instituição durante o projeto e a entrega.                        |
| `declaracao/`     | Declaração de Finalização das Atividades do PIT, assinada e carimbada pela instituição.                          |

## Como executar o sistema

Com o Docker instalado:

```bash
cd codigo-fonte
cp .env.example .env
docker compose up --build
```

Depois, abra `http://localhost:3000` e entre com `admin@conectabem.net` (a senha inicial é o valor de `ADMIN_PASSWORD` no `.env`). O passo a passo completo, inclusive sem Docker, está em `codigo-fonte/README.md`.
