import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const voluntario = {
  nome: 'Ana Voluntária',
  cpf: '529.982.247-25',
  telefone: '(18) 99999-1111',
  especialidade: 'Recreação',
  disponibilidade: 'Sábados pela manhã',
};

async function idPorCpf(tabela, cpf) {
  const [rows] = await pool.query(`SELECT id FROM ${tabela} WHERE cpf = ?`, [cpf]);
  return rows[0]?.id;
}

describe('Voluntários — matriz §12.2 (RF_18–21, RF_36)', () => {
  it('COLABORADOR consulta voluntários (GET → 200)', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    await admin.post('/voluntarios').type('form').send(voluntario);

    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab.get('/voluntarios');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Ana Voluntária');
  });

  it('COLABORADOR recebe 403 em POST /voluntarios', async () => {
    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab.post('/voluntarios').type('form').send(voluntario);
    expect(res.status).toBe(403);
  });

  it('COLABORADOR recebe 403 em PUT /voluntarios/:id', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    await admin.post('/voluntarios').type('form').send(voluntario);
    const id = await idPorCpf('voluntario', '52998224725');

    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab
      .put(`/voluntarios/${id}`)
      .type('form')
      .send({ ...voluntario, nome: 'Alterado' });
    expect(res.status).toBe(403);
  });

  it('COLABORADOR recebe 403 em DELETE /voluntarios/:id', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    await admin.post('/voluntarios').type('form').send(voluntario);
    const id = await idPorCpf('voluntario', '52998224725');

    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab.delete(`/voluntarios/${id}`);
    expect(res.status).toBe(403);
  });

  it('ADMINISTRADOR tem acesso total a voluntários (criar/editar/excluir)', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');

    const novo = { ...voluntario, cpf: '111.444.777-35', nome: 'Carlos Voluntário' };
    const criar = await admin.post('/voluntarios').type('form').send(novo);
    expect(criar.status).toBe(302);

    const id = await idPorCpf('voluntario', '11144477735');
    const editar = await admin
      .put(`/voluntarios/${id}`)
      .type('form')
      .send({ ...novo, nome: 'Carlos Editado' });
    expect(editar.status).toBe(302);

    const excluir = await admin.delete(`/voluntarios/${id}`);
    expect(excluir.status).toBe(302);
  });

  it('rejeita CPF duplicado com mensagem amigável', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    await admin.post('/voluntarios').type('form').send(voluntario);

    const res = await admin
      .post('/voluntarios')
      .type('form')
      .send({ ...voluntario, nome: 'Outro Voluntário' });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe um voluntário com este CPF.');
  });
});

describe('Aprovação de voluntário pendente (cadastro público)', () => {
  const pendente = {
    nome: 'João Pendente',
    cpf: '987.654.321-00',
    telefone: '(11) 98888-7777',
    especialidade: 'Apoio',
    disponibilidade: 'Tardes',
    email: 'joao.pendente@conectabem.net',
    senha: 'senhaForte123',
    senha_confirmacao: 'senhaForte123',
  };

  async function criarPendenteECapturarId(dados = pendente) {
    const res = await request(app).post('/cadastro').type('form').send(dados);
    expect(res.status).toBe(302);
    const [rows] = await pool.query(
      'SELECT v.id, v.usuario_id, v.cpf, v.ativo, u.id as u_id, u.email, u.status as usuario_status, u.ativo as usuario_ativo FROM voluntario v JOIN usuario u ON u.id = v.usuario_id WHERE v.cpf = ?',
      [dados.cpf.replace(/\D/g, '')],
    );
    return rows[0];
  }

  it('ADMIN aprova voluntário PENDENTE → usuario.status=ATIVO, usuario.ativo=1, voluntario.ativo=1; login passa a funcionar', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const v = await criarPendenteECapturarId();

    expect(v.usuario_status).toBe('PENDENTE');
    expect(v.usuario_ativo).toBe(0);
    expect(v.ativo).toBe(0);

    // Login do pendente deve falhar antes da aprovação
    const antes = await request(app)
      .post('/login')
      .type('form')
      .send({ email: v.email, senha: pendente.senha });
    expect(antes.status).toBe(403);
    expect(antes.text).toContain('aguardando aprovação');

    // Admin aprova
    const aprovar = await admin.post(`/voluntarios/${v.id}/aprovar`);
    expect(aprovar.status).toBe(302);

    // Verifica estado no banco
    const [depois] = await pool.query(
      'SELECT v.ativo, u.status, u.ativo FROM voluntario v JOIN usuario u ON u.id = v.usuario_id WHERE v.id = ?',
      [v.id],
    );
    expect(depois[0].ativo).toBe(1);
    expect(depois[0].status).toBe('ATIVO');
    expect(depois[0].ativo).toBe(1);

    // Login agora deve funcionar
    const login = await request(app)
      .post('/login')
      .type('form')
      .send({ email: v.email, senha: pendente.senha });
    expect(login.status).toBe(302);
    expect(login.headers.location).toBe('/');
  });

  it('COLABORADOR tenta aprovar → 403 e nada muda no banco', async () => {
    const v = await criarPendenteECapturarId({
      ...pendente,
      cpf: '111.222.333-96',
      email: 'pendente2@conectabem.net',
    });

    const colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
    const res = await colab.post(`/voluntarios/${v.id}/aprovar`);
    expect(res.status).toBe(403);

    const [depois] = await pool.query(
      'SELECT v.ativo, u.status, u.ativo FROM voluntario v JOIN usuario u ON u.id = v.usuario_id WHERE v.id = ?',
      [v.id],
    );
    expect(depois[0].ativo).toBe(0);
    expect(depois[0].status).toBe('PENDENTE');
    expect(depois[0].ativo).toBe(0);
  });
});

