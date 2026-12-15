import { describe, it, expect } from 'vitest';
import { montarOpcoesTransporte } from '../../src/utils/mailer.js';

describe('mailer — opções do transporte SMTP', () => {
  it('sem usuário: não inclui auth e respeita secure', () => {
    const opcoes = montarOpcoesTransporte({
      host: 'mailhog',
      port: 1025,
      secure: false,
      user: '',
      password: '',
    });

    expect(opcoes).toEqual({ host: 'mailhog', port: 1025, secure: false });
    expect(opcoes).not.toHaveProperty('auth');
  });

  it('com usuário: inclui auth e respeita secure', () => {
    const opcoes = montarOpcoesTransporte({
      host: 'smtp.exemplo.net',
      port: 587,
      secure: true,
      user: 'no-reply@conectabem.net',
      password: 'segredo',
    });

    expect(opcoes).toEqual({
      host: 'smtp.exemplo.net',
      port: 587,
      secure: true,
      auth: { user: 'no-reply@conectabem.net', pass: 'segredo' },
    });
  });
});
