import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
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

describe('data_nascimento — validação e não exposição em relatórios', () => {
  let adminAgent;

  beforeEach(async () => {
    await resetDatabase();
    adminAgent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
  });

  it('validação de data futura existe: POST /voluntarios com data_nascimento futura retorna 400', async () => {
    const amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    const dataFutura = amanha.toISOString().split('T')[0];

    const res = await adminAgent.post('/voluntarios').type('form').send({
      nome: 'Voluntário Futuro',
      cpf: '111.222.333-96',
      telefone: '(11) 99999-8888',
      especialidade: 'Teste',
      disponibilidade: 'Manhãs',
      data_nascimento: dataFutura,
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Data de nascimento não pode ser futura');
  });

  it('cadastro público com data_nascimento futura retorna erro', async () => {
    const amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    const dataFutura = amanha.toISOString().split('T')[0];

    const res = await request(app).post('/cadastro').type('form').send({
      nome: 'Voluntário Público',
      cpf: '999.000.000-05',
      telefone: '(11) 99999-7777',
      especialidade: 'Teste',
      disponibilidade: 'Manhãs',
      data_nascimento: dataFutura,
      email: 'publico@conectabem.net',
      senha: 'senhaForte123',
      senha_confirmacao: 'senhaForte123',
    });
    expect(res.status).toBe(400);
    expect(res.text).toContain('Data de nascimento não pode ser futura');
  });

  it('data_nascimento NÃO aparece no HTML da listagem de voluntários', async () => {
    await adminAgent.post('/voluntarios').type('form').send({
      nome: 'Voluntário Com Data',
      cpf: '555.000.000-80',
      telefone: '(11) 99999-6666',
      especialidade: 'Teste',
      disponibilidade: 'Manhãs',
      data_nascimento: '1990-05-15',
    });

    const res = await adminAgent.get('/voluntarios');
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('1990-05-15');
    expect(res.text).not.toContain('15/05/1990');
    expect(res.text).not.toContain('data_nascimento');
  });

  it('data_nascimento NÃO aparece no HTML do detalhe do voluntário', async () => {
    await adminAgent.post('/voluntarios').type('form').send({
      nome: 'Voluntário Detalhe',
      cpf: '444.000.000-28',
      telefone: '(11) 99999-5555',
      especialidade: 'Teste',
      disponibilidade: 'Manhãs',
      data_nascimento: '1985-10-20',
    });

    const [rows] = await pool.query('SELECT id FROM voluntario WHERE cpf = ?', ['44400000028']);
    expect(rows.length).toBeGreaterThan(0);
    const res = await adminAgent.get(`/voluntarios/${rows[0].id}`);
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('1985-10-20');
    expect(res.text).not.toContain('20/10/1985');
    expect(res.text).not.toContain('data_nascimento');
  });

  it('data_nascimento NÃO aparece em relatórios (RF_26–28)', async () => {
    // Cria dados para relatórios
    await adminAgent.post('/voluntarios').type('form').send({
      nome: 'Voluntário Relatório',
      cpf: '333.000.000-76',
      telefone: '(11) 99999-4444',
      especialidade: 'Teste',
      disponibilidade: 'Manhãs',
      data_nascimento: '1992-03-10',
    });

    // Testa relatório de doações (RF_26)
    const resDoacoes = await adminAgent.get('/relatorios/doacoes?inicio=2024-01-01&fim=2024-12-31');
    expect(resDoacoes.status).toBe(200);
    expect(resDoacoes.text).not.toContain('1992-03-10');
    expect(resDoacoes.text).not.toContain('10/03/1992');
    expect(resDoacoes.text).not.toContain('data_nascimento');

    // Testa relatório de atendimentos (RF_27)
    const resAtendimentos = await adminAgent.get(
      '/relatorios/atendimentos?inicio=2024-01-01&fim=2024-12-31',
    );
    expect(resAtendimentos.status).toBe(200);
    expect(resAtendimentos.text).not.toContain('1992-03-10');
    expect(resAtendimentos.text).not.toContain('10/03/1992');
    expect(resAtendimentos.text).not.toContain('data_nascimento');

    // Testa relatório de campanhas (RF_28)
    const resCampanhas = await adminAgent.get(
      '/relatorios/campanhas?inicio=2024-01-01&fim=2024-12-31',
    );
    expect(resCampanhas.status).toBe(200);
    expect(resCampanhas.text).not.toContain('1992-03-10');
    expect(resCampanhas.text).not.toContain('10/03/1992');
    expect(resCampanhas.text).not.toContain('data_nascimento');
  });

  it('data_nascimento NÃO aparece em exports (xlsx/pdf) dos relatórios', async () => {
    await adminAgent.post('/voluntarios').type('form').send({
      nome: 'Voluntário Export',
      cpf: '222.000.000-14',
      telefone: '(11) 99999-3333',
      especialidade: 'Teste',
      disponibilidade: 'Manhãs',
      data_nascimento: '1988-07-25',
    });

    // Testa exportação XLSX de doações
    const resXlsxDoacoes = await adminAgent.get(
      '/relatorios/doacoes?inicio=2024-01-01&fim=2024-12-31&formato=xlsx',
    );
    expect([200, 302].includes(resXlsxDoacoes.status)).toBe(true);
    if (resXlsxDoacoes.status === 200) {
      const content = resXlsxDoacoes.text || '';
      expect(content).not.toContain('1988-07-25');
      expect(content).not.toContain('25/07/1988');
      expect(content).not.toContain('data_nascimento');
    }

    // Testa exportação XLSX de atendimentos
    const resXlsxAtend = await adminAgent.get(
      '/relatorios/atendimentos?inicio=2024-01-01&fim=2024-12-31&formato=xlsx',
    );
    expect([200, 302].includes(resXlsxAtend.status)).toBe(true);
    if (resXlsxAtend.status === 200) {
      const content = resXlsxAtend.text || '';
      expect(content).not.toContain('1988-07-25');
      expect(content).not.toContain('25/07/1988');
      expect(content).not.toContain('data_nascimento');
    }

    // Testa exportação XLSX de campanhas
    const resXlsxCamp = await adminAgent.get(
      '/relatorios/campanhas?inicio=2024-01-01&fim=2024-12-31&formato=xlsx',
    );
    expect([200, 302].includes(resXlsxCamp.status)).toBe(true);
    if (resXlsxCamp.status === 200) {
      const content = resXlsxCamp.text || '';
      expect(content).not.toContain('1988-07-25');
      expect(content).not.toContain('25/07/1988');
      expect(content).not.toContain('data_nascimento');
    }
  });
});
