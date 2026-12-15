// campanhas.service.js — regras de campanhas (RF_22–25).
// Valida `data_fim >= data_inicio` na aplicação (mensagem amigável) além do
// CHECK no banco (UC11). A associação de voluntário valida duplicidade antes
// de inserir, com o UNIQUE como segunda defesa (RF_23).
import * as repository from './campanhas.repository.js';
import * as voluntariosRepo from '../voluntarios/voluntarios.repository.js';
import * as beneficiariosService from '../beneficiarios/beneficiarios.service.js';
import * as doacoesService from '../doacoes/doacoes.service.js';
import { isDataValida, hojeISO } from '../../utils/datas.js';

export const STATUS_CAMPANHA = ['PLANEJADA', 'ATIVA', 'ENCERRADA'];

export const ROTULOS_STATUS_CAMPANHA = {
  PLANEJADA: 'Planejada',
  ATIVA: 'Ativa',
  ENCERRADA: 'Encerrada',
};

function validarStatus(status) {
  if (!STATUS_CAMPANHA.includes(status)) throw new Error('Status de campanha inválido.');
}

function validarData(valor, nome) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new Error(`${nome} inválida.`);
  }
  const [ano, mes, dia] = valor.split('-').map(Number);
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    throw new Error(`${nome} inválida.`);
  }
}