describe('Recusa de voluntário pendente (exclusão lógica)', () => {
  const pendente = {
    nome: 'Maria Recusada',
    cpf: '100.000.000-19',
    telefone: '(21) 97777-6666',
    especialidade: 'Logística',
    disponibilidade: 'Noites',
    email: 'maria.recusada@conectabem.net',
    senha: 'senhaForte123',
    senha_confirmacao: 'senhaForte123',
  };

  async function criarPendenteECapturarId(dados = pendente) {
    const res = await request(app).post('/cadastro').type('form').send(dados);
    expect(res.status).toBe(302);
    const [rows] = await pool.query(
      'SELECT v.id, v.usuario_id, v.cpf, v.ativo, u.id as u_id, u.email, u.status as usuario_status, u.ativo as usuario_ativo, u.deleted_at as usuario_deleted_at FROM voluntario v JOIN usuario u ON u.id = v.usuario_id WHERE v.cpf = ?',
      [dados.cpf.replace(/\D/g, '')],
    );
    return rows[0];
  }

  it('ADMIN recusa voluntário PENDENTE → voluntário e usuario com exclusão lógica (deleted_at), login falha, tokens de recuperação invalidados', async () => {
    const admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const v = await criarPendenteECapturarId();

    expect(v.usuario_deleted_at).toBeNull();
    // Cria um token de recuperação pendente
    await pool.query(
      'INSERT INTO `password_reset` (`usuario_id`, `token_hash`, `expires_at`) VALUES (?, SHA2(?, 256), DATE_ADD(NOW(), INTERVAL 30 MINUTE))',
      [v.usuario_id, 'token-teste-123'],
    );
    const [tokensAntes] = await pool.query(
      'SELECT * FROM `password_reset` WHERE `usuario_id` = ? AND `used_at` IS NULL',
      [v.usuario_id],
    );
    expect(tokensAntes.length).toBeGreaterThan(0);

    // Admin recusa (DELETE)
    const recusar = await admin.delete(`/voluntarios/${v.id}?_method=DELETE`);
    expect(recusar.status).toBe(302);

    // Verifica exclusão lógica no voluntário
    const [volDepois] = await pool.query(
      'SELECT `deleted_at`, `ativo` FROM `voluntario` WHERE `id` = ?',
      [v.id],
    );
    expect(volDepois[0].deleted_at).not.toBeNull();
    expect(volDepois[0].ativo).toBe(0);

    // Verifica exclusão lógica no usuário
    const [userDepois] = await pool.query(
      'SELECT `deleted_at`, `status`, `ativo` FROM `usuario` WHERE `id` = ?',
      [v.usuario_id],
    );
    expect(userDepois[0].deleted_at).not.toBeNull();
    expect(userDepois[0].status).toBe('INATIVO');
    expect(userDepois[0].ativo).toBe(0);

    // Login deve falhar
    const login = await request(app)
      .post('/login')
      .type('form')
      .send({ email: v.email, senha: pendente.senha });
    expect(login.status).toBe(401);
    expect(login.text).toContain('E-mail ou senha inválidos');

    // Tokens de recuperação devem estar invalidados
    const [tokensDepois] = await pool.query(
      'SELECT * FROM `password_reset` WHERE `usuario_id` = ? AND `used_at` IS NULL',
      [v.usuario_id],
    );
    expect(tokensDepois.length).toBe(0);
  });
});
