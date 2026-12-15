// beneficiarios.service.js — regras de gestão de beneficiários (RF_05–08, RN04).
//
// Responsável: Felipe Ferreira dos Santos (UC03 — Gerenciar Beneficiários).
//
// Regras implementadas:
//   - Nome (3–255) e CPF obrigatórios; CPF validado pelos dígitos verificadores
//     e gravado só com dígitos (RN04: CPF único, inclusive entre excluídos);
//   - Data de nascimento real, não futura e com no máximo 130 anos;
//   - Telefone com 10 ou 11 dígitos (DDD + número), gravado só com dígitos;
//   - E-mail opcional com formato válido;
//   - Composição familiar 1–30 pessoas e renda familiar ≥ 0 (opcionais);
//   - Atendimento (RF_07): descrição obrigatória (até 255), observação até
//     2000, data/hora não futura (vazia → agora), beneficiário precisa estar
//     ativo, usuário logado registrado como autor;
//   - Inativação exige motivo; reativação limpa o motivo;
//   - Exclusão lógica (o histórico permanece no banco).
import { somenteDigitos, validarCpf } from '../../utils/documento.js';
import { agoraISO, hojeISO, isDataValida, calcularIdade } from '../../utils/datas.js';
import { ErroValidacao, NaoEncontrado } from '../../utils/erros.js';
import * as repository from './beneficiarios.repository.js';

const POR_PAGINA = 20;
const LIMITES = {
  nome: 255,
  endereco: 255,
  email: 255,
  situacaoSocial: 2000,
  observacoes: 2000,
  descricaoAtendimento: 255,
  observacaoAtendimento: 2000,
  motivo: 255,
};

function texto(valor) {
  return String(valor ?? '').trim();
}

function opcional(valor, limite, rotulo) {
  const v = texto(valor);
  if (!v) return null;
  if (v.length > limite)
    throw new ErroValidacao(`${rotulo} deve ter no máximo ${limite} caracteres.`);
  return v;
}

function validarDataNascimento(valor) {
  const v = texto(valor);
  if (!v) return null;
  if (!isDataValida(v)) throw new ErroValidacao('Data de nascimento inválida.');
  if (v > hojeISO()) throw new ErroValidacao('Data de nascimento não pode ser futura.');
  if (calcularIdade(v) > 130) throw new ErroValidacao('Data de nascimento inválida.');
  return v;
}

function validarTelefone(valor) {
  const digitos = somenteDigitos(valor);
  if (!digitos) return null;
  if (digitos.length !== 10 && digitos.length !== 11) {
    throw new ErroValidacao('Telefone deve ter DDD + número (10 ou 11 dígitos).');
  }
  return digitos;
}

function validarEmail(valor) {
  const v = opcional(valor, LIMITES.email, 'E-mail');
  if (!v) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ErroValidacao('E-mail inválido.');
  return v.toLowerCase();
}

function validarPessoasFamilia(valor) {
  const v = texto(valor);
  if (!v) return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 30) {
    throw new ErroValidacao('Composição familiar deve ser um número entre 1 e 30.');
  }
  return n;
}

function validarRenda(valor) {
  let v = texto(valor);
  if (!v) return null;
  // Aceita "1.234,56", "1234,56" e "1234.56".
  if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.');
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 99999999.99) {
    throw new ErroValidacao('Renda familiar inválida.');
  }
  return Math.round(n * 100) / 100;
}

/** Valida e normaliza os dados do formulário de cadastro/edição. */
function normalizarDados(dados = {}) {
  const nome = texto(dados.nome).replace(/\s+/g, ' ');
  const cpf = somenteDigitos(dados.cpf);

  if (!nome) throw new ErroValidacao('Nome é obrigatório.');
  if (nome.length < 3) throw new ErroValidacao('Nome deve ter ao menos 3 caracteres.');
  if (nome.length > LIMITES.nome)
    throw new ErroValidacao('Nome deve ter no máximo 255 caracteres.');
  if (!cpf) throw new ErroValidacao('CPF é obrigatório.');
  if (!validarCpf(cpf)) throw new ErroValidacao('CPF inválido.');

  return {
    nome,
    cpf,
    dataNascimento: validarDataNascimento(dados.data_nascimento),
    telefone: validarTelefone(dados.telefone),
    email: validarEmail(dados.email),
    endereco: opcional(dados.endereco, LIMITES.endereco, 'Endereço'),
    pessoasFamilia: validarPessoasFamilia(dados.pessoas_familia),
    rendaFamiliar: validarRenda(dados.renda_familiar),
    situacaoSocial: opcional(dados.situacao_social, LIMITES.situacaoSocial, 'Situação social'),
    observacoes: opcional(dados.observacoes, LIMITES.observacoes, 'Observações'),
  };
}

