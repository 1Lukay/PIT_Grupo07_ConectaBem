
// app.js — bootstrap do Express (server-rendered com EJS + Bootstrap).
//
// Exporta a aplicação para permitir testes com Supertest.
// O servidor HTTP é iniciado em src/server.js.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import expressLayouts from 'express-ejs-layouts';
import methodOverride from 'method-override';

import { env } from './config/env.js';
import { sessionMiddleware } from './config/session.js';
import {
  requireAuth,
  exposeCurrentUser
} from './middlewares/auth.js';
import {
  notFoundHandler,
  errorHandler
} from './middlewares/errorHandler.js';
import { protegerRouter } from './utils/asyncHandler.js';

import {
  formatarDataBR,
  formatarDataHoraBR,
  hojeISO
} from './utils/datas.js';

import {
  formatarCpf,
  formatarTelefone,
  formatarMoeda,
  iniciais
} from './utils/formatacao.js';

import authRoutes from './modules/auth/auth.routes.js';
import usuariosRoutes from './modules/usuarios/usuarios.routes.js';
import beneficiariosRoutes from './modules/beneficiarios/beneficiarios.routes.js';
import doadoresRoutes from './modules/doadores/doadores.routes.js';
import doacoesRoutes from './modules/doacoes/doacoes.routes.js';
import estoqueRoutes from './modules/estoque/estoque.routes.js';
import voluntariosRoutes from './modules/voluntarios/voluntarios.routes.js';
import campanhasRoutes from './modules/campanhas/campanhas.routes.js';
import cursosRoutes from './modules/cursos/cursos.routes.js';
import matriculasRoutes from './modules/matriculas/matriculas.routes.js';
import frequenciaRoutes from './modules/frequencia/frequencia.routes.js';
import certificadosRoutes from './modules/certificados/certificados.routes.js';
import relatoriosRoutes from './modules/relatorios/relatorios.routes.js';
import perfilRoutes from './modules/perfil/perfil.routes.js';

import * as dashboardController from './modules/dashboard/dashboard.controller.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

// Configuração de proxy em produção.
if (env.app.env === 'production') {
  app.set('trust proxy', 1);
}

// Configuração das views.
app.set('view engine', 'ejs');
app.set('views', path.resolve(__dirname, 'views'));

app.use(expressLayouts);
app.set('layout', 'layouts/main');

// Leitura dos dados enviados pelos formulários.
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Conversão do método POST para PUT ou DELETE,
// utilizando o campo oculto _method dos formulários.
app.use(methodOverride((req) => {
  if (req.body && req.body._method) {
    return req.body._method;
  }

  return undefined;
}));

// Arquivos públicos.
app.use('/public', express.static(path.resolve(__dirname, 'public')));

// Sessão e autenticação.
app.use(sessionMiddleware);
app.use(exposeCurrentUser);

// Mensagens temporárias e informações compartilhadas com as views.
app.use((req, res, next) => {
  res.locals.flash = req.session?.flash || null;

  if (req.session?.flash) {
    delete req.session.flash;
  }

  res.locals.campanhasPage = req.path.startsWith('/campanhas');
  res.locals.beneficiariosPage = req.path.startsWith('/beneficiarios');

  next();
});

// Configurações globais.
app.locals.appName = env.app.name;
app.locals.appEnv = env.app.env;

app.locals.formatarDataBR = formatarDataBR;
app.locals.formatarDataHoraBR = formatarDataHoraBR;
app.locals.formatarCpf = formatarCpf;
app.locals.formatarTelefone = formatarTelefone;
app.locals.formatarMoeda = formatarMoeda;
app.locals.iniciais = iniciais;
app.locals.hojeISO = hojeISO;

// Rotas públicas.
app.use(authRoutes);

// Todas as rotas abaixo exigem autenticação.
app.use(requireAuth);

// Página inicial.
app.get('/', dashboardController.exibir);

// Módulos do sistema.
app.use('/usuarios', usuariosRoutes);
app.use('/beneficiarios', beneficiariosRoutes);
app.use('/doadores', doadoresRoutes);
app.use('/doacoes', doacoesRoutes);
app.use('/estoque', estoqueRoutes);
app.use('/voluntarios', voluntariosRoutes);
app.use('/campanhas', campanhasRoutes);
app.use('/cursos', cursosRoutes);
app.use('/matriculas', matriculasRoutes);
app.use('/frequencia', frequenciaRoutes);
app.use('/certificados', certificadosRoutes);
app.use('/relatorios', relatoriosRoutes);
app.use('/', perfilRoutes);

// Tratamento de erros e páginas não encontradas.
app.use(notFoundHandler);
app.use(errorHandler);

// Encaminhamento de erros assíncronos.
protegerRouter(app._router);

export { app };
