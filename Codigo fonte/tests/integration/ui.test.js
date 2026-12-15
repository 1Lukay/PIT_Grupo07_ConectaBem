import { beforeAll, afterAll, describe, it, expect } from 'vitest';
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

describe('UI — navbar e assets estáticos (Etapas 8–9)', () => {
  it('página autenticada contém "Trocar senha", Cursos e Relatórios', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/');

    expect(res.status).toBe(200);
    expect(res.text).toContain('href="/change-password"');
    expect(res.text).toContain('Trocar senha');
    expect(res.text).toContain('href="/cursos"');
    expect(res.text).toContain('href="/relatorios"');
  });

  it('GET /campanhas responde 200 para o admin com o layout de campanhas', async () => {
    const agent = await loginAgent(app, 'admin@conectabem.net', 'admin123');
    const res = await agent.get('/campanhas');
    expect(res.status).toBe(200);
    expect(res.text).toContain('pagina-campanhas-body');
    expect(res.text).toContain('/public/css/campanhas.css');
  });

  it('GET /public/css/campanhas.css responde 200', async () => {
    const res = await request(app).get('/public/css/campanhas.css');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/css/);
  });
});
