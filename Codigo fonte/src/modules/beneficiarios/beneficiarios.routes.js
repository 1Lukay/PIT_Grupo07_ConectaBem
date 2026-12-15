// beneficiarios.routes.js — rotas de beneficiários (RF_05–08, UC03).
//
// Todas exigem login (requireAuth global em app.js). Matriz §12.2:
//   ADMINISTRADOR e COLABORADOR: consultar, cadastrar, editar, ver detalhe e
//     registrar atendimento;
//   somente ADMINISTRADOR: inativar/reativar e excluir (403 para colaborador,
//     inclusive se a URL for digitada manualmente).
// Dados pessoais sensíveis (situação socioeconômica): consultas e alterações
// são registradas no audit_log (LGPD §11.3) — apenas metadados, nunca o CPF.
import express from 'express';
import * as controller from './beneficiarios.controller.js';
import { auditAccess } from '../../middlewares/audit.js';
import { authorize } from '../../middlewares/auth.js';

const router = express.Router();
const somenteAdmin = authorize('ADMINISTRADOR');

router.get('/', auditAccess('beneficiario', 'CONSULTA'), controller.listar);
router.get('/novo', controller.formularioNovo);

// Relatório de Beneficiários (RF_S07): tela para os dois perfis; exportação
// (PDF/planilha) só para o ADMINISTRADOR — verificada no controller. Fica
// antes de '/:id' para não ser confundido com um id.
router.get('/relatorio', auditAccess('beneficiario', 'CONSULTA'), controller.gerarRelatorio);
router.post('/', auditAccess('beneficiario', 'CRIACAO'), controller.criar);

router.get('/:id', auditAccess('beneficiario', 'CONSULTA'), controller.detalhar);
router.get('/:id/editar', auditAccess('beneficiario', 'CONSULTA'), controller.formularioEditar);
router.put('/:id', auditAccess('beneficiario', 'EDICAO'), controller.atualizar);
router.patch('/:id', auditAccess('beneficiario', 'EDICAO'), controller.atualizar);

router.post(
  '/:id/atendimentos',
  auditAccess('beneficiario', 'EDICAO'),
  controller.registrarAtendimento,
);

router.post(
  '/:id/status',
  somenteAdmin,
  auditAccess('beneficiario', 'EDICAO'),
  controller.alterarStatus,
);
router.delete('/:id', somenteAdmin, auditAccess('beneficiario', 'EXCLUSAO'), controller.excluir);

export default router;
