import { describe, it, expect, vi, afterEach } from 'vitest';

describe('config/env — bcryptCost validation', () => {
  const originalEnv = process.env.APP_ENV;
  const originalCost = process.env.BCRYPT_COST;

  afterEach(() => {
    process.env.APP_ENV = originalEnv;
    process.env.BCRYPT_COST = originalCost;
    vi.resetModules();
  });

  it('em APP_ENV=test permite BCRYPT_COST baixo (ex.: 4)', async () => {
    process.env.APP_ENV = 'test';
    process.env.BCRYPT_COST = '4';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(4);
  });

  it('em APP_ENV=test com BCRYPT_COST ausente usa 4 (piso de teste)', async () => {
    process.env.APP_ENV = 'test';
    delete process.env.BCRYPT_COST;
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(4);
  });

  it('em APP_ENV=development ignora BCRYPT_COST < 10 e usa 12', async () => {
    process.env.APP_ENV = 'development';
    process.env.BCRYPT_COST = '4';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(12);
  });

  it('em APP_ENV=production ignora BCRYPT_COST < 10 e usa 12', async () => {
    process.env.APP_ENV = 'production';
    process.env.BCRYPT_COST = '4';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(12);
  });

  it('em APP_ENV=development aceita BCRYPT_COST >= 10', async () => {
    process.env.APP_ENV = 'development';
    process.env.BCRYPT_COST = '10';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(10);
  });

  it('em APP_ENV=production aceita BCRYPT_COST >= 10', async () => {
    process.env.APP_ENV = 'production';
    process.env.BCRYPT_COST = '11';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(11);
  });

  it('BCRYPT_COST não inteiro (ex.: "abc") cai no default 12 fora de teste', async () => {
    process.env.APP_ENV = 'development';
    process.env.BCRYPT_COST = 'abc';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(12);
  });

  it('BCRYPT_COST float (ex.: "10.5") é tratado como inteiro (10) fora de teste', async () => {
    process.env.APP_ENV = 'development';
    process.env.BCRYPT_COST = '10.5';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(10);
  });

  it('BCRYPT_COST NaN/valor inválido em teste cai no piso 4', async () => {
    process.env.APP_ENV = 'test';
    process.env.BCRYPT_COST = 'abc';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(4);
  });

  it('BCRYPT_COST float em teste usa Math.max(parsed, 4)', async () => {
    process.env.APP_ENV = 'test';
    process.env.BCRYPT_COST = '10.5';
    vi.resetModules();
    const { env } = await import('../../src/config/env.js');
    expect(env.security.bcryptCost).toBe(10);
  });
});
