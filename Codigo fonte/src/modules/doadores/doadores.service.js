// doadores.service.js — regras de gestão de doadores (RF_09–12).
// Documento: CPF (PF, 11 dígitos) ou CNPJ (PJ, 14 dígitos), validados com
// dígitos verificadores; unicidade via constraint + verificação amigável.
import { somenteDigitos, validarCpf, validarCnpj } from '../../utils/documento.js';
import * as repository from './doadores.repository.js';

function normalizarDados(dados) {
  const nome = String(dados.nome || '').trim();
  const tipoDoador = dados.tipo_doador;
  const documento = somenteDigitos(dados.documento);

  if (!nome) throw new Error('Nome/razão social é obrigatório.');
  if (tipoDoador !== 'PF' && tipoDoador !== 'PJ') throw new Error('Tipo de doador inválido.');
  if (!documento) throw new Error('CPF/CNPJ é obrigatório.');

  if (tipoDoador === 'PF' && !validarCpf(documento)) {
    throw new Error('CPF inválido.');
  }
  if (tipoDoador === 'PJ' && !validarCnpj(documento)) {
    throw new Error('CNPJ inválido.');
  }

  return {
    nome,
    tipoDoador,
    documento,
    telefone: String(dados.telefone || '').trim() || null,
    endereco: String(dados.endereco || '').trim() || null,
  };
}

async function listar(filtros) {
  return repository.list(filtros);
}

async function obter(id) {
  return repository.findById(id);
}

/**
 * RF_10 — detalhe do doador com o histórico de doações e um resumo por tipo.
 * Devolve null quando o doador não existe (ou foi excluído).
 */
async function obterHistorico(id) {
  const doador = await repository.findById(id);
  if (!doador) return null;
  const [doacoes, resumo] = await Promise.all([
    repository.listDoacoes(id),
    repository.resumoDoacoes(id),
  ]);
  return {
    doador,
    doacoes,
    resumo,
    totalDoacoes: doacoes.length,
    ultimaDoacao: doacoes.length ? doacoes[0].data_doacao : null,
  };
}

async function criar(dados) {
  const normalizado = normalizarDados(dados);

  const existente = await repository.findByDocumento(normalizado.documento);
  if (existente) throw new Error('Já existe um doador com este CPF/CNPJ.');

  try {
    return await repository.create(normalizado);
  } catch (err) {
    // O UNIQUE do banco também considera doadores excluídos (soft delete):
    // antes o usuário via a mensagem crua do MySQL ("Duplicate entry...").
    if (err.code === 'ER_DUP_ENTRY') {
      throw new Error(
        'Este CPF/CNPJ pertence a um doador excluído do cadastro. Procure um administrador.',
      );
    }
    throw err;
  }
}

async function atualizar(id, dados) {
  const atual = await repository.findById(id);
  if (!atual) throw new Error('Doador não encontrado.');
  const normalizado = normalizarDados(dados);

  const existente = await repository.findByDocumento(normalizado.documento, id);
  if (existente) throw new Error('Já existe outro doador com este CPF/CNPJ.');

  try {
    await repository.update(id, normalizado);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      throw new Error('Este CPF/CNPJ já pertence a outro doador (ativo ou excluído).');
    }
    throw err;
  }
}

async function excluir(id) {
  const afetados = await repository.softDelete(id);
  if (!afetados) {
    const erro = new Error('Doador não encontrado.');
    erro.status = 404;
    throw erro;
  }
}

export { listar, obter, obterHistorico, criar, atualizar, excluir };
