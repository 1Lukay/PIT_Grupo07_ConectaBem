import { beforeAll, afterAll, afterEach, describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../src/app.js';
import { resetDatabase, closeDatabase } from '../helpers/db.js';

beforeAll(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await closeDatabase();
});

const baseCadastro = {
  nome: 'Voluntário Teste',
  cpf: '111.222.333-96',
  telefone: '(11) 99999-8888',
  especialidade: 'Apoio',
  disponibilidade: 'Manhãs',
  email: 'voluntario@conectabem.net',
  senha: 'senhaForte123',
  senha_confirmacao: 'senhaForte123',
};

function proxCadastro(overrides = {}) {
  const cpfNum = Math.floor(Math.random() * 1000000000)
    .toString()
    .padStart(11, '0');
  const email = `vol${Date.now()}${Math.random()}@conectabem.net`;
  return {
    ...baseCadastro,
    cpf: `${cpfNum.slice(0, 3)}.${cpfNum.slice(3, 6)}.${cpfNum.slice(6, 9)}-${cpfNum.slice(9)}`,
    email,
    ...overrides,
  };
}

describe('Rate limit — POST /cadastro', () => {
  const originalAppEnv = process.env.APP_ENV;

  afterEach(() => {
    process.env.APP_ENV = originalAppEnv;
  });

  it('com APP_ENV=development: 5 requisições passam, a 6ª devolve 429', async () => {
    process.env.APP_ENV = 'development';

    // Limpa o limiter (fazendo requisições com IPs diferentes não funciona com supertest,
    // então testamos o comportamento do middleware diretamente)
    // O express-rate-limit usa o IP do request. Com supertest, o IP é ::1 (localhost).
    // Para testar o limite, fazemos 6 requisições sequenciais.

    for (let i = 0; i < 5; i++) {
      const res = await request(app).post('/cadastro').type('form').send(proxCadastro());
      // As primeiras 5 devem passar (302 redirect ou 400 por duplicata, mas não 429)
      expect(res.status).not.toBe(429);
    }

    // A 6ª deve ser bloqueada com 429
    const res6 = await request(app).post('/cadastro').type('form').send(proxCadastro());
    expect(res6.status).toBe(429);
    expect(res6.body.erro).toBe('Muitas tentativas. Tente novamente mais tarde.');
  });

  it('com APP_ENV=test: 7 requisições seguidas sem nenhum 429 (limiter desativado)', async () => {
    process.env.APP_ENV = 'test';

    for (let i = 0; i < 7; i++) {
      const res = await request(app).post('/cadastro').type('form').send(proxCadastro());
      expect(res.status).not.toBe(429);
    }
  });
});
