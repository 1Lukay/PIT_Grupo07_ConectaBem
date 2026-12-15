// doadores.repository.js — acesso a dados de doadores (apenas SQL).
import { pool } from '../../config/db.js';
import { somenteDigitos } from '../../utils/documento.js';

async function list({ q = '', tipo = '' } = {}) {
  const conditions = ['`deleted_at` IS NULL'];
  const params = [];

  if (q) {
    const qDigitos = somenteDigitos(q);
    if (qDigitos) {
      conditions.push('(`nome` LIKE ? OR `documento` LIKE ?)');
      params.push(`%${q}%`, `%${qDigitos}%`);
    } else {
      conditions.push('`nome` LIKE ?');
      params.push(`%${q}%`);
    }
  }
  if (tipo === 'PF' || tipo === 'PJ') {
    conditions.push('`tipo_doador` = ?');
    params.push(tipo);
  }

  const [rows] = await pool.query(
    `SELECT id, nome, tipo_doador, documento, telefone, endereco, ativo
       FROM doador WHERE ${conditions.join(' AND ')} ORDER BY nome ASC`,
    params,
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query(
    'SELECT id, nome, tipo_doador, documento, telefone, endereco, ativo FROM doador WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [id],
  );
  return rows[0] || null;
}

async function findByDocumento(documento, excludeId = null) {
  const [rows] = await pool.query(
    'SELECT id FROM doador WHERE documento = ? AND deleted_at IS NULL' +
      (excludeId ? ' AND id <> ?' : '') +
      ' LIMIT 1',
    excludeId ? [documento, excludeId] : [documento],
  );
  return rows[0] || null;
}

async function create(dados) {
  const [result] = await pool.query(
    'INSERT INTO doador (nome, tipo_doador, documento, telefone, endereco) VALUES (?, ?, ?, ?, ?)',
    [dados.nome, dados.tipoDoador, dados.documento, dados.telefone, dados.endereco],
  );
  return result.insertId;
}

async function update(id, dados) {
  await pool.query(
    'UPDATE doador SET nome = ?, tipo_doador = ?, documento = ?, telefone = ?, endereco = ? WHERE id = ? AND deleted_at IS NULL',
    [dados.nome, dados.tipoDoador, dados.documento, dados.telefone, dados.endereco, id],
  );
}

async function softDelete(id) {
  const [result] = await pool.query(
    'UPDATE doador SET ativo = 0, deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return result.affectedRows;
}

// --- Histórico de doações por doador (RF_10) ---

/** Doações de um doador, da mais recente para a mais antiga. */
async function listDoacoes(doadorId) {
  const [rows] = await pool.query(
    `SELECT d.id, d.data_doacao, d.tipo_doacao, d.quantidade, d.descricao,
            i.nome_item AS item_nome, i.unidade AS item_unidade, u.nome AS usuario_nome
       FROM doacao d
       LEFT JOIN item_doacao i ON i.id = d.item_id
       LEFT JOIN usuario u ON u.id = d.usuario_id
      WHERE d.doador_id = ?
      ORDER BY d.data_doacao DESC, d.id DESC`,
    [doadorId],
  );
  return rows;
}

/** Totais por tipo de doação (para o resumo do topo do histórico). */
async function resumoDoacoes(doadorId) {
  const [rows] = await pool.query(
    `SELECT tipo_doacao, COUNT(*) AS total_doacoes, SUM(quantidade) AS quantidade_total
       FROM doacao WHERE doador_id = ?
      GROUP BY tipo_doacao ORDER BY tipo_doacao`,
    [doadorId],
  );
  return rows.map((r) => ({
    ...r,
    total_doacoes: Number(r.total_doacoes),
    quantidade_total: Number(r.quantidade_total),
  }));
}

export { list, findById, findByDocumento, create, update, softDelete, listDoacoes, resumoDoacoes };
