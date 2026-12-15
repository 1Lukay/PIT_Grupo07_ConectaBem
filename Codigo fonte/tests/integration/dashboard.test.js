// dashboard.test.js — UC14: painel de controle com a base de teste.
import { beforeAll, afterAll, beforeEach, describe, it, expect } from 'vitest';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase, criarItem, pool } from '../helpers/db.js';
import { loginAgent } from '../helpers/auth.js';

let admin;
let colaborador;

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  admin = await loginAgent(app, 'admin@conectabem.net', 'admin123');
  colaborador = await loginAgent(app, 'colaborador@conectabem.net', 'colab123');
});

describe('UC14 — Visualizar Dashboard (RF_29/RF_S05)', () => {
  it('base vazia exibe indicadores zerados com mensagem orientativa (sem erro)', async () => {
    const res = await colaborador.get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Painel de controle');
    expect(res.text).toContain('Ainda não há dados cadastrados');
    expect(res.text).toContain('Nenhuma campanha planejada');
  });

  it('o painel é acessível aos dois perfis (matriz §12.2 — RF_S05 X/X)', async () => {
    expect((await admin.get('/')).status).toBe(200);
    expect((await colaborador.get('/')).status).toBe(200);
  });

  it('admin vê o conteúdo atual do dashboard e os atalhos exclusivos', async () => {
    const res = await admin.get('/');
    expect(res.status).toBe(200);
    [
      'Painel de controle',
      'Beneficiários ativos',
      'Doações no mês',
      'Voluntários ativos',
      'Estoque abaixo do mínimo',
      'Próximas campanhas',
      'Acesso rápido',
    ].forEach((texto) => expect(res.text).toContain(texto));

    ['/campanhas', '/usuarios', '/certificados'].forEach((href) =>
      expect(res.text).toContain(`href="${href}"`),
    );
    expect(res.text).toContain('Criar campanha');
    expect(res.text).toContain('Cadastrar usuário');
    expect(res.text).toContain('Ver certificados');
  });

  it('colaborador vê os atalhos comuns sem os exclusivos do admin', async () => {
    const res = await colaborador.get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Acesso rápido');

    [
      '/beneficiarios',
      '/doadores',
      '/doacoes',
      '/estoque',
      '/voluntarios',
      '/cursos',
      '/relatorios',
    ].forEach((href) => expect(res.text).toContain(`href="${href}"`));
    ['/campanhas', '/usuarios', '/certificados'].forEach((href) =>
      expect(res.text).not.toContain(`href="${href}"`),
    );
    expect(res.text).not.toContain('Criar campanha');
    expect(res.text).not.toContain('Cadastrar usuário');
    expect(res.text).not.toContain('Ver certificados');
  });

  it('com dados semeados, os indicadores refletem os totais', async () => {
    await pool.query(
      `INSERT INTO beneficiario (nome, cpf, ativo) VALUES
        ('Maria da Silva', '11144477735', 1),
        ('João Santos', '93541134780', 1)`,
    );
    await pool.query(
      `INSERT INTO voluntario (nome, cpf, ativo) VALUES ('Voluntária Um', '52998224725', 1)`,
    );
    await pool.query(
      `INSERT INTO doador (tipo_doador, nome, documento, ativo) VALUES ('PF', 'Doador teste', '12345678901', 1)`,
    );
    const [[doador]] = await pool.query('SELECT id FROM doador LIMIT 1');
    // Sprint 8: não há mais item genérico semeado; cria-se o item explicitamente.
    const itemAliId = await criarItem('Arroz 5kg', 'ALIMENTOS', 'KG');
    await pool.query(
      'INSERT INTO doacao (doador_id, item_id, tipo_doacao, quantidade, data_doacao) VALUES (?, ?, ?, ?, CURDATE())',
      [doador.id, itemAliId, 'ALIMENTOS', 5],
    );
    await pool.query(
      `INSERT INTO campanha (titulo, descricao, data_inicio, data_fim, status) VALUES
        ('Próxima campanha', 'Teste', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'ATIVA')`,
    );
    // Estoque abaixo do mínimo por ITEM: doação de 5 < mínimo 10 → alerta aparece.
    await pool.query('UPDATE estoque SET quantidade = 5, estoque_minimo = 10 WHERE item_id = ?', [
      itemAliId,
    ]);

    const res = await admin.get('/');
    expect(res.status).toBe(200);
    // 2 beneficiários ativos, 1 voluntário ativo, 1 doação no mês.
    expect(res.text).toMatch(/Beneficiários ativos[\s\S]*?display-6 fw-bold">2</);
    expect(res.text).toMatch(/Doações no mês[\s\S]*?display-6 fw-bold">1</);
    expect(res.text).toMatch(/Voluntários ativos[\s\S]*?display-6 fw-bold">1</);
    // 1 item abaixo do mínimo (Arroz 5kg: 5 < 10) com destaque
    // e lista de campanhas.
    expect(res.text).toMatch(/Estoque abaixo do mínimo[\s\S]*?display-6 fw-bold">1</);
    expect(res.text).toContain('Arroz 5kg');
    expect(res.text).toContain('Próxima campanha');
  });
});
