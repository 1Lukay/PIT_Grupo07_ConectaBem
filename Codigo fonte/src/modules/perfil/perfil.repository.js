// perfil.repository.js — acesso a dados de perfil (apenas SQL).
import { pool } from '../../config/db.js';

async function obterPorUsuarioId(usuarioId) {
  const [rows] = await pool.query(
    `SELECT u.id, u.nome, u.email, u.perfil,
            v.id AS voluntario_id, v.telefone, v.especialidade, v.disponibilidade,
            v.data_nascimento, v.observacoes, v.cpf
       FROM usuario u
       LEFT JOIN voluntario v ON v.usuario_id = u.id
       WHERE u.id = ? AND u.deleted_at IS NULL LIMIT 1`,
    [usuarioId],
  );
  return rows[0] || null;
}

async function atualizarUsuario(usuarioId, nome) {
  await pool.query('UPDATE `usuario` SET `nome` = ? WHERE `id` = ?', [nome, usuarioId]);
}

async function atualizarVoluntario(voluntarioId, dados) {
  await pool.query(
    'UPDATE `voluntario` SET `telefone` = ?, `especialidade` = ?, `disponibilidade` = ?, `data_nascimento` = ?, `observacoes` = ? WHERE `id` = ?',
    [
      dados.telefone,
      dados.especialidade,
      dados.disponibilidade,
      dados.data_nascimento,
      dados.observacoes,
      voluntarioId,
    ],
  );
}

export { obterPorUsuarioId, atualizarUsuario, atualizarVoluntario };
