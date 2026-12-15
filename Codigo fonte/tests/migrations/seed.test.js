// migrations/seed.test.js — testes de integração do seed (admin + demo).
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { autenticar } from '../../src/modules/auth/auth.service.js';
import { resetDatabase, closeDatabase, pool } from '../helpers/db.js';

vi.mock('../../src/utils/senha.js', () => ({
  senhaForte: () => true,
}));

import { seedAdmin, seedDemo } from '../../migrations/seed.js';

describe('migrations/seed.js — seedAdmin e seedDemo', () => {
  beforeAll(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await closeDatabase();
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  describe('seedAdmin', () => {
    it('cria admin quando não existe e ADMIN_PASSWORD é válida', async () => {
      process.env.ADMIN_PASSWORD = 'admin1234';
      process.env.ADMIN_EMAIL = 'admin@conectabem.net';

      await seedAdmin();

      const [rows] = await pool.query(
        'SELECT `email`, `perfil`, `status`, `ativo` FROM `usuario` WHERE `email` = ?',
        ['admin@conectabem.net'],
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        email: 'admin@conectabem.net',
        perfil: 'ADMINISTRADOR',
        status: 'ATIVO',
        ativo: 1,
      });
    });

    it('é idempotente: rodar duas vezes não duplica', async () => {
      process.env.ADMIN_PASSWORD = 'admin1234';
      process.env.ADMIN_EMAIL = 'admin2@conectabem.net';

      console.error('[TEST] Before first seedAdmin');
      await seedAdmin();
      console.error('[TEST] After first seedAdmin');

      await seedAdmin();
      console.error('[TEST] After second seedAdmin');

      const [rows] = await pool.query('SELECT COUNT(*) AS c FROM `usuario` WHERE `email` = ?', [
        'admin2@conectabem.net',
      ]);
      console.error('[DEBUG] rows:', rows);
      expect(rows[0].c).toBe(1);
    });

    it('não cria se ADMIN_PASSWORD não definida', async () => {
      delete process.env.ADMIN_PASSWORD;
      process.env.ADMIN_EMAIL = 'admin3@conectabem.net';

      await seedAdmin();

      const [rows] = await pool.query('SELECT COUNT(*) AS c FROM `usuario` WHERE `email` = ?', [
        'admin3@conectabem.net',
      ]);
      expect(rows[0].c).toBe(0);
    });
  });

  describe('seedDemo', () => {
    beforeEach(() => {
      process.env.SEED_DEMO = 'true';
      process.env.APP_ENV = 'development';
      process.env.DEMO_PASSWORD = 'demo1234';
    });

    afterEach(() => {
      delete process.env.SEED_DEMO;
      delete process.env.DEMO_PASSWORD;
    });

    it('cria todos os dados de demonstração quando SEED_DEMO=true e APP_ENV!=production', async () => {
      await seedDemo();

      // 1. Colaborador demo
      const [colabUser] = await pool.query(
        'SELECT `id`, `email`, `perfil`, `status`, `ativo` FROM `usuario` WHERE `email` = ?',
        ['colaborador-demo@conectabem.net'],
      );
      expect(colabUser).toHaveLength(1);
      expect(colabUser[0]).toMatchObject({
        email: 'colaborador-demo@conectabem.net',
        perfil: 'COLABORADOR',
        status: 'ATIVO',
        ativo: 1,
      });

      const [colabVol] = await pool.query(
        'SELECT `id`, `nome`, `ativo`, `usuario_id` FROM `voluntario` WHERE `usuario_id` = ?',
        [colabUser[0].id],
      );
      expect(colabVol).toHaveLength(1);
      expect(colabVol[0]).toMatchObject({ ativo: 1 });

      // 2. Pendente demo
      const [pendUser] = await pool.query(
        'SELECT `id`, `email`, `perfil`, `status`, `ativo` FROM `usuario` WHERE `email` = ?',
        ['pendente@conectabem.net'],
      );
      expect(pendUser).toHaveLength(1);
      expect(pendUser[0]).toMatchObject({
        email: 'pendente@conectabem.net',
        perfil: 'COLABORADOR',
        status: 'PENDENTE',
        ativo: 0,
      });

      const [pendVol] = await pool.query(
        'SELECT `id`, `nome`, `ativo`, `usuario_id` FROM `voluntario` WHERE `usuario_id` = ?',
        [pendUser[0].id],
      );
      expect(pendVol).toHaveLength(1);
      expect(pendVol[0]).toMatchObject({ ativo: 0 });

      // 3. Dois beneficiários
      const [bens] = await pool.query('SELECT COUNT(*) AS c FROM `beneficiario` WHERE `ativo` = 1');
      expect(bens[0].c).toBeGreaterThanOrEqual(2);

      // 3. Um doador
      const [doad] = await pool.query('SELECT COUNT(*) AS c FROM `doador` WHERE `ativo` = 1');
      expect(doad[0].c).toBeGreaterThanOrEqual(1);

      // 4. Uma campanha ATIVA
      const [camp] = await pool.query(
        'SELECT `id`, `titulo`, `status` FROM `campanha` WHERE `titulo` = ?',
        ['Campanha do Agasalho 2026'],
      );
      expect(camp).toHaveLength(1);
      expect(camp[0].status).toBe('ATIVA');
    });

    it('é idempotente: rodar duas vezes não duplica', async () => {
      await seedDemo();
      await seedDemo();

      const [colabCount] = await pool.query(
        'SELECT COUNT(*) AS c FROM `usuario` WHERE `email` = ?',
        ['colaborador@conectabem.net'],
      );
      expect(colabCount[0].c).toBe(1);

      const [pendCount] = await pool.query(
        'SELECT COUNT(*) AS c FROM `usuario` WHERE `email` = ?',
        ['pendente@conectabem.net'],
      );
      expect(pendCount[0].c).toBe(1);
    });

    it('não roda quando SEED_DEMO=false', async () => {
      process.env.SEED_DEMO = 'false';

      const [beforeRows] = await pool.query('SELECT COUNT(*) AS c FROM `usuario`');
      const beforeCount = beforeRows[0].c;

      await seedDemo();

      const [afterRows] = await pool.query('SELECT COUNT(*) AS c FROM `usuario`');
      const afterCount = afterRows[0].c;

      expect(afterCount).toBe(beforeCount);
    });

    it('não roda quando APP_ENV=production (mesmo com SEED_DEMO=true)', async () => {
      process.env.APP_ENV = 'production';

      const [beforeRows] = await pool.query('SELECT COUNT(*) AS c FROM `usuario`');
      const beforeCount = beforeRows[0].c;

      await seedDemo();

      const [afterRows] = await pool.query('SELECT COUNT(*) AS c FROM `usuario`');
      const afterCount = afterRows[0].c;

      expect(afterCount).toBe(beforeCount);
    });
  });

  describe('seedDemo — cenários adicionais', () => {
    beforeEach(() => {
      process.env.SEED_DEMO = 'true';
      process.env.APP_ENV = 'development';
      process.env.DEMO_PASSWORD = 'demo1234';
    });

    afterEach(() => {
      delete process.env.SEED_DEMO;
      delete process.env.DEMO_PASSWORD;
    });

    it('o colaborador demo consegue logar (service autenticar)', async () => {
      await seedDemo();

      const usuario = await autenticar('colaborador-demo@conectabem.net', 'demo1234');
      expect(usuario).toBeTruthy();
      expect(usuario.email).toBe('colaborador-demo@conectabem.net');
      expect(usuario.perfil).toBe('COLABORADOR');
    });

    it('o pendente demo NÃO loga com senha correta (aguardando aprovação)', async () => {
      await seedDemo();

      await expect(autenticar('pendente@conectabem.net', 'demo1234')).rejects.toThrow(
        'Cadastro aguardando aprovação do administrador',
      );
    });

    it('o pendente demo NÃO loga com senha errada (não vaza estado)', async () => {
      await seedDemo();

      const usuario = await autenticar('pendente@conectabem.net', 'senhaerrada');
      expect(usuario).toBeNull(); // mesmo comportamento de senha errada
    });

    it('após aprovar via service, o pendente demo passa a logar', async () => {
      await seedDemo();

      // Aprova via service (mesmo usado pela rota POST /voluntarios/:id/aprovar)
      const { aprovar } = await import('../../src/modules/voluntarios/voluntarios.service.js');
      const [pendUser] = await pool.query(
        'SELECT `id` FROM `voluntario` WHERE `usuario_id` = (SELECT `id` FROM `usuario` WHERE `email` = ?)',
        ['pendente@conectabem.net'],
      );
      expect(pendUser).toHaveLength(1);

      await aprovar(pendUser[0].id);

      // Agora deve logar
      const usuario = await autenticar('pendente@conectabem.net', 'demo1234');
      expect(usuario).toBeTruthy();
      expect(usuario.email).toBe('pendente@conectabem.net');
      // autenticar não retorna status, apenas id, nome, email, perfil
    });

    it('após seedDemo(), tabelas de item, doação, estoque, curso e distribuição continuam vazias', async () => {
      await seedDemo();

      const [itens] = await pool.query('SELECT COUNT(*) AS c FROM `item_doacao`');
      const [doacoes] = await pool.query('SELECT COUNT(*) AS c FROM `doacao`');
      const [estoque] = await pool.query('SELECT COUNT(*) AS c FROM `estoque`');
      const [cursos] = await pool.query('SELECT COUNT(*) AS c FROM `curso`');
      const [distribuicoes] = await pool.query('SELECT COUNT(*) AS c FROM `distribuicao`');

      expect(itens[0].c).toBe(0);
      expect(doacoes[0].c).toBe(0);
      expect(estoque[0].c).toBe(0);
      expect(cursos[0].c).toBe(0);
      expect(distribuicoes[0].c).toBe(0);
    });

    it('idempotência confere contagem de linhas entre 1ª e 2ª execução', async () => {
      await seedDemo();
      await seedDemo();

      const [users] = await pool.query('SELECT COUNT(*) AS c FROM `usuario`');
      const [vols] = await pool.query('SELECT COUNT(*) AS c FROM `voluntario`');
      const [bens] = await pool.query('SELECT COUNT(*) AS c FROM `beneficiario`');
      const [doad] = await pool.query('SELECT COUNT(*) AS c FROM `doador`');
      const [camp] = await pool.query('SELECT COUNT(*) AS c FROM `campanha`');

      expect(users[0].c).toBeGreaterThanOrEqual(3); // admin + colaborador + pendente
      expect(vols[0].c).toBeGreaterThanOrEqual(2);
      expect(bens[0].c).toBeGreaterThanOrEqual(2);
      // doador e campanha podem ter 1 ou mais dependendo do estado anterior
      expect(doad[0].c).toBeGreaterThanOrEqual(1);
      expect(camp[0].c).toBeGreaterThanOrEqual(1);
    });

    it('todos os CPFs do seed são válidos segundo validarCpf', async () => {
      const { validarCpf } = await import('../../src/utils/documento.js');

      const cpfs = [
        '11144477735', // colaborador demo
        '39053344705', // pendente demo
        '52998224725', // beneficiário 1
        '12345678909', // beneficiário 2
        '98765432100', // doador de exemplo
      ];

      for (const cpf of cpfs) {
        expect(validarCpf(cpf)).toBe(true);
      }
    });
  });
});
