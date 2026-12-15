import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const doadorPf = {
  nome: 'João Doador',
  tipo_doador: 'PF',
  documento: '529.982.247-25',
  telefone: '(18) 99999-0000',
  endereco: 'Rua B, 2',
};

let colab;
let admin;

beforeEach(async () => {
  await resetDatabase();
  colab = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
  admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
});

async function idDoadorPorDocumento(documento) {
  const [rows] = await pool.query('SELECT id FROM doador WHERE documento = ?', [documento]);
  return rows[0]?.id;
}

describe('Doadores — regra intermediária de permissão (RF_09–12, §12.2)', () => {
  it('COLABORADOR cadastra e consulta doador', async () => {
    const res = await colab.post('/doadores').type('form').send(doadorPf);
    expect(res.status).toBe(302);

    const lista = await colab.get('/doadores');
    expect(lista.status).toBe(200);
    expect(lista.text).toContain('João Doador');
  });

  it('COLABORADOR recebe 403 ao editar doador (PUT)', async () => {
    await admin.post('/doadores').type('form').send(doadorPf);
    const id = await idDoadorPorDocumento('52998224725');

    const res = await colab
      .put(`/doadores/${id}`)
      .type('form')
      .send({ ...doadorPf, nome: 'Alterado pelo colaborador' });
    expect(res.status).toBe(403);
  });

  it('COLABORADOR recebe 403 ao excluir doador (DELETE)', async () => {
    await admin.post('/doadores').type('form').send(doadorPf);
    const id = await idDoadorPorDocumento('52998224725');

    const res = await colab.delete(`/doadores/${id}`);
    expect(res.status).toBe(403);
  });

  it('ADMINISTRADOR edita doador (PUT)', async () => {
    await admin.post('/doadores').type('form').send(doadorPf);
    const id = await idDoadorPorDocumento('52998224725');

    const res = await admin
      .put(`/doadores/${id}`)
      .type('form')
      .send({ ...doadorPf, nome: 'João Atualizado' });
    expect(res.status).toBe(302);

    const lista = await admin.get('/doadores');
    expect(lista.text).toContain('João Atualizado');
  });

  it('rejeita documento duplicado com mensagem amigável', async () => {
    await colab.post('/doadores').type('form').send(doadorPf);

    const res = await colab
      .post('/doadores')
      .type('form')
      .send({
        ...doadorPf,
        nome: 'Outro Doador',
      });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Já existe um doador com este CPF/CNPJ.');
  });
});

describe('Doadores — histórico de doações por doador (RF_10)', () => {
  async function doar(agent, doadorId, dados) {
    const res = await agent
      .post('/doacoes')
      .type('form')
      .send({ doador_id: String(doadorId), unidade: 'UN', ...dados });
    expect(res.status).toBe(302);
  }

  it('mostra as doações do doador com resumo por tipo, sem misturar outros doadores', async () => {
    await colab.post('/doadores').type('form').send(doadorPf);
    await colab
      .post('/doadores')
      .type('form')
      .send({ ...doadorPf, nome: 'Maria Outra', documento: '111.444.777-35' });
    const id = await idDoadorPorDocumento('52998224725');
    const outroId = await idDoadorPorDocumento('11144477735');

    await doar(colab, id, {
      nome_item: 'Arroz 5kg',
      tipo_doacao: 'ALIMENTOS',
      quantidade: '10',
      data_doacao: '2026-09-01',
    });
    await doar(colab, id, {
      nome_item: 'Agasalho',
      tipo_doacao: 'ROUPAS',
      quantidade: '3',
      data_doacao: '2026-09-15',
    });
    await doar(colab, outroId, {
      nome_item: 'Feijão 1kg',
      tipo_doacao: 'ALIMENTOS',
      quantidade: '7',
      data_doacao: '2026-09-10',
    });

    const res = await colab.get(`/doadores/${id}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('João Doador');
    expect(res.text).toContain('Arroz 5kg');
    expect(res.text).toContain('Agasalho');
    expect(res.text).not.toContain('Feijão 1kg');
    expect(res.text).toContain('15/09/2026'); // última doação
    expect(res.text).toContain('Colaborador Teste'); // quem registrou
  });

  it('doador sem doações mostra mensagem orientativa', async () => {
    await colab.post('/doadores').type('form').send(doadorPf);
    const id = await idDoadorPorDocumento('52998224725');
    const res = await colab.get(`/doadores/${id}`);
    expect(res.status).toBe(200);
    expect(res.text).toContain('Nenhuma doação registrada para este doador.');
  });

  it('id inválido, inexistente ou de doador excluído → 404', async () => {
    await admin.post('/doadores').type('form').send(doadorPf);
    const id = await idDoadorPorDocumento('52998224725');
    await admin.delete(`/doadores/${id}`);
    for (const url of ['/doadores/abc', '/doadores/999999', `/doadores/${id}`]) {
      const res = await colab.get(url);
      expect(res.status).toBe(404);
    }
  });

  it('a lista de doadores leva ao histórico', async () => {
    await colab.post('/doadores').type('form').send(doadorPf);
    const id = await idDoadorPorDocumento('52998224725');
    const lista = await colab.get('/doadores');
    expect(lista.text).toContain(`href="/doadores/${id}"`);
  });
});
