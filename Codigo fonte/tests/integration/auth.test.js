import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';
import { outbox, limparOutbox } from '../../src/utils/mailer.js';

beforeAll(async () => {
  await resetDatabase();
  limparOutbox();
});

afterAll(async () => {
  await closeDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  limparOutbox();
});

describe('UC01 — Realizar Login', () => {
  it('login com credenciais válidas cria sessão e redireciona', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/login').type('form').send({
      email: 'admin@conectabem.net',
      senha: 'admin123',
    });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');

    const home = await agent.get('/');
    expect(home.status).toBe(200);
    expect(home.text).toContain('Admin Teste');
  });

  it('login com credenciais inválidas retorna erro (401)', async () => {
    const res = await request(app).post('/login').type('form').send({
      email: 'admin@conectabem.net',
      senha: 'senha-errada',
    });
    expect(res.status).toBe(401);
    expect(res.text).toContain('E-mail ou senha inválidos');
  });

  it('rota protegida sem sessão redireciona para /login (RN05)', async () => {
    const res = await request(app).get('/beneficiarios');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });

  it('logout encerra a sessão', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    const before = await agent.get('/');
    expect(before.status).toBe(200);

    await agent.post('/logout');

    const after = await agent.get('/');
    expect(after.status).toBe(302);
    expect(after.headers.location).toBe('/login');
  });

  it('recuperação de senha (RF_03) exibe formulário e o prazo do link', async () => {
    const res = await request(app).get('/forgot-password');
    expect(res.status).toBe(200);
    expect(res.text).toMatch(/Enviar link de recupera/i);
    expect(res.text).toContain('O link enviado é válido por 30 minutos.');
    expect(res.text).not.toContain('uma hora');
  });
});

