// auth.routes.js — rotas públicas de autenticação (RF_01, RF_02, RF_03) e cadastro público.
import express from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import * as controller from './auth.controller.js';
import rateLimit from 'express-rate-limit';

const router = express.Router();

// Rate limiter para POST /cadastro (5 req/hora por IP, desativado em teste)
const cadastroLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { erro: 'Muitas tentativas. Tente novamente mais tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.APP_ENV === 'test',
});

// Proteção contra força bruta no login: 10 tentativas com erro a cada 15 min
// por IP + e-mail. Logins bem-sucedidos não contam. Desativado em teste.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    `${req.ip}|${String(req.body?.email || '')
      .trim()
      .toLowerCase()}`,
  skip: () => process.env.APP_ENV === 'test',
  handler: (req, res) =>
    res.status(429).render('auth/login', {
      title: 'Entrar',
      email: req.body?.email || '',
      erro: 'Muitas tentativas de login. Aguarde 15 minutos e tente novamente.',
    }),
});

router.get('/login', controller.renderLoginForm);
router.post('/login', loginLimiter, controller.login);
router.post('/logout', controller.logout);

// Cadastro público de voluntário (fora do requireAuth)
router.get('/cadastro', controller.renderCadastro);
router.post('/cadastro', cadastroLimiter, controller.cadastrarPublico);

// Troca de senha do usuário autenticado (RF_02).
router.get('/change-password', requireAuth, controller.changePasswordForm);
router.post('/change-password', requireAuth, controller.changePassword);

// Recuperação de senha (RF_03): solicitação de link + redefinição por token.
router.get('/forgot-password', controller.forgotPassword);
router.post('/forgot-password', controller.solicitarRecuperacao);
router.get('/reset-password', controller.renderResetPassword);
router.post('/reset-password', controller.resetPassword);

export default router;
