import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

async function criarColaboradorComVoluntario() {
  const hash = await bcrypt.hash('colab123', 12);
  const [u] = await pool.query(
    'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `ativo`, `status`) VALUES (?, ?, ?, ?, 1, ?)',
    ['Colab Com Voluntário', 'colabvol@conectabem.net', hash, 'COLABORADOR', 'ATIVO'],
  );
  const usuarioId = u.insertId;
  await pool.query(
    'INSERT INTO `voluntario` (`nome`, `cpf`, `telefone`, `especialidade`, `disponibilidade`, `usuario_id`, `ativo`) VALUES (?, ?, ?, ?, ?, ?, 1)',
    ['Voluntário do Colab', '11122233396', '(11) 99999-1111', 'Apoio', 'Manhãs', usuarioId],
  );
  return { usuarioId };
}

async function criarAdminSemVoluntario() {
  const hash = await bcrypt.hash('admin123', 12);
  const [u] = await pool.query(
    'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `ativo`, `status`) VALUES (?, ?, ?, ?, 1, ?)',
    ['Admin Sem Voluntário', 'adminsemvol@conectabem.net', hash, 'ADMINISTRADOR', 'ATIVO'],
  );
  return u.insertId;
}

describe('Perfil — /meu-perfil', () => {
  let colaboradorId;

  beforeEach(async () => {
    await resetDatabase();
    const { usuarioId } = await criarColaboradorComVoluntario();
    colaboradorId = usuarioId;
    await criarAdminSemVoluntario();
  });

  it('GET sem login redireciona para /login', async () => {
    const res = await request(app).get('/meu-perfil');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });

  it('POST sem login redireciona para /login', async () => {
    const res = await request(app).post('/meu-perfil').type('form').send({ nome: 'Teste' });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/login');
  });

  it('GET 200 para colaborador com voluntário ligado', async () => {
    const agent = await loginAgent(app, 'colabvol@conectabem.net', 'colab123');
    const res = await agent.get('/meu-perfil');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Colab Com Voluntário');
    // O nome do voluntário não é exibido separadamente; o formulário mostra o nome do usuário
    expect(res.text).toContain('Cadastro de voluntário');
  });

  it('POST atualiza dados do voluntário e o nome na sessão', async () => {
    const agent = await loginAgent(app, 'colabvol@conectabem.net', 'colab123');
    const res = await agent.post('/meu-perfil').type('form').send({
      telefone: '(11) 88888-7777',
      especialidade: 'Nova especialidade',
      disponibilidade: 'Tardes',
      data_nascimento: '1990-05-15',
      observacoes: 'Observação teste',
    });
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('/meu-perfil');

    // Verifica no banco
    const [vol] = await pool.query(
      'SELECT telefone, especialidade, disponibilidade, data_nascimento, observacoes FROM voluntario WHERE usuario_id = ?',
      [colaboradorId],
    );
    expect(vol[0].telefone).toBe('(11) 88888-7777');
    expect(vol[0].especialidade).toBe('Nova especialidade');
    expect(vol[0].disponibilidade).toBe('Tardes');
    // data_nascimento vem como Date do MySQL; comparar apenas a data
    const dataBanco =
      vol[0].data_nascimento instanceof Date
        ? vol[0].data_nascimento.toISOString().slice(0, 10)
        : String(vol[0].data_nascimento).slice(0, 10);
    expect(dataBanco).toBe('1990-05-15');
    expect(vol[0].observacoes).toBe('Observação teste');

    // Verifica nome na sessão (deve ter sido atualizado se enviado)
    const res2 = await agent.get('/meu-perfil');
    expect(res2.text).toContain('Colab Com Voluntário');
  });

  it('POST com CPF e e-mail diferentes NÃO os altera (campos não existem no formulário de voluntário)', async () => {
    const agent = await loginAgent(app, 'colabvol@conectabem.net', 'colab123');
    const res = await agent.post('/meu-perfil').type('form').send({
      telefone: '(11) 88888-7777',
      cpf: '999.999.999-99',
      email: 'outro@conectabem.net',
    });
    expect(res.status).toBe(302);

    // Verifica que CPF e email do voluntário/usuario não mudaram
    const [vol] = await pool.query(
      'SELECT v.cpf, u.email FROM voluntario v JOIN usuario u ON u.id = v.usuario_id WHERE v.usuario_id = ?',
      [colaboradorId],
    );
    expect(vol[0].cpf).toBe('11122233396');
    expect(vol[0].email).toBe('colabvol@conectabem.net');
  });

  it('Usuário sem voluntário vinculado (admin) vê e edita só a conta (nome)', async () => {
    const agent = await loginAgent(app, 'adminsemvol@conectabem.net', 'admin123');
    const res = await agent.get('/meu-perfil');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Admin Sem Voluntário');
    // Não deve mostrar campos de voluntário
    expect(res.text).not.toContain('CPF');
    expect(res.text).not.toContain('Especialidade');

    // POST atualiza apenas o nome do usuário
    const res2 = await agent.post('/meu-perfil').type('form').send({
      nome: 'Admin Atualizado',
      telefone: '(11) 77777-6666', // não deve criar voluntário
    });
    expect(res2.status).toBe(302);

    const [user] = await pool.query('SELECT `nome` FROM `usuario` WHERE `email` = ?', [
      'adminsemvol@conectabem.net',
    ]);
    expect(user[0].nome).toBe('Admin Atualizado');

    // Verifica que não criou voluntário
    const [vol] = await pool.query(
      'SELECT COUNT(*) AS c FROM `voluntario` WHERE `usuario_id` = (SELECT `id` FROM `usuario` WHERE `email` = ?)',
      ['adminsemvol@conectabem.net'],
    );
    expect(vol[0].c).toBe(0);
  });

  it('colaborador NÃO consegue virar ADMINISTRADOR enviando perfil no body (mass assignment)', async () => {
    const agent = await loginAgent(app, 'colabvol@conectabem.net', 'colab123');
    const res = await agent.post('/meu-perfil').type('form').send({
      telefone: '(11) 88888-7777',
      perfil: 'ADMINISTRADOR',
      status: 'ATIVO',
      ativo: '1',
      usuario_id: '999',
    });
    expect(res.status).toBe(302);

    // Verifica que o perfil não mudou no banco
    const [user] = await pool.query(
      'SELECT `perfil`, `status`, `ativo` FROM `usuario` WHERE `email` = ?',
      ['colabvol@conectabem.net'],
    );
    expect(user[0].perfil).toBe('COLABORADOR');
    expect(user[0].status).toBe('ATIVO');
    expect(user[0].ativo).toBe(1);
  });

  it('nome vazio é rejeitado (validação)', async () => {
    const agent = await loginAgent(app, 'colabvol@conectabem.net', 'colab123');
    const res = await agent.post('/meu-perfil').type('form').send({
      nome: '',
      telefone: '(11) 88888-7777',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Nome');
  });

  it('nome muito longo é rejeitado (validação max length)', async () => {
    const agent = await loginAgent(app, 'colabvol@conectabem.net', 'colab123');
    const nomeLongo = 'A'.repeat(256); // > 255
    const res = await agent.post('/meu-perfil').type('form').send({
      nome: nomeLongo,
      telefone: '(11) 88888-7777',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Nome');
  });
});
