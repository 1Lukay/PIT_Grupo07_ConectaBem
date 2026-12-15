#!/bin/sh
set -e

# Aguarda o MySQL estar pronto para aceitar conexões
echo "Aguardando banco de dados..."
until node -e "
const mysql = require('mysql2/promise');
const { env } = require('./src/config/env.js');
const dbConfig = { host: env.db.host, port: env.db.port, user: env.db.user, password: env.db.password, database: env.db.database };
async function check() {
  try {
    const conn = await mysql.createConnection(dbConfig);
    await conn.query('SELECT 1');
    await conn.end();
    process.exit(0);
  } catch (e) {
    process.exit(1);
  }
}
check();
"; do
  echo "Banco não pronto, aguardando..."
  sleep 2
done

echo "Running migrations..."
node migrations/migrate.js

echo "Running seed..."
node migrations/seed.js

echo "Starting server..."
exec node src/server.js