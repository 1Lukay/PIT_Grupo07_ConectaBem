// config/env.js — carrega e normaliza as variáveis de ambiente.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Carrega o .env da raiz do projeto, se existir (ex.: execução fora do container).
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

function getEnv() {
  return {
    app: {
      port: parseInt(process.env.APP_PORT || '3000', 10),
      name: 'ConectaBem.net',
      env: process.env.APP_ENV || 'development',
    },
    session: {
      secret: process.env.SESSION_SECRET || 'troque-por-um-segredo-aleatorio',
    },
    db: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      user: process.env.DB_USER || 'conectabem',
      password: process.env.DB_PASSWORD || 'conectabem_dev',
      database: process.env.DB_NAME || 'conectabem',
    },
    mail: {
      host: process.env.SMTP_HOST || 'mailhog',
      port: parseInt(process.env.SMTP_PORT || '1025', 10),
      secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
      user: process.env.SMTP_USER || '',
      password: process.env.SMTP_PASSWORD || '',
      from:
        process.env.SMTP_FROM || process.env.MAIL_FROM || 'ConectaBem <no-reply@conectabem.net>',
      baseUrl: process.env.APP_BASE_URL || 'http://localhost:3000',
    },
    security: {
      bcryptCost: (() => {
        const isTest = process.env.APP_ENV === 'test';
        const raw = process.env.BCRYPT_COST;
        const parsed = raw ? parseInt(raw, 10) : NaN;
        const cost = Number.isInteger(parsed) && parsed > 0 ? parsed : isTest ? 4 : 12;
        if (isTest) return Math.max(cost, 4);
        if (cost < 10) {
          console.warn('[env] BCRYPT_COST abaixo de 10 ignorado em ambiente não-test; usando 12');
          return 12;
        }
        return cost;
      })(),
    },
  };
}

export const env = getEnv();
