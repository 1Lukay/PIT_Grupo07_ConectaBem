import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

beforeEach(async () => {
  await resetDatabase();
});

describe('UC02 / matriz §12.2 — Gestão de usuários (ADMINISTRADOR-only)', () => {
  it('administrador lista usuários', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/usuarios');
    expect(res.status).toBe(200);
    expect(res.text).toContain('colaborador@conectabem.net');
  });

  it('administrador cria um colaborador', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.post('/usuarios').type('form').send({
      nome: 'Novo Colab',
      email: 'novo@conectabem.net',
      senha: 'senha1234',
      perfil: 'COLABORADOR',
    });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/usuarios');

    const lista = await agent.get('/usuarios');
    expect(lista.text).toContain('novo@conectabem.net');
  });

  it('administrador não cria usuário com e-mail duplicado (400, sem erro de banco)', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.post('/usuarios').type('form').send({
      nome: 'Duplicado',
      email: 'admin@conectabem.net',
      senha: 'senha1234',
      perfil: 'COLABORADOR',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe um usuário com este e-mail.');
  });

  it('COLABORADOR recebe 403 ao acessar gestão de usuários', async () => {
    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab.get('/usuarios');
    expect(res.status).toBe(403);
  });

  it('COLABORADOR recebe 403 ao tentar criar usuário', async () => {
    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab.post('/usuarios').type('form').send({
      nome: 'Invasor',
      email: 'invasor@conectabem.net',
      senha: 'senha1234',
      perfil: 'ADMINISTRADOR',
    });
    expect(res.status).toBe(403);
  });
});

describe('Etapa 14a — Proteções contra perda de acesso (próprio usuário / último admin)', () => {
  it('não permite desativar o próprio usuário', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.post('/usuarios/1/ativo').type('form').send({ ativo: '0' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/usuarios');
    // Verifica flash de erro na página redirecionada
    const home = await agent.get('/usuarios');
    expect(home.text).toContain('Não é possível desativar o próprio usuário');
  });

  it('não permite excluir o próprio usuário', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.delete('/usuarios/1');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/usuarios');
    const home = await agent.get('/usuarios');
    expect(home.text).toContain('Não é possível excluir o próprio usuário');
  });

  it('não permite rebaixar o último administrador ativo para COLABORADOR', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.put('/usuarios/1').type('form').send({
      nome: 'Admin Teste',
      email: 'admin@conectabem.net',
      perfil: 'COLABORADOR',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Não é possível rebaixar o último administrador ativo');
  });

  it('permite rebaixar admin se houver outro admin ativo', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    // Cria outro admin (id 3)
    await agent.post('/usuarios').type('form').send({
      nome: 'Outro Admin',
      email: 'outroadmin@conectabem.net',
      senha: 'senha1234',
      perfil: 'ADMINISTRADOR',
    });
    // Agora pode rebaixar o admin original (id 1) para COLABORADOR
    const res = await agent.put('/usuarios/1').type('form').send({
      nome: 'Admin Teste',
      email: 'admin@conectabem.net',
      perfil: 'COLABORADOR',
    });
    expect(res.status).toBe(302);
  });

  it('permite desativar admin se houver outro admin ativo', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    // Cria outro admin (id 3)
    const createRes = await agent.post('/usuarios').type('form').send({
      nome: 'Outro Admin',
      email: 'outroadmin@conectabem.net',
      senha: 'senha1234',
      perfil: 'ADMINISTRADOR',
    });
    expect(createRes.status).toBe(302);
    // Verifica se o usuário foi criado no banco
    const { pool } = await import('../helpers/db.js');
    const [userRows] = await pool.query(
      'SELECT `id`, `email`, `perfil`, `status`, `ativo` FROM `usuario` WHERE `email` = ?',
      ['outroadmin@conectabem.net'],
    );
    console.log('[DEBUG test] created user:', userRows[0]);
    // Faz login como o novo admin para poder desativar o admin original
    const agent2 = request.agent(app);
    const loginRes = await agent2
      .post('/login')
      .type('form')
      .send({ email: 'outroadmin@conectabem.net', senha: 'senha1234' });
    console.log(
      '[DEBUG test] loginRes.status:',
      loginRes.status,
      'location:',
      loginRes.headers.location,
    );
    expect(loginRes.status).toBe(302);
    expect(loginRes.headers.location).toBe('/');
    // Verifica que o login funcionou
    const checkLogin = await agent2.get('/');
    expect(checkLogin.status).toBe(200);
    // Desativa o admin original (id 1) logado como o outro admin
    const res = await agent2.post('/usuarios/1/ativo').type('form').send({ ativo: '0' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/usuarios');
  });
});

describe('Etapa 13 — Busca, badges, estado vazio e contagem', () => {
  it('busca por nome retorna resultados filtrados', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/usuarios?q=admin');
    expect(res.status).toBe(200);
    expect(res.text).toContain('admin@conectabem.net');
    expect(res.text).toContain('usuário(s) encontrado(s) para "admin"');
  });

  it('busca por e-mail retorna resultados filtrados', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/usuarios?q=colaborador');
    expect(res.status).toBe(200);
    expect(res.text).toContain('colaborador@conectabem.net');
    expect(res.text).toContain('usuário(s) encontrado(s) para "colaborador"');
  });

  it('badges de perfil (Administrador/Colaborador) e status (Ativo/Pendente/Inativo) aparecem', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/usuarios');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Administrador');
    expect(res.text).toContain('Colaborador');
    expect(res.text).toContain('ATIVO');
  });

  it('estado vazio mostra "Nenhum usuário encontrado"', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/usuarios?q=inexistente12345');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Nenhum usuário encontrado');
    expect(res.text).toContain('0 usuário(s) encontrado(s)');
  });
});

