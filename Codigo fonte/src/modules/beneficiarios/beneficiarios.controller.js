// beneficiarios.controller.js — handlers HTTP de beneficiários (RF_05–08).
//
// Padrão: erros de validação (status 400) re-renderizam o formulário com a
// mensagem; 404 vai para a página de erro; demais erros seguem para o
// errorHandler central (500). Ações bem-sucedidas usam Post/Redirect/Get com
// mensagem flash.
import * as service from './beneficiarios.service.js';
import { parseId } from '../../utils/erros.js';
import { hojeISO, agoraISO, formatarDataBR } from '../../utils/datas.js';
import * as relatorio from './beneficiarios.relatorio.js';
import { gerarPdf, gerarXlsx } from '../../utils/exportacao.js';
import { formatarMoeda } from '../../utils/formatacao.js';

function paginaErro(res, status, message) {
  return res.status(status).render('pages/error', {
    title: status === 404 ? 'Erro 404' : `Erro ${status}`,
    status,
    message,
  });
}

function naoEncontrado(res) {
  return paginaErro(res, 404, 'Beneficiário não encontrado.');
}

function flash(req, type, message) {
  req.session.flash = { type, message };
}

/** Valor padrão do campo datetime-local (agora, sem segundos). */
function agoraParaInput() {
  return agoraISO().slice(0, 16).replace(' ', 'T');
}

// GET /beneficiarios — lista com busca, filtro, ordenação e paginação (RF_08).
async function listar(req, res) {
  const resultado = await service.consultar({
    q: req.query.q,
    status: req.query.status,
    ordem: req.query.ordem,
    pagina: req.query.pagina,
  });
  res.render('beneficiarios/list', {
    title: 'Beneficiários',
    ...resultado,
    // Compatibilidade com views/links antigos.
    q: resultado.filtros.q,
    status: resultado.filtros.status,
  });
}

// GET /beneficiarios/novo
function formularioNovo(req, res) {
  res.render('beneficiarios/form', {
    title: 'Novo beneficiário',
    beneficiario: null,
    erro: null,
    form: {},
    hoje: hojeISO(),
  });
}

// POST /beneficiarios (RF_05)
async function criar(req, res, next) {
  try {
    const id = await service.criar(req.body);
    flash(req, 'success', 'Beneficiário cadastrado com sucesso.');
    return res.redirect(`/beneficiarios/${id}`);
  } catch (err) {
    if (err.status !== 400) return next(err);
    return res.status(400).render('beneficiarios/form', {
      title: 'Novo beneficiário',
      beneficiario: null,
      erro: err.message,
      form: req.body,
      hoje: hojeISO(),
    });
  }
}

// GET /beneficiarios/:id — detalhe + histórico (RF_07).
async function detalhar(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) return naoEncontrado(res);
  try {
    const detalhe = await service.obterDetalhe(id);
    return res.render('beneficiarios/detalhe', {
      title: detalhe.beneficiario.nome,
      ...detalhe,
      erroAtendimento: null,
      formAtendimento: { data_atendimento: agoraParaInput() },
      agoraInput: agoraParaInput(),
    });
  } catch (err) {
    if (err.status === 404) return naoEncontrado(res);
    return next(err);
  }
}

// GET /beneficiarios/:id/editar
async function formularioEditar(req, res) {
  const id = parseId(req.params.id);
  if (!id) return naoEncontrado(res);
  const beneficiario = await service.obter(id);
  if (!beneficiario) return naoEncontrado(res);
  return res.render('beneficiarios/form', {
    title: 'Editar beneficiário',
    beneficiario,
    erro: null,
    form: beneficiario,
    hoje: hojeISO(),
  });
}

// PUT|PATCH /beneficiarios/:id (RF_06)
async function atualizar(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) return naoEncontrado(res);
  try {
    await service.atualizar(id, req.body);
    flash(req, 'success', 'Dados do beneficiário atualizados.');
    return res.redirect(`/beneficiarios/${id}`);
  } catch (err) {
    if (err.status === 404) return naoEncontrado(res);
    if (err.status !== 400) return next(err);
    return res.status(400).render('beneficiarios/form', {
      title: 'Editar beneficiário',
      beneficiario: { id },
      erro: err.message,
      form: req.body,
      hoje: hojeISO(),
    });
  }
}

