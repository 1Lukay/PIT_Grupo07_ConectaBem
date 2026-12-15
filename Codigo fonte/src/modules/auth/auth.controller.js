// auth.controller.js — handlers de login/logout, recuperação de senha e cadastro público.
import * as authService from './auth.service.js';
import * as voluntariosService from '../voluntarios/voluntarios.service.js';

function renderLoginForm(req, res) {
  res.render('auth/login', { title: 'Entrar', email: '' });
}

async function login(req, res) {
  const { email, senha } = req.body || {};

  let usuario;
  try {
    usuario = await authService.autenticar(email, senha);
  } catch (err) {
    if (err instanceof authService.CadastroPendenteError) {
      return res.status(403).render('auth/login', {
        title: 'Entrar',
        email: email || '',
        erro: err.message,
      });
    }
    console.error('[auth] falha ao autenticar:', err);
    return res.status(500).render('pages/error', {
      title: 'Erro 500',
      status: 500,
      message: 'Não foi possível processar o login.',
    });
  }

  if (!usuario) {
    return res.status(401).render('auth/login', {
      title: 'Entrar',
      email: email || '',
      erro: 'E-mail ou senha inválidos.',
    });
  }

  // Regenera o id de sessão ao autenticar (mitiga fixation).
  req.session.regenerate((err) => {
    if (err) {
      return res.status(500).render('pages/error', {
        title: 'Erro 500',
        status: 500,
        message: 'Não foi possível iniciar a sessão.',
      });
    }
    req.session.user = usuario;
    return res.redirect('/');
  });
}

function logout(req, res) {
  req.session.destroy(() => {
    res.redirect('/login');
  });
}

function changePasswordForm(req, res) {
  res.render('auth/change-password', { title: 'Trocar senha', erro: null });
}

async function changePassword(req, res) {
  const { senhaAtual, novaSenha, confirmacao } = req.body || {};

  try {
    const usuario = await authService.trocarSenha(
      req.session.user.id,
      senhaAtual,
      novaSenha,
      confirmacao,
    );

    // Renova a sessão após trocar a senha (mitiga fixation/reuso).
    req.session.regenerate((err) => {
      if (err) {
        return res.status(500).render('pages/error', {
          title: 'Erro 500',
          status: 500,
          message: 'A senha foi alterada, mas não foi possível renovar a sessão. Entre novamente.',
        });
      }
      req.session.user = usuario;
      req.session.flash = { type: 'success', message: 'Senha alterada com sucesso.' };
      return res.redirect('/');
    });
  } catch (err) {
    if (err.status === 400) {
      return res.status(400).render('auth/change-password', {
        title: 'Trocar senha',
        erro: err.message,
      });
    }
    console.error('[auth] falha ao trocar senha:', err);
    return res.status(500).render('pages/error', {
      title: 'Erro 500',
      status: 500,
      message: 'Não foi possível trocar a senha.',
    });
  }
}

function forgotPassword(req, res) {
  res.render('auth/forgot-password', {
    title: 'Recuperar senha',
    ttlMinutos: authService.TOKEN_TTL_MINUTOS,
  });
}

/**
 * POST /forgot-password (RF_03). A resposta é sempre neutra ("se o e-mail
 * estiver cadastrado..."), independentemente de a conta existir — evita vazar
 * a existência de contas (LGPD, §11.3).
 */
async function solicitarRecuperacao(req, res) {
  try {
    await authService.solicitarRecuperacao(req.body?.email);
  } catch (err) {
    // Falha de envio não deve impedir a resposta neutra ao usuário.
    console.error('[auth] falha ao processar recuperação de senha:', err);
  }
  res.render('auth/forgot-password', {
    title: 'Recuperar senha',
    mensagem: 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.',
    ttlMinutos: authService.TOKEN_TTL_MINUTOS,
  });
}

async function renderResetPassword(req, res) {
  const token = String(req.query.token || '');
  const valido = await authService.validarTokenReset(token);
  if (!valido) {
    return res.status(400).render('auth/reset-password', {
      title: 'Redefinir senha',
      tokenInvalido: true,
    });
  }
  return res.render('auth/reset-password', {
    title: 'Redefinir senha',
    token,
    tokenInvalido: false,
  });
}

async function resetPassword(req, res) {
  const { token, senha, senha_confirmacao } = req.body || {};
  try {
    await authService.redefinirSenha(token, senha, senha_confirmacao);
  } catch (err) {
    return res.status(400).render('auth/reset-password', {
      title: 'Redefinir senha',
      token: String(token || ''),
      tokenInvalido: false,
      erro: err.message,
    });
  }
  req.session.flash = {
    type: 'success',
    message: 'Senha redefinida com sucesso. Entre com a nova senha.',
  };
  return res.redirect('/login');
}

// Cadastro público de voluntário
function renderCadastro(req, res) {
  if (req.session?.user) {
    return res.redirect('/');
  }
  res.render('auth/cadastro', { title: 'Quero ser voluntário(a)', erro: null, form: {} });
}

async function cadastrarPublico(req, res) {
  try {
    await voluntariosService.cadastrarPublico(req.body);
    req.session.flash = {
      type: 'success',
      message: 'Cadastro enviado! Aguarde a aprovação do administrador.',
    };
    return res.redirect('/login');
  } catch (err) {
    return res.status(400).render('auth/cadastro', {
      title: 'Quero ser voluntário(a)',
      erro: err.message,
      form: req.body,
    });
  }
}

export {
  renderLoginForm,
  login,
  logout,
  changePasswordForm,
  changePassword,
  forgotPassword,
  solicitarRecuperacao,
  renderResetPassword,
  resetPassword,
  renderCadastro,
  cadastrarPublico,
};
