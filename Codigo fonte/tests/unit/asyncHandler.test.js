// Garante que erros assíncronos chegam ao errorHandler (Express 4).
import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { protegerRouter } from '../../src/utils/asyncHandler.js';

describe('utils/asyncHandler', () => {
  it('rejeição em handler async vira resposta 500 em vez de travar', async () => {
    const app = express();
    const router = express.Router();
    router.get('/falha', async () => {
      throw new Error('banco fora do ar');
    });
    app.use('/x', router);
    // eslint-disable-next-line no-unused-vars
    app.use((err, req, res, next) => res.status(500).json({ erro: err.message }));
    protegerRouter(app._router);

    const res = await request(app).get('/x/falha');
    expect(res.status).toBe(500);
    expect(res.body.erro).toBe('banco fora do ar');
  });

  it('não altera handlers que respondem normalmente', async () => {
    const app = express();
    app.get('/ok', async (req, res) => res.send('ok'));
    protegerRouter(app._router);
    const res = await request(app).get('/ok');
    expect(res.text).toBe('ok');
  });
});