describe('RF_03 — Fluxo completo de recuperação de senha', () => {
  const extrairToken = (html) => html.match(/reset-password\?token=([0-9a-f]{64})/)?.[1];

  it('resposta é neutra mesmo para e-mail não cadastrado (LGPD, §11.3)', async () => {
    limparOutbox();
    const res = await request(app)
      .post('/forgot-password')
      .type('form')
      .send({ email: 'naoexiste@conectabem.net' });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Se o e-mail estiver cadastrado');
    expect(res.text).toContain('O link enviado é válido por 30 minutos.');
    expect(res.text).not.toContain('uma hora');
    expect(outbox).toHaveLength(0);
  });

  it('solicitar → receber token → redefinir → logar com a nova senha', async () => {
    limparOutbox();

    // 1. Solicita a recuperação para um e-mail cadastrado.
    const req1 = await request(app)
      .post('/forgot-password')
      .type('form')
      .send({ email: 'colaborador@conectabem.net' });
    expect(req1.status).toBe(200);
    expect(req1.text).toContain('Se o e-mail estiver cadastrado');
    expect(outbox).toHaveLength(1);
    expect(outbox[0].para).toBe('colaborador@conectabem.net');

    // 2. Extrai o token do e-mail; no banco deve existir apenas o hash.
    const token = extrairToken(outbox[0].html);
    expect(token).toBeTruthy();
    const [rows] = await pool.query(
      'SELECT `token_hash` FROM `password_reset` WHERE `used_at` IS NULL',
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].token_hash).not.toBe(token);

    // 3. Link válido abre o formulário de redefinição.
    const formReset = await request(app).get(`/reset-password?token=${token}`);
    expect(formReset.status).toBe(200);
    expect(formReset.text).toContain('Redefinir senha');

    // 4. Redefine a senha.
    const redefinicao = await request(app).post('/reset-password').type('form').send({
      token,
      senha: 'novaSenha123',
      senha_confirmacao: 'novaSenha123',
    });
    expect(redefinicao.status).toBe(302);
    expect(redefinicao.headers.location).toBe('/login');

    // 5. Senha antiga não funciona mais; a nova autentica.
    const antiga = await request(app)
      .post('/login')
      .type('form')
      .send({ email: 'colaborador@conectabem.net', senha: 'colab123' });
    expect(antiga.status).toBe(401);

    const nova = await request(app)
      .post('/login')
      .type('form')
      .send({ email: 'colaborador@conectabem.net', senha: 'novaSenha123' });
    expect(nova.status).toBe(302);

    // 6. O token é de uso único.
    const reuso = await request(app).post('/reset-password').type('form').send({
      token,
      senha: 'outraSenha123',
      senha_confirmacao: 'outraSenha123',
    });
    expect(reuso.status).toBe(400);
    expect(reuso.text).toContain('inválido ou expirado');
  });

  it('token inválido abre a tela de link inválido', async () => {
    const res = await request(app).get('/reset-password?token=invalido');
    expect(res.status).toBe(400);
    expect(res.text).toContain('inválido ou expirado');
  });

  it('redefinição com senha fraca retorna mensagem de validação', async () => {
    limparOutbox();
    await request(app)
      .post('/forgot-password')
      .type('form')
      .send({ email: 'admin@conectabem.net' });
    const token = extrairToken(outbox[0].html);

    const res = await request(app).post('/reset-password').type('form').send({
      token,
      senha: '123',
      senha_confirmacao: '123',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('8 caracteres');
  });
});

describe('UC01 — login de cadastro PENDENTE', () => {
  beforeEach(async () => {
    const hash = await bcrypt.hash('pendente123', 10);
    await pool.query(
      'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `ativo`, `status`) VALUES (?, ?, ?, ?, ?, ?)',
      ['Pendente Teste', 'pendente@conectabem.net', hash, 'COLABORADOR', 0, 'PENDENTE'],
    );
  });

  it('senha correta exibe aviso específico de aprovação', async () => {
    const res = await request(app)
      .post('/login')
      .type('form')
      .send({ email: 'pendente@conectabem.net', senha: 'pendente123' });

    expect(res.status).toBe(403);
    expect(res.text).toContain('Cadastro aguardando aprovação do administrador.');
  });

  it('senha errada mantém a mensagem genérica (não vaza a conta)', async () => {
    const res = await request(app)
      .post('/login')
      .type('form')
      .send({ email: 'pendente@conectabem.net', senha: 'senhaErrada123' });

    expect(res.status).toBe(401);
    expect(res.text).toContain('E-mail ou senha inválidos');
    expect(res.text).not.toContain('aguardando aprovação');
  });
});

describe('RF_02 — troca de senha (autenticado)', () => {
  const email = 'troca@conectabem.net';
  const senhaAtual = 'troca1234';

  beforeEach(async () => {
    const hash = await bcrypt.hash(senhaAtual, 10);
    await pool.query(
      'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `ativo`, `status`) VALUES (?, ?, ?, ?, ?, ?)',
      ['Troca Teste', email, hash, 'COLABORADOR', 1, 'ATIVO'],
    );
  });

  it('GET/POST sem login redirecionam para /login', async () => {
    const get = await request(app).get('/change-password');
    expect(get.status).toBe(302);
    expect(get.headers.location).toBe('/login');

    const post = await request(app).post('/change-password').type('form').send({
      senhaAtual,
      novaSenha: 'novaSenha123',
      confirmacao: 'novaSenha123',
    });
    expect(post.status).toBe(302);
    expect(post.headers.location).toBe('/login');
  });

  it('GET autenticado exibe o formulário', async () => {
    const agent = await loginAgent(app, email, senhaAtual);
    const res = await agent.get('/change-password');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Trocar senha');
  });

  it('senha atual incorreta retorna 400', async () => {
    const agent = await loginAgent(app, email, senhaAtual);
    const res = await agent.post('/change-password').type('form').send({
      senhaAtual: 'senhaErrada123',
      novaSenha: 'novaSenha123',
      confirmacao: 'novaSenha123',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('A senha atual está incorreta.');
  });

  it('nova senha fraca retorna 400', async () => {
    const agent = await loginAgent(app, email, senhaAtual);
    const res = await agent.post('/change-password').type('form').send({
      senhaAtual,
      novaSenha: '123',
      confirmacao: '123',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('8 caracteres');
  });

  it('troca com sucesso e permite login com a nova senha', async () => {
    const agent = await loginAgent(app, email, senhaAtual);
    const res = await agent.post('/change-password').type('form').send({
      senhaAtual,
      novaSenha: 'novaSenha123',
      confirmacao: 'novaSenha123',
    });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/');

    const antiga = await request(app)
      .post('/login')
      .type('form')
      .send({ email, senha: senhaAtual });
    expect(antiga.status).toBe(401);

    const nova = await request(app)
      .post('/login')
      .type('form')
      .send({ email, senha: 'novaSenha123' });
    expect(nova.status).toBe(302);
  });
});

describe('RF_02 — trocar senha invalida token de recuperação pendente', () => {
  const email = 'resetinvalida@conectabem.net';
  const senhaOriginal = 'original123';
  const extrairToken = (html) => html.match(/reset-password\?token=([0-9a-f]{64})/)?.[1];

  beforeEach(async () => {
    const hash = await bcrypt.hash(senhaOriginal, 10);
    await pool.query(
      'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `ativo`, `status`) VALUES (?, ?, ?, ?, ?, ?)',
      ['Reset Invalida', email, hash, 'COLABORADOR', 1, 'ATIVO'],
    );
  });

  it('token antigo deixa de funcionar após trocar a senha logado', async () => {
    limparOutbox();

    const pedido = await request(app).post('/forgot-password').type('form').send({ email });
    expect(pedido.status).toBe(200);
    expect(outbox).toHaveLength(1);

    const tokenAntigo = extrairToken(outbox[0].html);
    expect(tokenAntigo).toBeTruthy();

    const agent = await loginAgent(app, email, senhaOriginal);
    const troca = await agent.post('/change-password').type('form').send({
      senhaAtual: senhaOriginal,
      novaSenha: 'trocada123',
      confirmacao: 'trocada123',
    });
    expect(troca.status).toBe(302);

    const reuso = await request(app).post('/reset-password').type('form').send({
      token: tokenAntigo,
      senha: 'outraSenha123',
      senha_confirmacao: 'outraSenha123',
    });
    expect(reuso.status).toBe(400);
    expect(reuso.text).toContain('Link de recuperação inválido ou expirado');
  });
});

describe('Cadastro público — duplicidade (CPF/e-mail)', () => {
  const base = {
    nome: 'Novo Voluntário',
    cpf: '111.222.333-96',
    telefone: '(11) 99999-8888',
    especialidade: 'Teste',
    disponibilidade: 'Manhãs',
    email: 'novo@conectabem.net',
    senha: 'senhaForte123',
    senha_confirmacao: 'senhaForte123',
  };

  async function contarUsuariosVoluntarios() {
    const [u] = await pool.query('SELECT COUNT(*) AS c FROM `usuario` WHERE `deleted_at` IS NULL');
    const [v] = await pool.query(
      'SELECT COUNT(*) AS c FROM `voluntario` WHERE `deleted_at` IS NULL',
    );
    return { usuarios: Number(u[0].c), voluntarios: Number(v[0].c) };
  }

  it('CPF repetido → erro no formulário, contagens inalteradas (sem órfãos)', async () => {
    await request(app).post('/cadastro').type('form').send(base);
    const antes = await contarUsuariosVoluntarios();
    const res = await request(app)
      .post('/cadastro')
      .type('form')
      .send({ ...base, email: 'outro@conectabem.net' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe um voluntário com este CPF');
    const depois = await contarUsuariosVoluntarios();
    expect(depois).toEqual(antes);
  });

  it('e-mail repetido → erro no formulário, contagens inalteradas (sem órfãos)', async () => {
    await request(app).post('/cadastro').type('form').send(base);
    const antes = await contarUsuariosVoluntarios();
    const res = await request(app)
      .post('/cadastro')
      .type('form')
      .send({ ...base, cpf: '999.000.000-05' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe uma conta com este e-mail');
    const depois = await contarUsuariosVoluntarios();
    expect(depois).toEqual(antes);
  });

  it('CPF novo com e-mail repetido → erro no formulário, contagens inalteradas (sem órfãos)', async () => {
    await request(app).post('/cadastro').type('form').send(base);
    const antes = await contarUsuariosVoluntarios();
    const res = await request(app)
      .post('/cadastro')
      .type('form')
      .send({
        ...base,
        cpf: '555.000.000-80',
        email: base.email,
      });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe uma conta com este e-mail');
    const depois = await contarUsuariosVoluntarios();
    expect(depois).toEqual(antes);
  });

  it('e-mail novo com CPF repetido → erro no formulário, contagens inalteradas (sem órfãos)', async () => {
    await request(app).post('/cadastro').type('form').send(base);
    const antes = await contarUsuariosVoluntarios();
    const res = await request(app)
      .post('/cadastro')
      .type('form')
      .send({
        ...base,
        cpf: base.cpf,
        email: 'diferente@conectabem.net',
      });
    console.log('Response status:', res.status);
    console.log('Response has alert-danger:', res.text.includes('alert-danger'));
    const alertMatch = res.text.match(/alert-danger">([^<]+)/);
    console.log('Alert message:', alertMatch ? alertMatch[1] : 'NOT FOUND');
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe um voluntário com este CPF.');
    const depois = await contarUsuariosVoluntarios();
    expect(depois).toEqual(antes);
  });
});
