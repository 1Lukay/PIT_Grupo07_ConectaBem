// beneficiarios.repository.js — acesso a dados de beneficiários (apenas SQL).
//
// Tabelas: beneficiario, atendimento (RF_07) e leituras de distribuicao e
// matricula para o histórico consolidado do detalhe.
//
// Contrato usado por OUTROS módulos (não alterar a forma do retorno):
//   - findById(id)  → { id, nome, cpf, ..., ativo } | null  (doações, campanhas, matrículas)
//   - list(filtros) → array de beneficiários não excluídos
import { pool } from '../../config/db.js';
import { somenteDigitos } from '../../utils/documento.js';

const COLUNAS = `b.id, b.nome, b.cpf, b.data_nascimento, b.telefone, b.email, b.endereco,
  b.pessoas_familia, b.renda_familiar, b.situacao_social, b.observacoes, b.ativo,
  b.motivo_inativacao, b.inativado_em, b.created_at, b.updated_at`;

const ORDENACOES = {
  nome: 'b.nome ASC',
  recentes: 'b.created_at DESC, b.id DESC',
  atendimento: 'ultimo_atendimento IS NULL, ultimo_atendimento DESC, b.nome ASC',
};

/** Monta o WHERE da busca (nome ou CPF, com ou sem pontuação) e status. */
function montarFiltro({ q = '', status = '' } = {}) {
  const condicoes = ['b.deleted_at IS NULL'];
  const params = [];

  const termo = String(q || '').trim();
  if (termo) {
    const digitos = somenteDigitos(termo);
    if (digitos && digitos.length === termo.replace(/[\s.\-/]/g, '').length) {
      // Termo só com números/pontuação → busca por CPF (e também nome, se houver).
      condicoes.push('(b.cpf LIKE ? OR b.nome LIKE ?)');
      params.push(`%${digitos}%`, `%${termo}%`);
    } else {
      condicoes.push('b.nome LIKE ?');
      params.push(`%${termo}%`);
    }
  }
  if (status === 'ativo' || status === 'inativo') {
    condicoes.push('b.ativo = ?');
    params.push(status === 'ativo' ? 1 : 0);
  }
  return { where: condicoes.join(' AND '), params };
}

/** Lista completa (sem paginação) — mantida para os outros módulos. */
async function list(filtros = {}) {
  const { where, params } = montarFiltro(filtros);
  const [rows] = await pool.query(
    `SELECT ${COLUNAS} FROM beneficiario b WHERE ${where} ORDER BY b.nome ASC`,
    params,
  );
  return rows;
}

/** Beneficiários ativos para selects de outros módulos (doação, campanha, matrícula). */
async function listAtivosParaSelecao() {
  const [rows] = await pool.query(
    'SELECT id, nome, cpf, ativo FROM beneficiario WHERE deleted_at IS NULL AND ativo = 1 ORDER BY nome ASC',
  );
  return rows;
}

/**
 * Lista paginada para a tela do módulo, com data do último atendimento e
 * total de atendimentos de cada beneficiário.
 */
async function listPaginado({ q = '', status = '', ordem = 'nome', pagina = 1, porPagina = 20 }) {
  const { where, params } = montarFiltro({ q, status });
  const orderBy = ORDENACOES[ordem] || ORDENACOES.nome;
  const offset = (pagina - 1) * porPagina;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM beneficiario b WHERE ${where}`,
    params,
  );

  const [rows] = await pool.query(
    `SELECT ${COLUNAS},
            (SELECT MAX(a.data_atendimento) FROM atendimento a WHERE a.beneficiario_id = b.id) AS ultimo_atendimento,
            (SELECT COUNT(*) FROM atendimento a WHERE a.beneficiario_id = b.id) AS total_atendimentos
       FROM beneficiario b
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?`,
    [...params, porPagina, offset],
  );
  return { itens: rows, total: Number(total) };
}

/** Totais para os indicadores do topo da lista. */
async function contarPorStatus() {
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(ativo = 1), 0) AS ativos,
            COALESCE(SUM(ativo = 0), 0) AS inativos
       FROM beneficiario WHERE deleted_at IS NULL`,
  );
  const [[mes]] = await pool.query(
    `SELECT COUNT(*) AS atendimentos_mes FROM atendimento a
       JOIN beneficiario b ON b.id = a.beneficiario_id AND b.deleted_at IS NULL
      WHERE a.data_atendimento >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')`,
  );
  return {
    total: Number(row.total),
    ativos: Number(row.ativos),
    inativos: Number(row.inativos),
    atendimentosMes: Number(mes.atendimentos_mes),
  };
}