/** RN04 — rejeita CPF já usado, com mensagem específica para registro excluído. */
async function garantirCpfDisponivel(cpf, excludeId = null) {
  const existente = await repository.findByCpf(cpf, excludeId);
  if (!existente) return;
  if (existente.excluido) {
    throw new ErroValidacao(
      'Este CPF pertence a um beneficiário excluído do cadastro. Procure um administrador.',
    );
  }
  throw new ErroValidacao(
    excludeId
      ? 'Já existe outro beneficiário com este CPF.'
      : 'Já existe um beneficiário com este CPF.',
  );
}

/** Converte violação de UNIQUE (cadastros simultâneos) em erro amigável. */
function tratarDuplicidade(err) {
  if (err?.code === 'ER_DUP_ENTRY') {
    throw new ErroValidacao('Já existe um beneficiário com este CPF.');
  }
  throw err;
}

// --- Consultas ---

/** Lista completa (usada pelos selects de outros módulos). */
async function listar(filtros = {}) {
  return repository.list(filtros);
}

/** Somente ativos — para selects de doação, campanha e matrícula. */
async function listarAtivos() {
  return repository.listAtivosParaSelecao();
}

/** Lista paginada + indicadores para a tela do módulo (RF_08). */
async function consultar({ q = '', status = '', ordem = 'nome', pagina = 1 } = {}) {
  const filtroStatus = ['ativo', 'inativo'].includes(status) ? status : '';
  const filtroOrdem = ['nome', 'recentes', 'atendimento'].includes(ordem) ? ordem : 'nome';
  let paginaAtual = Number.parseInt(pagina, 10);
  if (!Number.isInteger(paginaAtual) || paginaAtual < 1) paginaAtual = 1;
  const termo = texto(q).slice(0, 100);

  const [{ itens, total }, totais] = await Promise.all([
    repository.listPaginado({
      q: termo,
      status: filtroStatus,
      ordem: filtroOrdem,
      pagina: paginaAtual,
      porPagina: POR_PAGINA,
    }),
    repository.contarPorStatus(),
  ]);

  const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  return {
    beneficiarios: itens.map((b) => ({ ...b, idade: calcularIdade(b.data_nascimento) })),
    total,
    totais,
    filtros: { q: termo, status: filtroStatus, ordem: filtroOrdem },
    paginacao: { pagina: paginaAtual, totalPaginas, porPagina: POR_PAGINA },
  };
}

async function obter(id) {
  return repository.findById(id);
}

/** Detalhe + histórico consolidado (atendimentos, doações recebidas, cursos). */
async function obterDetalhe(id) {
  const beneficiario = await repository.findById(id);
  if (!beneficiario) throw new NaoEncontrado('Beneficiário não encontrado.');

  const [atendimentos, distribuicoes, matriculas] = await Promise.all([
    repository.listAtendimentos(id),
    repository.listDistribuicoes(id),
    repository.listMatriculas(id),
  ]);

  return {
    beneficiario: { ...beneficiario, idade: calcularIdade(beneficiario.data_nascimento) },
    atendimentos,
    distribuicoes,
    matriculas,
  };
}

// --- Cadastro ---

async function criar(dados) {
  const normalizado = normalizarDados(dados);
  await garantirCpfDisponivel(normalizado.cpf);
  try {
    return await repository.create(normalizado);
  } catch (err) {
    return tratarDuplicidade(err);
  }
}

async function atualizar(id, dados) {
  const atual = await repository.findById(id);
  if (!atual) throw new NaoEncontrado('Beneficiário não encontrado.');

  const normalizado = normalizarDados(dados);
  await garantirCpfDisponivel(normalizado.cpf, id);
  try {
    await repository.update(id, normalizado);
  } catch (err) {
    tratarDuplicidade(err);
  }
}

