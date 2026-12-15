// middlewares/auth.js — controle de autenticação (RN05) e autorização (§12.2).
import { pool } from '../config/db.js';

/**
 * Exige usuário autenticado. Redireciona para /login quando não há sessão
 * (requisições HTML); responde 401 para requisições que pedem JSON.
 *
 * A cada requisição o usuário da sessão é revalidado no banco: se ele foi
 * desativado, excluído ou teve o perfil alterado por um administrador, a
 * mudança vale imediatamente (antes a sessão antiga continuava valendo por até
 * 8 horas com o perfil anterior).
 */
async function requireAuth(req, res, next) {
  const sessaoUser = req.session?.user;
  if (!sessaoUser) return negarNaoAutenticado(req, res);

  try {
    const [rows] = await pool.query(
      'SELECT `id`, `nome`, `email`, `perfil`, `status`, `ativo` FROM `usuario` ' +
        'WHERE `id` = ? AND `deleted_at` IS NULL LIMIT 1',
      [sessaoUser.id],
    );
    const atual = rows[0];
    if (!atual || atual.ativo !== 1 || atual.status !== 'ATIVO') {
      return req.session.destroy(() => negarNaoAutenticado(req, res));
    }
    if (atual.perfil !== sessaoUser.perfil || atual.nome !== sessaoUser.nome) {
      req.session.user = { ...sessaoUser, nome: atual.nome, perfil: atual.perfil };
    }
    res.locals.currentUser = req.session.user;
    return next();
  } catch (err) {
    return next(err);
  }
}

function negarNaoAutenticado(req, res) {
  if (req.accepts('html') && !req.path.startsWith('/api')) {
    return res.redirect('/login');
  }
  return res.status(401).json({ error: 'Não autenticado.' });
}

/**
 * Restringe o acesso a um ou mais perfis. Devolve 403 quando o usuário
 * autenticado não possui nenhum dos perfis permitidos.
 * @param  {...string} perfis perfis permitidos (ex.: 'ADMINISTRADOR')
 */
function authorize(...perfis) {
  return (req, res, next) => {
    const perfil = req.session?.user?.perfil;
    if (!perfil || !perfis.includes(perfil)) {
      if (req.accepts('html')) {
        return res.status(403).render('pages/error', {
          title: 'Acesso negado',
          status: 403,
          message: 'Você não tem permissão para acessar este recurso.',
        });
      }
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    return next();
  };
}

/**
 * Disponibiliza `req.session.user` em `res.locals.currentUser` para as views
 * (controle de visibilidade na navegação).
 */
function exposeCurrentUser(req, res, next) {
  res.locals.currentUser = req.session?.user || null;
  next();
}

export { requireAuth, authorize, exposeCurrentUser };
