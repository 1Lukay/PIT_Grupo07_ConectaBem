// voluntarios.repository.js — acesso a dados de voluntários (apenas SQL).
import { pool } from '../../config/db.js';
import { somenteDigitos } from '../../utils/documento.js';

/**
 * Lista voluntários com filtros de status e busca.
 * status: 'PENDENTE' = usuario.status=PENDENTE; 'ATIVO' = ativo=1 e não pendente; 'INATIVO' = ativo=0 e não pendente
 * Busca por nome, CPF, habilidade, disponibilidade e e-mail da conta ligada.
 */
async function list({ q = '', status = '' } = {}) {
  const conditions = ['`v`.`deleted_at` IS NULL'];
  const params = [];

  // Filtro por status do voluntário (baseado em usuario.status e voluntario.ativo)
  if (status === 'PENDENTE') {
    conditions.push("`v`.`ativo` = 0 AND `u`.`status` = 'PENDENTE'");
  } else if (status === 'ATIVO') {
    conditions.push("`v`.`ativo` = 1 AND `u`.`status` = 'ATIVO'");
  } else if (status === 'INATIVO') {
    conditions.push("`v`.`ativo` = 0 AND `u`.`status` <> 'PENDENTE'");
  }

  if (q) {
    const qDigitos = somenteDigitos(q);
    if (qDigitos) {
      conditions.push(
        '(`v`.`nome` LIKE ? OR `v`.`cpf` LIKE ? OR `v`.`especialidade` LIKE ? OR `v`.`disponibilidade` LIKE ? OR `u`.`email` LIKE ?)',
      );
      params.push(`%${q}%`, `%${qDigitos}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    } else {
      conditions.push(
        '(`v`.`nome` LIKE ? OR `v`.`especialidade` LIKE ? OR `v`.`disponibilidade` LIKE ? OR `u`.`email` LIKE ?)',
      );
      params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
    }
  }

  const [rows] = await pool.query(
    `SELECT v.id, v.nome, v.cpf, v.telefone, v.especialidade, v.disponibilidade, v.ativo,
            v.usuario_id, v.data_nascimento, v.observacoes,
            u.email AS usuario_email, u.status AS usuario_status
       FROM voluntario v
       LEFT JOIN usuario u ON u.id = v.usuario_id
       WHERE ${conditions.join(' AND ')} ORDER BY v.nome ASC`,
    params,
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.query(
    `SELECT v.id, v.nome, v.cpf, v.telefone, v.especialidade, v.disponibilidade, v.ativo,
            v.usuario_id, v.data_nascimento, v.observacoes,
            u.email AS usuario_email, u.status AS usuario_status
       FROM voluntario v
       LEFT JOIN usuario u ON u.id = v.usuario_id
       WHERE v.id = ? AND v.deleted_at IS NULL LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

async function findByUsuarioId(usuarioId) {
  const [rows] = await pool.query(
    `SELECT v.id, v.nome, v.cpf, v.telefone, v.especialidade, v.disponibilidade, v.ativo,
            v.usuario_id, v.data_nascimento, v.observacoes,
            u.email AS usuario_email, u.status AS usuario_status
       FROM voluntario v
       LEFT JOIN usuario u ON u.id = v.usuario_id
       WHERE v.usuario_id = ? AND v.deleted_at IS NULL LIMIT 1`,
    [usuarioId],
  );
  return rows[0] || null;
}

async function findByCpf(cpf, excludeId = null) {
  const [rows] = await pool.query(
    'SELECT id FROM voluntario WHERE cpf = ? AND deleted_at IS NULL' +
      (excludeId ? ' AND id <> ?' : '') +
      ' LIMIT 1',
    excludeId ? [cpf, excludeId] : [cpf],
  );
  return rows[0] || null;
}

/**
 * Histórico de participação em campanhas (RF_19), via associação N:N.
 * Lista as campanhas em que o voluntário participou.
 */
async function listCampanhas(voluntarioId) {
  const [rows] = await pool.query(
    `SELECT c.id, c.titulo, c.data_inicio, c.data_fim, c.status
       FROM campanha_voluntario cv
       JOIN campanha c ON c.id = cv.campanha_id
       WHERE cv.voluntario_id = ?
       ORDER BY c.data_inicio DESC`,
    [voluntarioId],
  );
  return rows;
}

async function create(dados, conn = pool) {
  const [result] = await conn.query(
    'INSERT INTO voluntario (nome, cpf, telefone, especialidade, disponibilidade, usuario_id, data_nascimento, observacoes, ativo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      dados.nome,
      dados.cpf,
      dados.telefone,
      dados.especialidade,
      dados.disponibilidade,
      dados.usuario_id || null,
      dados.data_nascimento || null,
      dados.observacoes || null,
      dados.ativo !== undefined ? dados.ativo : 1,
    ],
  );
  return result.insertId;
}

async function update(id, dados) {
  await pool.query(
    'UPDATE voluntario SET nome = ?, cpf = ?, telefone = ?, especialidade = ?, disponibilidade = ?, data_nascimento = ?, observacoes = ? WHERE id = ?',
    [
      dados.nome,
      dados.cpf,
      dados.telefone,
      dados.especialidade,
      dados.disponibilidade,
      dados.data_nascimento || null,
      dados.observacoes || null,
      id,
    ],
  );
}

async function softDelete(id) {
  await pool.query('UPDATE voluntario SET ativo = 0, deleted_at = NOW() WHERE id = ?', [id]);
}

export { list, findById, findByUsuarioId, findByCpf, listCampanhas, create, update, softDelete };
