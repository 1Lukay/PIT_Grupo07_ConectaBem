// config/db.js — pool de conexões MySQL (mysql2), única porta de entrada para o banco.
// O objeto `pool` exportado é uma fachada preguiçosa (lazy proxy) que delega
// para o pool real criado sob demanda via `getPool()`. Métodos expostos:
// query, execute, getConnection, end, on. Novos métodos do pool devem ser
// adicionados à fachada `pool` acima para ficarem disponíveis.
// Isso permite que os testes definam variáveis de ambiente (DB_HOST, etc.)
// ANTES da primeira conexão, pois o pool só é criado no primeiro uso.
import mysql from 'mysql2/promise';
import { env } from './env.js';

let poolInstance = null;

function createPool() {
  return mysql.createPool({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    waitForConnections: true,
    connectionLimit: 10,
    charset: 'utf8mb4',
    decimalNumbers: true,
  });
}

function getPool() {
  if (!poolInstance) {
    poolInstance = createPool();
  }
  return poolInstance;
}

function resetPool() {
  if (poolInstance) {
    poolInstance.end();
    poolInstance = null;
  }
}

const pool = {
  query: (...args) => getPool().query(...args),
  execute: (...args) => getPool().execute(...args),
  getConnection: (...args) => getPool().getConnection(...args),
  end: (...args) => getPool().end(...args),
  on: (...args) => getPool().on(...args),
};

export { getPool, resetPool, pool };
