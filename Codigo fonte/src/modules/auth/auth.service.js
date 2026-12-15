// auth.service.js — lógica de autenticação (RF_01) e recuperação de senha (RF_03).
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import * as mailer from '../../utils/mailer.js';
import { senhaForte } from '../../utils/senha.js';
import * as repository from './auth.repository.js';

/** Escapa texto para inserir no HTML do e-mail (o nome vem do cadastro público). */
function escapeHtml(texto) {
  return String(texto ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

/** Erro de login para conta pendente de aprovação (só após validar a senha). */
class CadastroPendenteError extends Error {
  constructor() {
    super('Cadastro aguardando aprovação do administrador.');
    this.name = 'CadastroPendenteError';
    this.status = 403;
  }
}

/** Erro de validação com mensagem amigável (HTTP 400). */
function erroValidacao(mensagem) {
  const erro = new Error(mensagem);
  erro.status = 400;
  return erro;
}

/** Validade curta do link de recuperação (RF_03) — decisão Sprint 5. */
const TOKEN_TTL_MINUTOS = 30;

/** Hash SHA-256 do token em claro — é o que fica persistido no banco. */
function sha256Hash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Gera um token de recuperação criptograficamente aleatório. Retorna o token
 * em claro (para o e-mail), seu hash (para o banco) e a data de expiração.
 * Função pura (determinística quanto ao formato; testável por injeção).
 */
function gerarTokenReset(agora = new Date()) {
  const token = crypto.randomBytes(32).toString('hex');
  return {
    token,
    tokenHash: sha256Hash(token),
    expiraEm: new Date(agora.getTime() + TOKEN_TTL_MINUTOS * 60 * 1000),
  };
}

/** Diz se um registro de reset está expirado na data de referência. */
function tokenExpirado(expiresAt, agora = new Date()) {
  return new Date(expiresAt).getTime() <= agora.getTime();
}

/**
 * Autentica um usuário por e-mail/senha. Retorna os dados do usuário (sem o
 * hash) em caso de sucesso, ou null quando as credenciais são inválidas.
 *
 * A conta PENDENTE só é revelada depois que a senha confere — assim, senha
 * errada continua com a mensagem genérica (não vaza a existência da conta).
 * INATIVO permanece com o comportamento anterior (credenciais inválidas).
 */
async function autenticar(email, senha) {
  const emailNormalizado = String(email || '')
    .trim()
    .toLowerCase();
  if (!emailNormalizado || !senha) return null;

  const usuario = await repository.findByEmailParaLogin(emailNormalizado);
  if (!usuario) return null;

  const senhaValida = await bcrypt.compare(senha, usuario.senha_hash);
  if (!senhaValida) return null;

  if (usuario.status === 'PENDENTE') throw new CadastroPendenteError();
  if (usuario.status === 'INATIVO' || usuario.ativo !== 1) return null;

  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
  };
}

/**
 * Troca a senha do usuário autenticado. Valida a senha atual via bcrypt e a
 * nova senha com a mesma regra de força dos demais fluxos.
 */
async function trocarSenha(usuarioId, senhaAtual, novaSenha, confirmacao) {
  const usuario = await repository.findById(usuarioId);
  const senhaConfere =
    usuario && (await bcrypt.compare(String(senhaAtual || ''), usuario.senha_hash));
  if (!senhaConfere) throw erroValidacao('A senha atual está incorreta.');

  if (!senhaForte(novaSenha)) {
    throw erroValidacao('A nova senha deve ter ao menos 8 caracteres, com letras e números.');
  }
  if (novaSenha !== confirmacao) throw erroValidacao('As senhas não conferem.');

  const senhaHash = await bcrypt.hash(novaSenha, env.security.bcryptCost);
  await repository.atualizarSenha(usuarioId, senhaHash);
  // Trocar a senha invalida links de recuperação pendentes (uso único).
  await repository.invalidarResetsPendentes(usuarioId);

  return {
    id: usuario.id,
    nome: usuario.nome,
    email: usuario.email,
    perfil: usuario.perfil,
  };
}

/**
 * Inicia o fluxo de recuperação de senha (RF_03). Resolve silenciosamente
 * mesmo quando o e-mail não existe — a resposta ao usuário é sempre a mesma,
 * para não vazar a existência de contas (LGPD, §11.3).
 */
async function solicitarRecuperacao(email) {
  const emailNormalizado = String(email || '')
    .trim()
    .toLowerCase();
  if (!emailNormalizado) return;

  const usuario = await repository.findByEmail(emailNormalizado);
  if (!usuario) return;

  const { token, tokenHash, expiraEm } = gerarTokenReset();
  // Só o link mais recente pode ser usado.
  await repository.invalidarResetsPendentes(usuario.id);
  await repository.criarReset({ usuarioId: usuario.id, tokenHash, expiraEm });

  const link = `${env.mail.baseUrl}/reset-password?token=${token}`;
  await mailer.enviarEmail({
    para: usuario.email,
    assunto: `${env.app.name} — Recuperação de senha`,
    texto:
      `Olá, ${usuario.nome}.\n\n` +
      `Recebemos uma solicitação de recuperação de senha. Para definir uma nova senha, acesse:\n` +
      `${link}\n\n` +
      `O link é válido por ${TOKEN_TTL_MINUTOS} minutos. Se você não solicitou, ignore este e-mail.\n`,
    html:
      `<p>Olá, <strong>${escapeHtml(usuario.nome)}</strong>.</p>` +
      `<p>Recebemos uma solicitação de recuperação de senha. Para definir uma nova senha, acesse o link abaixo:</p>` +
      `<p><a href="${link}">${link}</a></p>` +
      `<p>O link é válido por ${TOKEN_TTL_MINUTOS} minutos. Se você não solicitou, ignore este e-mail.</p>`,
  });
}

/**
 * Valida um token de recuperação (em claro). Retorna o registro de reset
 * quando válido, ou null quando inexistente, usado ou expirado.
 */
async function validarTokenReset(token) {
  if (!token) return null;
  const reset = await repository.findResetPorHash(sha256Hash(token));
  if (!reset || reset.used_at || tokenExpirado(reset.expires_at)) return null;
  return reset;
}

/**
 * Redefine a senha do usuário a partir de um token válido. Lança Error com
 * mensagem amigável em caso de token inválido ou senha fraca/divergente.
 */
async function redefinirSenha(token, senha, senhaConfirmacao) {
  if (!senhaForte(senha)) {
    throw new Error('A senha deve ter ao menos 8 caracteres, com letras e números.');
  }
  if (senha !== senhaConfirmacao) {
    throw new Error('As senhas não conferem.');
  }

  const reset = await validarTokenReset(token);
  if (!reset) {
    throw new Error('Link de recuperação inválido ou expirado. Solicite um novo.');
  }

  const senhaHash = await bcrypt.hash(senha, env.security.bcryptCost);
  await repository.atualizarSenha(reset.usuario_id, senhaHash);
  await repository.marcarResetUsado(reset.id);
}

export {
  autenticar,
  trocarSenha,
  CadastroPendenteError,
  solicitarRecuperacao,
  validarTokenReset,
  redefinirSenha,
  gerarTokenReset,
  sha256Hash,
  tokenExpirado,
  TOKEN_TTL_MINUTOS,
};
