// tests/global-setup.js — roda UMA vez antes de todos os testes.
// Configura variáveis de ambiente e prepara o banco de teste (db-test).
process.env.DB_HOST = process.env.DB_TEST_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_TEST_PORT || '3308';
process.env.DB_USER = process.env.DB_TEST_USER || 'conectabem_test';
process.env.DB_PASSWORD = process.env.DB_TEST_PASSWORD || 'conectabem_test_dev';
process.env.DB_NAME = process.env.DB_TEST_NAME || 'conectabem_test';
process.env.APP_ENV = 'test';
process.env.BCRYPT_COST = '4';

import mysql from 'mysql2/promise';

// Validações de segurança antes de dropar o banco
const dbName = process.env.DB_NAME;
const dbPort = parseInt(process.env.DB_PORT || '3308', 10);
if (!dbName.endsWith('_test')) {
  throw new Error(
    `[global-setup] Recusando dropar banco: nome '${dbName}' não termina em '_test'.`,
  );
}
if (dbPort !== 3308) {
  throw new Error(
    `[global-setup] Recusando dropar banco: porta ${dbPort} não é a do db-test (3308).`,
  );
}

export default async function setupTestDatabase() {
  // Usa root para dropar/recriar o banco de teste
  // A senha root vem de MYSQL_ROOT_PASSWORD (default: root_dev_somente) — variável de ambiente do compose
  const rootPassword = process.env.MYSQL_ROOT_PASSWORD || 'root_dev_somente';
  console.log('[global-setup] Usando senha root do MySQL via MYSQL_ROOT_PASSWORD');

  const rootPool = mysql.createPool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '3308', 10),
    user: 'root',
    password: rootPassword,
    database: 'mysql',
    waitForConnections: true,
    connectionLimit: 1,
    charset: 'utf8mb4',
  });

  // Aguarda MySQL aceitar conexão (retry até 60s)
  const maxAttempts = 30;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await rootPool.query('SELECT 1');
      console.log('[global-setup] MySQL pronto para conexões');
      break;
    } catch (err) {
      if (attempt === maxAttempts) throw err;
      console.log(`[global-setup] Aguardando MySQL (tentativa ${attempt}/${maxAttempts})...`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  await rootPool.query(`DROP DATABASE IF EXISTS \`${dbName}\``);
  await rootPool.query(
    `CREATE DATABASE \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await rootPool.end();

  // Executa migrations no banco limpo
  const migrationPool = mysql.createPool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '3308', 10),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 1,
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  const { runMigrations } = await import('../migrations/migrate.js');
  await runMigrations(migrationPool);
  await migrationPool.end();
  console.log('[global-setup] Test database reset and migrations applied successfully');
}
