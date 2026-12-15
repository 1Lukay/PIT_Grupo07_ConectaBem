// perfil.routes.js — rotas de perfil do usuário logado.
import express from 'express';
import { requireAuth } from '../../middlewares/auth.js';
import * as controller from './perfil.controller.js';

const router = express.Router();

router.get('/meu-perfil', requireAuth, controller.mostrar);
router.post('/meu-perfil', requireAuth, controller.atualizar);

export default router;