/** Data local do servidor no formato YYYY-MM-DD. */
function hoje() {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/** Normaliza DATE (Date do mysql2) ou string para YYYY-MM-DD. */
export function dataIso(valor) {
  if (valor instanceof Date) {
    const ano = valor.getFullYear();
    const mes = String(valor.getMonth() + 1).padStart(2, '0');
    const dia = String(valor.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }
  return String(valor || '').slice(0, 10);
}

/**
 * Campanha planejada não pode começar no passado. A regra é aplicada na
 * criação e, na edição, apenas quando a data de início é alterada — assim
 * campanhas planejadas antigas continuam editáveis (ex.: só o título).
 */
export function validarDataPlanejada(status, dataInicio) {
  if (status === 'PLANEJADA' && dataInicio < hoje()) {
    throw new Error(
      'A data de início de uma campanha planejada deve ser igual ou posterior à data atual.',
    );
  }
}

/**
 * Valida as datas de início/término. Lança erro amigável quando a data de
 * término é anterior à de início (regra espelhada no CHECK do banco).
 */
export function validarPeriodo(dataInicio, dataFim) {
  if (dataFim < dataInicio) {
    throw new Error('A data de término deve ser igual ou posterior à data de início.');
  }
}

function normalizarDados(dados, { validarPlanejada = true } = {}) {
  const titulo = String(dados.titulo || '').trim();
  const descricao = String(dados.descricao || '').trim();
  const dataInicio = String(dados.data_inicio || '').trim();
  const dataFim = String(dados.data_fim || '').trim();
  const status = String(dados.status || '').trim();

  if (!titulo) throw new Error('Título é obrigatório.');
  if (!descricao) throw new Error('Descrição é obrigatória.');
  if (!dataInicio) throw new Error('Data de início é obrigatória.');
  if (!dataFim) throw new Error('Data de término é obrigatória.');
  if (!status) throw new Error('Status é obrigatório.');
  validarData(dataInicio, 'Data de início');
  validarData(dataFim, 'Data de término');
  validarStatus(status);
  validarPeriodo(dataInicio, dataFim);
  if (validarPlanejada) validarDataPlanejada(status, dataInicio);

  return {
    titulo,
    descricao,
    dataInicio,
    dataFim,
    status,
  };
}

async function listar(filtros) {
  return repository.list(filtros);
}

async function obter(id) {
  return repository.findById(id);
}

async function criar(dados) {
  const normalizado = normalizarDados(dados);
  return repository.create(normalizado);
}

async function atualizar(id, dados) {
  const normalizado = normalizarDados(dados, { validarPlanejada: false });
  const atual = await repository.findById(id);
  const dataInicioAtual = atual ? dataIso(atual.data_inicio) : null;
  if (normalizado.status === 'PLANEJADA' && dataInicioAtual !== normalizado.dataInicio) {
    validarDataPlanejada(normalizado.status, normalizado.dataInicio);
  }
  await repository.update(id, normalizado);
}

/**
 * Exclusão de campanha. Antes era um DELETE direto: os atendimentos e
 * distribuições ligados à campanha perdiam o vínculo (FK ON DELETE SET NULL)
 * e o relatório de campanhas (RF_28) deixava de contá-los. Agora a exclusão
 * só é permitida quando a campanha ainda não tem resultados registrados.
 */
async function excluir(id) {
  const [atendimentos, distribuicoes] = await Promise.all([
    repository.listAtendimentos(id),
    repository.listDistribuicoes(id),
  ]);
  if (atendimentos.length || distribuicoes.length) {
    const erro = new Error(
      'Esta campanha já tem resultados registrados e não pode ser excluída. Altere o status para Encerrada.',
    );
    erro.status = 400;
    throw erro;
  }
  await repository.remove(id);
}

// --- Associação de voluntários (RF_23) ---

async function listarVoluntarios(campanhaId) {
  return repository.listVoluntarios(campanhaId);
}

async function listarVoluntariosDisponiveis(campanhaId) {
  return repository.listVoluntariosDisponiveis(campanhaId);
}

async function associarVoluntario(campanhaId, voluntarioId) {
  const voluntario = await voluntariosRepo.findById(voluntarioId);
  if (!voluntario) throw new Error('Voluntário não encontrado.');
  // Cadastro pendente de aprovação ou voluntário inativo não participa de campanha.
  if (!voluntario.ativo) throw new Error('Voluntário inativo não pode ser associado a campanhas.');

  const existente = await repository.findAssociacao(campanhaId, voluntarioId);
  if (existente) throw new Error('Este voluntário já está associado a esta campanha.');

  await repository.associarVoluntario(campanhaId, voluntarioId);
}

async function removerVoluntario(campanhaId, voluntarioId) {
  await repository.removerVoluntario(campanhaId, voluntarioId);
}

// --- Resultados (RF_24) ---

async function listarAtendimentos(campanhaId) {
  return repository.listAtendimentos(campanhaId);
}

async function listarDistribuicoes(campanhaId) {
  return repository.listDistribuicoes(campanhaId);
}

/** Registra um beneficiário atendido na campanha (reaproveita `atendimento`). */
async function registrarAtendimento(campanhaId, dados, usuarioId = null) {
  const campanha = await repository.findById(campanhaId);
  if (!campanha) throw new Error('Campanha não encontrada.');

  // Mesma regra do módulo Beneficiários (RF_07): beneficiário precisa existir
  // e estar ATIVO para receber atendimento.
  const beneficiario = await beneficiariosService.obterAtivoParaAtendimento(dados.beneficiario_id);

  const data = String(dados.data_atendimento || '').trim();
  if (!isDataValida(data)) throw new Error('Data de atendimento inválida.');
  if (data > hojeISO()) throw new Error('A data do atendimento não pode ser futura.');

  await repository.criarAtendimento({
    beneficiarioId: beneficiario.id,
    campanhaId,
    data: `${data} 00:00:00`,
    descricao: String(dados.descricao || '').trim() || null,
    usuarioId,
  });
}

/** Registra uma doação distribuída na campanha (reaproveita RN03 de doações). */
async function registrarDistribuicao(campanhaId, dados, usuarioId = null) {
  return doacoesService.registrarDistribuicao(dados, usuarioId, campanhaId);
}

export {
  listar,
  obter,
  criar,
  atualizar,
  excluir,
  listarVoluntarios,
  listarVoluntariosDisponiveis,
  associarVoluntario,
  removerVoluntario,
  listarAtendimentos,
  listarDistribuicoes,
  registrarAtendimento,
  registrarDistribuicao,
};