// POST /beneficiarios/:id/atendimentos (RF_07)
async function registrarAtendimento(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) return naoEncontrado(res);
  try {
    await service.registrarAtendimento(id, req.body, req.session.user?.id ?? null);
    flash(req, 'success', 'Atendimento registrado no histórico.');
    return res.redirect(`/beneficiarios/${id}#atendimentos`);
  } catch (err) {
    if (err.status === 404) return naoEncontrado(res);
    if (err.status !== 400) return next(err);
    try {
      const detalhe = await service.obterDetalhe(id);
      return res.status(400).render('beneficiarios/detalhe', {
        title: detalhe.beneficiario.nome,
        ...detalhe,
        erroAtendimento: err.message,
        formAtendimento: req.body,
        agoraInput: agoraParaInput(),
      });
    } catch (errDetalhe) {
      return next(errDetalhe);
    }
  }
}

// POST /beneficiarios/:id/status — inativar/reativar (ADMINISTRADOR).
async function alterarStatus(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) return naoEncontrado(res);
  try {
    const { ativo } = await service.alterarStatus(id, req.body);
    flash(req, 'success', ativo ? 'Beneficiário reativado.' : 'Beneficiário inativado.');
  } catch (err) {
    if (err.status === 404) return naoEncontrado(res);
    if (err.status !== 400) return next(err);
    flash(req, 'danger', err.message);
  }
  return res.redirect(`/beneficiarios/${id}`);
}

// DELETE /beneficiarios/:id — exclusão lógica (ADMINISTRADOR).
async function excluir(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) return naoEncontrado(res);
  try {
    await service.excluir(id);
    flash(req, 'success', 'Beneficiário excluído. O histórico foi preservado.');
    return res.redirect('/beneficiarios');
  } catch (err) {
    if (err.status === 404) return naoEncontrado(res);
    return next(err);
  }
}

// --- Relatório de Beneficiários (RF_S07) ---

const num1 = (n) =>
  n === null || n === undefined
    ? '—'
    : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** Monta as seções do PDF/planilha a partir do relatório já calculado. */
function secoesExportacao(r) {
  const s = r.resumo;
  const resumo = [
    ['Beneficiários no relatório', s.total],
    ['Ativos', s.ativos],
    ['Inativos', s.inativos],
    ['Média de pessoas por família', num1(s.mediaPessoas)],
    ['Renda familiar média', formatarMoeda(s.rendaMedia)],
    ['Renda per capita média', formatarMoeda(s.rendaPerCapitaMedia)],
    ['Nunca atendidos', s.nuncaAtendidos],
    [
      `Ativos sem atendimento há mais de ${relatorio.DIAS_SEM_ATENDIMENTO} dias`,
      s.semAtendimentoRecente,
    ],
    ['Total de atendimentos', s.totalAtendimentos],
    ['Total de doações recebidas', s.totalDoacoes],
    ['Total de matrículas em cursos', s.totalMatriculas],
  ].map(([indicador, valor]) => ({ indicador, valor }));

  const faixa = (f) => ({ faixa: f.rotulo, total: f.total, percentual: `${num1(f.percentual)}%` });
  const colunasFaixa = [
    { header: 'Faixa', key: 'faixa' },
    { header: 'Beneficiários', key: 'total' },
    { header: '%', key: 'percentual' },
  ];

  const linha = (l) => ({
    nome: l.nome,
    cpf: l.cpf,
    idade: l.idade ?? '—',
    pessoas: l.pessoas_familia ?? '—',
    renda: formatarMoeda(l.renda_familiar),
    per_capita: formatarMoeda(l.renda_per_capita),
    status: l.ativo ? 'Ativo' : 'Inativo',
    ultimo: l.ultimo_atendimento ? formatarDataBR(l.ultimo_atendimento) : 'Nunca',
    atendimentos: l.total_atendimentos,
    doacoes: l.total_doacoes,
    matriculas: l.total_matriculas,
  });

  return [
    {
      subtitulo: 'Resumo',
      colunas: [
        { header: 'Indicador', key: 'indicador' },
        { header: 'Valor', key: 'valor' },
      ],
      linhas: resumo,
    },
    { subtitulo: 'Por faixa de idade', colunas: colunasFaixa, linhas: r.porIdade.map(faixa) },
    { subtitulo: 'Por renda per capita', colunas: colunasFaixa, linhas: r.porRenda.map(faixa) },
    {
      subtitulo: 'Motivos de inativação',
      colunas: [
        { header: 'Motivo', key: 'motivo' },
        { header: 'Beneficiários', key: 'total' },
      ],
      linhas: r.motivos,
    },
    {
      subtitulo: `Sem atendimento há mais de ${relatorio.DIAS_SEM_ATENDIMENTO} dias`,
      colunas: [
        { header: 'Nome', key: 'nome' },
        { header: 'CPF', key: 'cpf' },
        { header: 'Último atendimento', key: 'ultimo' },
      ],
      linhas: r.alerta.map(linha),
    },
    {
      subtitulo: 'Lista de beneficiários',
      colunas: [
        { header: 'Nome', key: 'nome' },
        { header: 'CPF', key: 'cpf' },
        { header: 'Idade', key: 'idade' },
        { header: 'Pessoas na família', key: 'pessoas' },
        { header: 'Renda familiar', key: 'renda' },
        { header: 'Renda per capita', key: 'per_capita' },
        { header: 'Status', key: 'status' },
        { header: 'Último atendimento', key: 'ultimo' },
        { header: 'Atendimentos', key: 'atendimentos' },
        { header: 'Doações recebidas', key: 'doacoes' },
        { header: 'Matrículas', key: 'matriculas' },
      ],
      linhas: r.linhas.map(linha),
    },
  ];
}