describe('Etapa 13 — Edição de senha (opcional na edição)', () => {
  it('editar sem senha mantém o login com a senha antiga', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    const res = await agent.put('/usuarios/1').type('form').send({
      nome: 'Admin Teste',
      email: 'admin@conectabem.net',
      perfil: 'ADMINISTRADOR',
      senha: '',
    });
    expect(res.status).toBe(302);

    const loginAntiga = await request(app).post('/login').type('form').send({
      email: 'admin@conectabem.net',
      senha: 'admin123',
    });
    expect(loginAntiga.status).toBe(302);
  });

  it('editar com senha nova troca o login', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    const res = await agent.put('/usuarios/1').type('form').send({
      nome: 'Admin Teste',
      email: 'admin@conectabem.net',
      perfil: 'ADMINISTRADOR',
      senha: 'novaSenha123',
    });
    expect(res.status).toBe(302);

    const loginAntiga = await request(app).post('/login').type('form').send({
      email: 'admin@conectabem.net',
      senha: 'admin123',
    });
    expect(loginAntiga.status).toBe(401);

    const loginNova = await request(app).post('/login').type('form').send({
      email: 'admin@conectabem.net',
      senha: 'novaSenha123',
    });
    expect(loginNova.status).toBe(302);
  });

  it('senha nova fraca é rejeitada (400)', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    const res = await agent.put('/usuarios/1').type('form').send({
      nome: 'Admin Teste',
      email: 'admin@conectabem.net',
      perfil: 'ADMINISTRADOR',
      senha: '123',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('8 caracteres');
  });

  it('editar o próprio usuário atualiza a sessão (nome novo aparece na navbar)', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    await agent.put('/usuarios/1').type('form').send({
      nome: 'Novo Nome Admin',
      email: 'admin@conectabem.net',
      perfil: 'ADMINISTRADOR',
    });

    const home = await agent.get('/');
    expect(home.status).toBe(200);
    expect(home.text).toContain('Novo Nome Admin');
  });
});

describe('Etapa 13 — Invalidação de token de recuperação pendente', () => {
  it('editar e-mail invalida token de recuperação pendente', async () => {
    const { outbox, limparOutbox } = await import('../../src/utils/mailer.js');
    const { pool } = await import('../helpers/db.js');
    limparOutbox();

    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    await agent.post('/forgot-password').type('form').send({ email: 'colaborador@conectabem.net' });
    expect(outbox).toHaveLength(1);
    const token = outbox[0].html.match(/reset-password\?token=([0-9a-f]{64})/)?.[1];
    expect(token).toBeTruthy();

    await agent.put('/usuarios/2').type('form').send({
      nome: 'Colaborador Teste',
      email: 'novoemail@conectabem.net',
      perfil: 'COLABORADOR',
    });

    const [rows] = await pool.query(
      'SELECT `used_at` FROM `password_reset` WHERE `usuario_id` = 2 AND `used_at` IS NULL',
    );
    expect(rows).toHaveLength(0);
  });

  it('editar senha invalida token de recuperação pendente', async () => {
    const { outbox, limparOutbox } = await import('../../src/utils/mailer.js');
    const { pool } = await import('../helpers/db.js');
    limparOutbox();

    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    await agent.post('/forgot-password').type('form').send({ email: 'colaborador@conectabem.net' });
    expect(outbox).toHaveLength(1);

    await agent.put('/usuarios/2').type('form').send({
      nome: 'Colaborador Teste',
      email: 'colaborador@conectabem.net',
      perfil: 'COLABORADOR',
      senha: 'novaSenha456',
    });

    const [rows] = await pool.query(
      'SELECT `used_at` FROM `password_reset` WHERE `usuario_id` = 2 AND `used_at` IS NULL',
    );
    expect(rows).toHaveLength(0);
  });

  it('desativar usuário invalida token de recuperação pendente', async () => {
    const { outbox, limparOutbox } = await import('../../src/utils/mailer.js');
    const { pool } = await import('../helpers/db.js');
    limparOutbox();

    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    await agent.post('/forgot-password').type('form').send({ email: 'colaborador@conectabem.net' });
    expect(outbox).toHaveLength(1);

    await agent.post('/usuarios/2/ativo').type('form').send({ ativo: '0' });

    const [rows] = await pool.query(
      'SELECT `used_at` FROM `password_reset` WHERE `usuario_id` = 2 AND `used_at` IS NULL',
    );
    expect(rows).toHaveLength(0);
  });

  it('excluir usuário invalida token de recuperação pendente', async () => {
    const { outbox, limparOutbox } = await import('../../src/utils/mailer.js');
    const { pool } = await import('../helpers/db.js');
    limparOutbox();

    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    await agent.post('/forgot-password').type('form').send({ email: 'colaborador@conectabem.net' });
    expect(outbox).toHaveLength(1);

    const delRes = await agent.delete('/usuarios/2');
    expect(delRes.status).toBe(302);

    const [rows] = await pool.query(
      'SELECT `used_at` FROM `password_reset` WHERE `usuario_id` = 2 AND `used_at` IS NULL',
    );
    expect(rows).toHaveLength(0);
  });
});