async function findById(id, conn = pool) {
  const [rows] = await conn.query(
    `SELECT ${COLUNAS} FROM beneficiario b WHERE b.id = ? AND b.deleted_at IS NULL LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Procura o CPF em TODOS os registros, inclusive os excluídos logicamente
 * (a constraint UNIQUE do banco também os considera).
 * @returns {{id:number, excluido:boolean} | null}
 */
async function findByCpf(cpf, excludeId = null) {
  const [rows] = await pool.query(
    'SELECT id, deleted_at FROM beneficiario WHERE cpf = ?' +
      (excludeId ? ' AND id <> ?' : '') +
      ' LIMIT 1',
    excludeId ? [cpf, excludeId] : [cpf],
  );
  if (!rows[0]) return null;
  return { id: rows[0].id, excluido: rows[0].deleted_at !== null };
}

function valoresCadastro(d) {
  return [
    d.nome,
    d.cpf,
    d.dataNascimento,
    d.telefone,
    d.email,
    d.endereco,
    d.pessoasFamilia,
    d.rendaFamiliar,
    d.situacaoSocial,
    d.observacoes,
  ];
}

async function create(dados) {
  const [result] = await pool.query(
    `INSERT INTO beneficiario
       (nome, cpf, data_nascimento, telefone, email, endereco, pessoas_familia,
        renda_familiar, situacao_social, observacoes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    valoresCadastro(dados),
  );
  return result.insertId;
}

async function update(id, dados) {
  const [result] = await pool.query(
    `UPDATE beneficiario SET
       nome = ?, cpf = ?, data_nascimento = ?, telefone = ?, email = ?, endereco = ?,
       pessoas_familia = ?, renda_familiar = ?, situacao_social = ?, observacoes = ?
     WHERE id = ? AND deleted_at IS NULL`,
    [...valoresCadastro(dados), id],
  );
  return result.affectedRows;
}

/** Inativa (com motivo) ou reativa (limpa o motivo). */
async function setAtivo(id, ativo, motivo = null) {
  const [result] = await pool.query(
    ativo
      ? 'UPDATE beneficiario SET ativo = 1, motivo_inativacao = NULL, inativado_em = NULL WHERE id = ? AND deleted_at IS NULL'
      : 'UPDATE beneficiario SET ativo = 0, motivo_inativacao = ?, inativado_em = NOW() WHERE id = ? AND deleted_at IS NULL',
    ativo ? [id] : [motivo, id],
  );
  return result.affectedRows;
}

async function softDelete(id) {
  const [result] = await pool.query(
    'UPDATE beneficiario SET ativo = 0, deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL',
    [id],
  );
  return result.affectedRows;
}

// --- Histórico de atendimentos (RF_07) ---

async function listAtendimentos(beneficiarioId) {
  const [rows] = await pool.query(
    `SELECT a.id, a.data_atendimento, a.descricao, a.observacao, a.campanha_id,
            c.titulo AS campanha_titulo, u.nome AS usuario_nome
       FROM atendimento a
       LEFT JOIN campanha c ON c.id = a.campanha_id
       LEFT JOIN usuario u ON u.id = a.usuario_id
      WHERE a.beneficiario_id = ?
      ORDER BY a.data_atendimento DESC, a.id DESC`,
    [beneficiarioId],
  );
  return rows;
}

async function createAtendimento({
  beneficiarioId,
  campanhaId = null,
  data,
  descricao,
  observacao = null,
  usuarioId = null,
}) {
  const [result] = await pool.query(
    `INSERT INTO atendimento (beneficiario_id, campanha_id, data_atendimento, descricao, observacao, usuario_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [beneficiarioId, campanhaId, data, descricao, observacao, usuarioId],
  );
  return result.insertId;
}

// --- Leituras para o histórico consolidado do detalhe ---

async function listDistribuicoes(beneficiarioId) {
  const [rows] = await pool.query(
    `SELECT d.id, d.data_distribuicao, d.tipo_doacao, d.quantidade, d.descricao,
            i.nome_item AS item_nome, i.unidade AS item_unidade, c.titulo AS campanha_titulo
       FROM distribuicao d
       LEFT JOIN item_doacao i ON i.id = d.item_id
       LEFT JOIN campanha c ON c.id = d.campanha_id
      WHERE d.beneficiario_id = ?
      ORDER BY d.data_distribuicao DESC, d.id DESC`,
    [beneficiarioId],
  );
  return rows;
}

async function listMatriculas(beneficiarioId) {
  const [rows] = await pool.query(
    `SELECT m.id, m.data_matricula, m.status, m.quantidade_faltas,
            t.id AS turma_id, t.periodo, t.horario, cu.nome AS curso_nome
       FROM matricula m
       JOIN turma t ON t.id = m.turma_id
       JOIN curso cu ON cu.id = t.curso_id
      WHERE m.beneficiario_id = ?
      ORDER BY m.data_matricula DESC, m.id DESC`,
    [beneficiarioId],
  );
  return rows;
}

// --- Relatório de Beneficiários (RF_S07) ---

/**
 * Uma linha por beneficiário (não excluído), com os totais de atendimentos,
 * doações recebidas e matrículas. Filtros: status e período de cadastro.
 * As faixas de idade e renda são filtradas no service (dependem de cálculo).
 */
async function listParaRelatorio({ status = '', cadastroInicio = null, cadastroFim = null } = {}) {
  const conditions = ['b.deleted_at IS NULL'];
  const params = [];
  if (status === 'ativo') conditions.push('b.ativo = 1');
  if (status === 'inativo') conditions.push('b.ativo = 0');
  if (cadastroInicio) {
    conditions.push('b.created_at >= ?');
    params.push(`${cadastroInicio} 00:00:00`);
  }
  if (cadastroFim) {
    conditions.push('b.created_at <= ?');
    params.push(`${cadastroFim} 23:59:59`);
  }

  const [rows] = await pool.query(
    `SELECT b.id, b.nome, b.cpf, b.data_nascimento, b.pessoas_familia, b.renda_familiar,
            b.ativo, b.motivo_inativacao, b.inativado_em, b.created_at,
            (SELECT COUNT(*) FROM atendimento a WHERE a.beneficiario_id = b.id) AS total_atendimentos,
            (SELECT MAX(a.data_atendimento) FROM atendimento a WHERE a.beneficiario_id = b.id) AS ultimo_atendimento,
            (SELECT COUNT(*) FROM distribuicao d WHERE d.beneficiario_id = b.id) AS total_doacoes,
            (SELECT COUNT(*) FROM matricula m WHERE m.beneficiario_id = b.id) AS total_matriculas
       FROM beneficiario b
      WHERE ${conditions.join(' AND ')}
      ORDER BY b.nome ASC, b.id ASC`,
    params,
  );
  return rows;
}

export {
  list,
  listAtivosParaSelecao,
  listPaginado,
  contarPorStatus,
  findById,
  findByCpf,
  create,
  update,
  setAtivo,
  softDelete,
  listAtendimentos,
  createAtendimento,
  listDistribuicoes,
  listMatriculas,
  listParaRelatorio,
};