/** Query string dos filtros (para os botões de exportar manterem o filtro). */
function qsFiltros(query) {
  const params = new URLSearchParams();
  for (const k of ['status', 'cadastro_inicio', 'cadastro_fim', 'faixa_idade', 'faixa_renda']) {
    if (query[k]) params.set(k, String(query[k]));
  }
  return params.toString();
}

// GET /beneficiarios/relatorio — tela; ?formato=pdf|xlsx — download (admin).
async function gerarRelatorio(req, res) {
  const formato = String(req.query.formato || '');
  const isAdmin = req.session.user?.perfil === 'ADMINISTRADOR';
  if (formato && formato !== 'pdf' && formato !== 'xlsx') {
    return paginaErro(res, 400, 'Formato de exportação inválido.');
  }
  if (formato && !isAdmin) {
    return paginaErro(res, 403, 'Somente o administrador pode exportar o relatório.');
  }

  let dados;
  try {
    dados = await relatorio.gerarRelatorio(req.query);
  } catch (err) {
    if (err.status !== 400) throw err;
    flash(req, 'error', err.message);
    return res.redirect('/beneficiarios/relatorio');
  }

  if (formato) {
    const payload = {
      titulo: 'Relatório de Beneficiários',
      secoes: secoesExportacao(dados),
    };
    const hoje = hojeISO();
    if (formato === 'pdf') {
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="relatorio-beneficiarios-${hoje}.pdf"`,
      );
      return res.send(await gerarPdf(payload));
    }
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="relatorio-beneficiarios-${hoje}.xlsx"`,
    );
    return res.send(await gerarXlsx(payload));
  }

  return res.render('beneficiarios/relatorio', {
    title: 'Relatório de Beneficiários',
    ...dados,
    query: req.query,
    qs: qsFiltros(req.query),
    statusOpcoes: relatorio.STATUS,
    faixasIdade: relatorio.FAIXAS_IDADE,
    faixasRenda: relatorio.FAIXAS_RENDA,
    diasAlerta: relatorio.DIAS_SEM_ATENDIMENTO,
  });
}

export {
  listar,
  formularioNovo,
  criar,
  detalhar,
  formularioEditar,
  atualizar,
  registrarAtendimento,
  alterarStatus,
  excluir,
  gerarRelatorio,
};
