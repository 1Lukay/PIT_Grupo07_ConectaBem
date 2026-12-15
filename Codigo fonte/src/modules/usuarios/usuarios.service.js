
import bcrypt from 'bcryptjs';
import * as repository from './usuarios.repository.js';
import { senhaForte } from '../../utils/senha.js';
import { env } from '../../config/env.js';

const PERFIS = ['ADMINISTRADOR', 'COLABORADOR', 'VOLUNTARIO'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emailValido(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

/** Normaliza e valida os dados; lança Error com mensagem amigável em falha. */
function validarDados(dados, { obrigaSenha }) {
  const nome = String(dados.nome || '').trim();
  const email = String(dados.email || '').trim().toLowerCase();
  const perfil = dados.perfil;
  const senha = String(dados.senha || '');

  if (!nome) throw new Error('Nome é obrigatório.');
  if (!emailValido(email)) throw new Error('E-mail inválido.');
  if (!PERFIS.includes(perfil)) throw new Error('Perfil inválido.');

  if ((obrigaSenha || senha) && !senhaForte(senha)) {
    throw new Error('A senha deve ter ao menos 8 caracteres, com letras e números.');
  }

  return { nome, email, perfil, senha: senha || null };
}

/** Conta administradores ativos (status=ATIVO). */
async function contarAdminsAtivos() {
  const [rows] = await repository.pool.query(
    'SELECT COUNT(*) AS c FROM `usuario` WHERE `perfil` = ? AND `status` = ? AND `deleted_at` IS NULL',
    ['ADMINISTRADOR', 'ATIVO'],
  );

  return Number(rows[0]?.c ?? 0);
}

async function listar({ q = '' } = {}) {
  return repository.list({ q });
}

async function obter(id) {
  return repository.findById(id);
}

async function criar(dados) {
  const normalizado = validarDados(dados, { obrigaSenha: true });

  const existente = await repository.findByEmail(normalizado.email);
  if (existente) throw new Error('Já existe um usuário com este e-mail.');

  const senhaHash = await bcrypt.hash(normalizado.senha, env.security.bcryptCost);

  return repository.create({
    nome: normalizado.nome,
    email: normalizado.email,
    senhaHash,
    perfil: normalizado.perfil,
  });
}

async function atualizar(id, dados) {
  const normalizado = validarDados(dados, { obrigaSenha: false });

  const existente = await repository.findByEmail(normalizado.email, id);
  if (existente) throw new Error('Já existe outro usuário com este e-mail.');

  const usuarioAtual = await repository.findById(id);
  if (!usuarioAtual) throw new Error('Usuário não encontrado.');

  // Proteção: não permitir rebaixar o último administrador ativo.
  if (
    usuarioAtual.perfil === 'ADMINISTRADOR' &&
    normalizado.perfil !== 'ADMINISTRADOR'
  ) {
    const adminsAtivos = await contarAdminsAtivos();

    if (adminsAtivos <= 1) {
      throw new Error('Não é possível alterar o perfil do último administrador ativo.');
    }
  }

  const mudouEmail = usuarioAtual.email !== normalizado.email;
  const temSenhaNova = normalizado.senha !== null;

  const senhaHash = temSenhaNova
    ? await bcrypt.hash(normalizado.senha, env.security.bcryptCost)
    : null;

  await repository.update(id, {
    nome: normalizado.nome,
    email: normalizado.email,
    perfil: normalizado.perfil,
    senhaHash,
  });

  if (mudouEmail || temSenhaNova) {
    await repository.invalidarResetsPendentes(id);
  }

  return {
    id: Number(id),
    nome: normalizado.nome,
    email: normalizado.email,
    perfil: normalizado.perfil,
  };
}

async function alternarAtivo(id, ativo, solicitanteId = null) {
  if (solicitanteId !== null && Number(solicitanteId) === Number(id)) {
    throw new Error('Não é possível desativar o próprio usuário.');
  }

  const usuario = await repository.findById(id);
  if (!usuario) throw new Error('Usuário não encontrado.');

  if (!ativo && usuario.perfil === 'ADMINISTRADOR' && usuario.status === 'ATIVO') {
    const adminsAtivos = await contarAdminsAtivos();

    if (adminsAtivos <= 1) {
      throw new Error('Não é possível desativar o último administrador ativo.');
    }
  }

  await repository.setAtivo(id, ativo);

  if (!ativo) {
    await repository.invalidarResetsPendentes(id);
  }
}

async function excluir(id, solicitanteId = null) {
  if (solicitanteId !== null && Number(solicitanteId) === Number(id)) {
    throw new Error('Não é possível excluir o próprio usuário.');
  }

  const usuario = await repository.findById(id);
  if (!usuario) throw new Error('Usuário não encontrado.');

  if (usuario.perfil === 'ADMINISTRADOR' && usuario.status === 'ATIVO') {
    const adminsAtivos = await contarAdminsAtivos();

    if (adminsAtivos <= 1) {
      throw new Error('Não é possível excluir o último administrador ativo.');
    }
  }

  await repository.invalidarResetsPendentes(id);
  await repository.softDelete(id);
}

export { listar, obter, criar, atualizar, alternarAtivo, excluir };