/** Inativa (motivo obrigatório) ou reativa um beneficiário. Somente ADMINISTRADOR. */
async function alterarStatus(id, { ativo, motivo } = {}) {
  const atual = await repository.findById(id);
  if (!atual) throw new NaoEncontrado('Beneficiário não encontrado.');

  const ativar = ativo === true || ativo === '1' || ativo === 1;
  if (ativar) {
    if (atual.ativo) throw new ErroValidacao('O beneficiário já está ativo.');
    await repository.setAtivo(id, true);
    return { ativo: true };
  }

  if (!atual.ativo) throw new ErroValidacao('O beneficiário já está inativo.');
  const motivoNormalizado = texto(motivo);
  if (!motivoNormalizado) throw new ErroValidacao('Informe o motivo da inativação.');
  if (motivoNormalizado.length > LIMITES.motivo) {
    throw new ErroValidacao('O motivo deve ter no máximo 255 caracteres.');
  }
  await repository.setAtivo(id, false, motivoNormalizado);
  return { ativo: false };
}

/** Exclusão lógica. Somente ADMINISTRADOR. */
async function excluir(id) {
  const afetados = await repository.softDelete(id);
  if (!afetados) throw new NaoEncontrado('Beneficiário não encontrado.');
}

// --- Atendimentos (RF_07) ---

/**
 * Garante que o beneficiário existe e pode ser atendido (ativo).
 * Exportada para o módulo de Campanhas usar a mesma regra.
 */
async function obterAtivoParaAtendimento(beneficiarioId) {
  const id = Number(beneficiarioId);
  if (!Number.isInteger(id) || id <= 0)
    throw new ErroValidacao('Selecione um beneficiário válido.');
  const beneficiario = await repository.findById(id);
  if (!beneficiario) throw new NaoEncontrado('Beneficiário não encontrado.');
  if (!beneficiario.ativo) {
    throw new ErroValidacao(
      'Beneficiário inativo não recebe novos atendimentos. Reative o cadastro primeiro.',
    );
  }
  return beneficiario;
}

/** "AAAA-MM-DDTHH:MM" (datetime-local) ou "AAAA-MM-DD" → DATETIME; vazio → agora. */
function normalizarDataHora(valor) {
  const v = texto(valor);
  if (!v) return agoraISO();

  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(v);
  if (!m || !isDataValida(m[1])) throw new ErroValidacao('Data do atendimento inválida.');
  const [, data, hh = '00', mi = '00', ss = '00'] = m;
  if (Number(hh) > 23 || Number(mi) > 59 || Number(ss) > 59) {
    throw new ErroValidacao('Data do atendimento inválida.');
  }
  const dataHora = `${data} ${hh}:${mi}:${ss}`;
  // Data só (sem hora) é comparada com o dia de hoje; com hora, com o instante atual.
  const limite = m[2] ? agoraISO() : `${hojeISO()} 23:59:59`;
  if (dataHora > limite) throw new ErroValidacao('A data do atendimento não pode ser futura.');
  return dataHora;
}

async function registrarAtendimento(beneficiarioId, dados = {}, usuarioId = null) {
  const beneficiario = await obterAtivoParaAtendimento(beneficiarioId);

  const descricao = texto(dados.descricao);
  if (!descricao) throw new ErroValidacao('Descreva o atendimento realizado.');
  if (descricao.length > LIMITES.descricaoAtendimento) {
    throw new ErroValidacao('A descrição deve ter no máximo 255 caracteres.');
  }
  const observacao = opcional(dados.observacao, LIMITES.observacaoAtendimento, 'A observação');

  return repository.createAtendimento({
    beneficiarioId: beneficiario.id,
    data: normalizarDataHora(dados.data_atendimento),
    descricao,
    observacao,
    usuarioId,
  });
}

export {
  POR_PAGINA,
  normalizarDados,
  normalizarDataHora,
  listar,
  listarAtivos,
  consultar,
  obter,
  obterDetalhe,
  criar,
  atualizar,
  alterarStatus,
  excluir,
  obterAtivoParaAtendimento,
  registrarAtendimento,
};
