// perfil.service.js — regras de perfil do usuário.
import * as repository from './perfil.repository.js';

function normalizarDados(dados) {
  return {
    telefone: String(dados.telefone || '').trim() || null,
    especialidade: String(dados.especialidade || '').trim() || null,
    disponibilidade: String(dados.disponibilidade || '').trim() || null,
    data_nascimento: dados.data_nascimento ? String(dados.data_nascimento).trim() || null : null,
    observacoes: String(dados.observacoes || '').trim() || null,
  };
}

function validarNome(nome) {
  const n = String(nome || '').trim();
  if (!n) throw new Error('Nome é obrigatório.');
  if (n.length > 255) throw new Error('Nome deve ter no máximo 255 caracteres.');
  return n;
}

async function obterPerfil(usuarioId) {
  return repository.obterPorUsuarioId(usuarioId);
}

async function atualizarPerfil(usuarioId, dados) {
  const normalizado = normalizarDados(dados);
  const perfil = await repository.obterPorUsuarioId(usuarioId);
  if (!perfil) throw new Error('Perfil não encontrado.');

  if (dados.nome !== undefined) {
    const nomeValidado = validarNome(dados.nome);
    await repository.atualizarUsuario(usuarioId, nomeValidado);
  }

  if (perfil.voluntario_id) {
    await repository.atualizarVoluntario(perfil.voluntario_id, normalizado);
  }

  return repository.obterPorUsuarioId(usuarioId);
}

export { obterPerfil, atualizarPerfil };
