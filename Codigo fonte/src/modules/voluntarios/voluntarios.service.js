// voluntarios.service.js — regras de gestão de voluntários (RF_18–21, RN04).
import { somenteDigitos, validarCpf } from '../../utils/documento.js';
import * as repository from './voluntarios.repository.js';
import * as usuariosRepository from '../usuarios/usuarios.repository.js';
import { pool } from '../../config/db.js';
import bcrypt from 'bcryptjs';
import { senhaForte } from '../../utils/senha.js';
import { env } from '../../config/env.js';

function normalizarDados(dados) {
  const nome = String(dados.nome || '').trim();
  const cpf = somenteDigitos(dados.cpf);
  const dataNascimento = dados.data_nascimento ? String(dados.data_nascimento).trim() : null;
  const observacoes = dados.observacoes ? String(dados.observacoes).trim() : null;

  if (!nome) throw new Error('Nome é obrigatório.');
  if (!cpf) throw new Error('CPF é obrigatório.');
  if (!validarCpf(cpf)) throw new Error('CPF inválido.');

  if (dataNascimento) {
    const dt = new Date(dataNascimento + 'T00:00:00');
    if (isNaN(dt.getTime())) throw new Error('Data de nascimento inválida.');
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    if (dt > hoje) throw new Error('Data de nascimento não pode ser futura.');
  }

  if (observacoes && observacoes.length > 1000) {
    throw new Error('Observações devem ter no máximo 1000 caracteres.');
  }

  return {
    nome,
    cpf,
    telefone: String(dados.telefone || '').trim() || null,
    especialidade: String(dados.especialidade || '').trim() || null,
    disponibilidade: String(dados.disponibilidade || '').trim() || null,
    data_nascimento: dataNascimento,
    observacoes,
  };
}

async function listar(filtros) {
  return repository.list(filtros);
}

async function obter(id) {
  return repository.findById(id);
}

async function listarCampanhas(id) {
  return repository.listCampanhas(id);
}

async function criar(dados) {
  const normalizado = normalizarDados(dados);

  const existente = await repository.findByCpf(normalizado.cpf);
  if (existente) throw new Error('Já existe um voluntário com este CPF.');

  return repository.create(normalizado);
}

async function atualizar(id, dados) {
  const normalizado = normalizarDados(dados);

  const existente = await repository.findByCpf(normalizado.cpf, id);
  if (existente) throw new Error('Já existe outro voluntário com este CPF.');

  await repository.update(id, normalizado);
}

/** Cadastro público: cria usuario (PENDENTE/ativo=0) + voluntario (ativo=0, usuario_id) em transação. */
async function cadastrarPublico(dados) {
  const email = String(dados.email || '')
    .trim()
    .toLowerCase();
  const senha = String(dados.senha || '');
  const senhaConfirmacao = String(dados.senha_confirmacao || '');

  if (!email) throw new Error('E-mail é obrigatório.');
  if (!senha) throw new Error('Senha é obrigatória.');
  if (senha !== senhaConfirmacao) throw new Error('As senhas não conferem.');
  if (!senhaForte(senha))
    throw new Error('A senha deve ter ao menos 8 caracteres, com letras e números.');

  const normalizado = normalizarDados(dados);

  const usuarioExistente = await usuariosRepository.findByEmail(email);
  if (usuarioExistente) throw new Error('Já existe uma conta com este e-mail.');

  const voluntarioExistente = await repository.findByCpf(normalizado.cpf);
  if (voluntarioExistente) throw new Error('Já existe um voluntário com este CPF.');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const senhaHash = await bcrypt.hash(senha, env.security.bcryptCost);
    const usuarioId = await usuariosRepository.create(
      {
        nome: normalizado.nome,
        email,
        senhaHash,
        perfil: 'COLABORADOR',
        status: 'PENDENTE',
      },
      conn,
    );

    await repository.create({ ...normalizado, usuario_id: usuarioId, ativo: 0 }, conn);

    await conn.commit();
    return { usuarioId };
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      if (err.message.includes('uq_usuario_email'))
        throw new Error('Já existe uma conta com este e-mail.');
      if (err.message.includes('uq_voluntario_cpf'))
        throw new Error('Já existe um voluntário com este CPF.');
    }
    throw err;
  } finally {
    conn.release();
  }
}

/** Aprovação: só se voluntário tem usuario_id e usuário está PENDENTE. Transação: voluntario.ativo=1 + usuario ATIVO/ativo=1. */
async function aprovar(id) {
  const voluntario = await repository.findById(id);
  if (!voluntario) throw new Error('Voluntário não encontrado.');
  if (!voluntario.usuario_id) throw new Error('Cadastro não encontrado ou não está pendente.');
  if (voluntario.usuario_status !== 'PENDENTE')
    throw new Error('Cadastro não encontrado ou não está pendente.');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE voluntario SET ativo = 1 WHERE id = ?', [id]);
    await usuariosRepository.aprovar(conn, voluntario.usuario_id);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** Exclusão: se PENDENTE, soft delete dos dois + invalida tokens; se ATIVO, mantém a conta. */
async function excluir(id) {
  const voluntario = await repository.findById(id);
  if (!voluntario) throw new Error('Voluntário não encontrado.');

  if (voluntario.usuario_id && voluntario.usuario_status === 'PENDENTE') {
    // Soft delete do voluntário e do usuário
    await repository.softDelete(id);
    await import('../usuarios/usuarios.repository.js').then((r) =>
      r.softDelete(voluntario.usuario_id),
    );
    await import('../auth/auth.repository.js').then((r) =>
      r.invalidarResetsPendentes(voluntario.usuario_id),
    );
  } else {
    await repository.softDelete(id);
  }
}

export { listar, obter, listarCampanhas, criar, atualizar, cadastrarPublico, aprovar, excluir };
