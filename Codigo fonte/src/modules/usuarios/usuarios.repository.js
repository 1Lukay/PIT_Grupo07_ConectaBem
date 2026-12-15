// usuarios.repository.js — acesso a dados de usuários (apenas SQL).
import { pool } from '../../config/db.js';
import { invalidarResetsPendentes } from '../auth/auth.repository.js';

/**
 * Único ponto que mantém `ativo` e `status` coerentes:
 * - PENDENTE implica ativo = 0
 * - ATIVO implica ativo = 1
 * - INATIVO implica ativo = 0
 * - sem status explícito, o status é derivado de `ativo`.
 */
function normalizarAtivoStatus({ ativo, status }) {
  if (status === 'PENDENTE') return { ativo: 0, status: 'PENDENTE' };
  if (status === 'ATIVO') return { ativo: 1, status: 'ATIVO' };
  if (status === 'INATIVO') return { ativo: 0, status: 'INATIVO' };
  return ativo ? { ativo: 1, status: 'ATIVO' } : { ativo: 0, status: 'INATIVO' };
}

async function list({ q = '' } = {}) {
  const conditions = ['`deleted_at` IS NULL'];
  const params = [];

  if (q) {
    conditions.push('(`nome` LIKE ? OR `email` LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }

  const [rows] = await pool.query(
    'SELECT `id`, `nome`, `email`, `perfil`, `ativo`, `status`, `created_at` ' +
      'FROM `usuario` WHERE ' +
      conditions.join(' AND ') +
      ' ORDER BY `nome` ASC',
    params,
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query(
    'SELECT `id`, `nome`, `email`, `perfil`, `ativo`, `status` FROM `usuario` WHERE `id` = ? AND `deleted_at` IS NULL LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

async function findByEmail(email, excludeId = null) {
  const [rows] = await pool.query(
    'SELECT `id` FROM `usuario` WHERE `email` = ? AND `deleted_at` IS NULL' +
      (excludeId ? ' AND `id` <> ?' : '') +
      ' LIMIT 1',
    excludeId ? [email, excludeId] : [email],
  );
  return rows[0] || null;
}

async function create(data, conn = pool) {
  const { nome, email, senhaHash, perfil, status = 'ATIVO' } = data;
  const estado = normalizarAtivoStatus({ ativo: true, status });
  const q =
    'INSERT INTO `usuario` (`nome`, `email`, `senha_hash`, `perfil`, `ativo`, `status`) VALUES (?, ?, ?, ?, ?, ?)';
  const params = [nome, email, senhaHash, perfil, estado.ativo, estado.status];
  const [result] = await conn.query(q, params);
  return result.insertId;
}

async function update(id, { nome, email, perfil, senhaHash = null }) {
  if (senhaHash !== null) {
    await pool.query(
      'UPDATE `usuario` SET `nome` = ?, `email` = ?, `perfil` = ?, `senha_hash` = ? WHERE `id` = ?',
      [nome, email, perfil, senhaHash, id],
    );
  } else {
    await pool.query('UPDATE `usuario` SET `nome` = ?, `email` = ?, `perfil` = ? WHERE `id` = ?', [
      nome,
      email,
      perfil,
      id,
    ]);
  }
}

async function setAtivo(id, ativo) {
  const estado = normalizarAtivoStatus({ ativo });
  await pool.query('UPDATE `usuario` SET `ativo` = ?, `status` = ? WHERE `id` = ?', [
    estado.ativo,
    estado.status,
    id,
  ]);
}

async function softDelete(id) {
  await pool.query(
    "UPDATE `usuario` SET `ativo` = 0, `status` = 'INATIVO', `deleted_at` = NOW() WHERE `id` = ?",
    [id],
  );
}

async function aprovar(conn, id) {
  const estado = normalizarAtivoStatus({ ativo: true, status: 'ATIVO' });
  await conn.query('UPDATE `usuario` SET `ativo` = ?, `status` = ? WHERE `id` = ?', [
    estado.ativo,
    estado.status,
    id,
  ]);
}

export {
  pool,
  list,
  findById,
  findByEmail,
  create,
  update,
  setAtivo,
  softDelete,
  aprovar,
  invalidarResetsPendentes,
};
