// beneficiarios.relatorio.js — Relatório de Beneficiários (RF_S07, função de
// saída do módulo de Beneficiários / UC03).
//
// Responsável: Felipe Ferreira dos Santos.
//
// Entrega um retrato do público atendido: indicadores gerais, distribuição
// por faixa etária e por renda per capita, motivos de inativação, um alerta
// de beneficiários ativos sem atendimento recente e a lista detalhada.
//
// LGPD (§11.3): o CPF sai sempre mascarado (***.456.789-**), tanto na tela
// quanto nos arquivos exportados; o acesso é registrado no audit_log pela rota.
import * as repository from './beneficiarios.repository.js';
import { ErroValidacao } from '../../utils/erros.js';
import { calcularIdade, hojeISO, isDataValida, paraISO } from '../../utils/datas.js';

/** Dias sem atendimento a partir dos quais um beneficiário ativo entra no alerta. */
const DIAS_SEM_ATENDIMENTO = 90;

const STATUS = {
  '': 'Todos',
  ativo: 'Ativos',
  inativo: 'Inativos',
};

const FAIXAS_IDADE = [
  { chave: '0-17', rotulo: 'Até 17 anos', min: 0, max: 17 },
  { chave: '18-29', rotulo: '18 a 29 anos', min: 18, max: 29 },
  { chave: '30-59', rotulo: '30 a 59 anos', min: 30, max: 59 },
  { chave: '60+', rotulo: '60 anos ou mais', min: 60, max: Infinity },
  { chave: 'nao-informada', rotulo: 'Não informada', min: null, max: null },
];

// Renda per capita = renda familiar ÷ pessoas na família (R$ por pessoa/mês).
const FAIXAS_RENDA = [
  { chave: 'ate-300', rotulo: 'Até R$ 300', min: 0, max: 300 },
  { chave: '300-700', rotulo: 'R$ 300,01 a R$ 700', min: 300.01, max: 700 },
  { chave: '700-1500', rotulo: 'R$ 700,01 a R$ 1.500', min: 700.01, max: 1500 },
  { chave: 'acima-1500', rotulo: 'Acima de R$ 1.500', min: 1500.01, max: Infinity },
  { chave: 'nao-informada', rotulo: 'Não informada', min: null, max: null },
];

const DATA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** "52998224725" → "***.982.247-**" (mostra só os 6 dígitos do meio). */
function mascararCpf(cpf) {
  const d = String(cpf || '').replace(/\D/g, '');
  if (d.length !== 11) return '***.***.***-**';
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

function faixaIdade(idade) {
  if (idade === null || idade === undefined) return FAIXAS_IDADE[4];
  return FAIXAS_IDADE.find((f) => f.min !== null && idade >= f.min && idade <= f.max);
}

function faixaRenda(perCapita) {
  if (perCapita === null || perCapita === undefined) return FAIXAS_RENDA[4];
  // Arredonda para centavos antes de comparar (evita 300.004 cair "entre" faixas).
  const v = Math.round(perCapita * 100) / 100;
  return FAIXAS_RENDA.find((f) => f.min !== null && v >= f.min && v <= f.max);
}

/** Diferença em dias entre duas datas AAAA-MM-DD (b − a). */
function diasEntre(a, b) {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / 86400000);
}

function validarData(valor, rotulo) {
  const v = String(valor || '').trim();
  if (!v) return null;
  if (!DATA_REGEX.test(v) || !isDataValida(v)) {
    throw new ErroValidacao(`${rotulo} inválida (use AAAA-MM-DD).`);
  }
  return v;
}

/** Valida os filtros vindos da query string; lança ErroValidacao (400). */
function normalizarFiltros(query = {}) {
  const status = String(query.status || '').trim();
  if (!(status in STATUS)) throw new ErroValidacao('Status inválido.');

  const cadastroInicio = validarData(query.cadastro_inicio, 'Data inicial de cadastro');
  const cadastroFim = validarData(query.cadastro_fim, 'Data final de cadastro');
  if (cadastroInicio && cadastroFim && cadastroInicio > cadastroFim) {
    throw new ErroValidacao('A data inicial de cadastro não pode ser maior que a final.');
  }

  const idade = String(query.faixa_idade || '').trim();
  if (idade && !FAIXAS_IDADE.some((f) => f.chave === idade)) {
    throw new ErroValidacao('Faixa de idade inválida.');
  }
  const renda = String(query.faixa_renda || '').trim();
  if (renda && !FAIXAS_RENDA.some((f) => f.chave === renda)) {
    throw new ErroValidacao('Faixa de renda inválida.');
  }

  return { status, cadastroInicio, cadastroFim, faixaIdade: idade, faixaRenda: renda };
}

/** Converte a linha do banco na linha do relatório (com cálculos e máscara). */
function montarLinha(r, hoje) {
  const idade = calcularIdade(r.data_nascimento, hoje);
  const pessoas = r.pessoas_familia === null ? null : Number(r.pessoas_familia);
  const renda = r.renda_familiar === null ? null : Number(r.renda_familiar);
  const perCapita = renda !== null && pessoas ? renda / pessoas : null;
  const ultimo = paraISO(r.ultimo_atendimento) || null;

  return {
    id: r.id,
    nome: r.nome,
    cpf: mascararCpf(r.cpf),
    idade,
    faixa_idade: faixaIdade(idade),
    pessoas_familia: pessoas,
    renda_familiar: renda,
    renda_per_capita: perCapita,
    faixa_renda: faixaRenda(perCapita),
    ativo: Boolean(r.ativo),
    motivo_inativacao: r.motivo_inativacao || null,
    cadastrado_em: paraISO(r.created_at) || null,
    ultimo_atendimento: ultimo,
    dias_sem_atendimento: ultimo ? diasEntre(ultimo, hoje) : null,
    total_atendimentos: Number(r.total_atendimentos),
    total_doacoes: Number(r.total_doacoes),
    total_matriculas: Number(r.total_matriculas),
  };
}

function media(valores) {
  if (!valores.length) return null;
  return valores.reduce((a, b) => a + b, 0) / valores.length;
}

/** Conta as linhas por faixa, com percentual sobre o total. */
function distribuir(linhas, faixas, campo) {
  const total = linhas.length;
  return faixas.map((f) => {
    const qtd = linhas.filter((l) => l[campo].chave === f.chave).length;
    return {
      chave: f.chave,
      rotulo: f.rotulo,
      total: qtd,
      percentual: total ? Math.round((qtd / total) * 1000) / 10 : 0,
    };
  });
}

/**
 * Gera o relatório completo.
 * @returns {{filtros, linhas, resumo, porIdade, porRenda, motivos, alerta}}
 */
async function gerarRelatorio(query = {}, hoje = hojeISO()) {
  const filtros = normalizarFiltros(query);
  const rows = await repository.listParaRelatorio({
    status: filtros.status,
    cadastroInicio: filtros.cadastroInicio,
    cadastroFim: filtros.cadastroFim,
  });

  const linhas = rows
    .map((r) => montarLinha(r, hoje))
    .filter((l) => !filtros.faixaIdade || l.faixa_idade.chave === filtros.faixaIdade)
    .filter((l) => !filtros.faixaRenda || l.faixa_renda.chave === filtros.faixaRenda);

  const ativos = linhas.filter((l) => l.ativo);
  const comPessoas = linhas.filter((l) => l.pessoas_familia !== null);
  const comRenda = linhas.filter((l) => l.renda_familiar !== null);
  const comPerCapita = linhas.filter((l) => l.renda_per_capita !== null);

  // Alerta: ativos nunca atendidos ou sem atendimento há mais de 90 dias.
  const alerta = ativos
    .filter((l) => l.dias_sem_atendimento === null || l.dias_sem_atendimento > DIAS_SEM_ATENDIMENTO)
    .sort((a, b) => {
      if (a.dias_sem_atendimento === null && b.dias_sem_atendimento !== null) return -1;
      if (b.dias_sem_atendimento === null && a.dias_sem_atendimento !== null) return 1;
      return (
        (b.dias_sem_atendimento || 0) - (a.dias_sem_atendimento || 0) ||
        a.nome.localeCompare(b.nome, 'pt-BR')
      );
    });

  // Motivos de inativação (texto livre: agrupa ignorando maiúsculas/espaços).
  const motivosMap = new Map();
  for (const l of linhas.filter((x) => !x.ativo)) {
    const texto = (l.motivo_inativacao || 'Não informado').trim().replace(/\s+/g, ' ');
    const chave = texto.toLocaleLowerCase('pt-BR');
    const atual = motivosMap.get(chave) || { motivo: texto, total: 0 };
    atual.total += 1;
    motivosMap.set(chave, atual);
  }
  const motivos = [...motivosMap.values()].sort(
    (a, b) => b.total - a.total || a.motivo.localeCompare(b.motivo, 'pt-BR'),
  );

  const resumo = {
    total: linhas.length,
    ativos: ativos.length,
    inativos: linhas.length - ativos.length,
    mediaPessoas: media(comPessoas.map((l) => l.pessoas_familia)),
    rendaMedia: media(comRenda.map((l) => l.renda_familiar)),
    rendaPerCapitaMedia: media(comPerCapita.map((l) => l.renda_per_capita)),
    nuncaAtendidos: linhas.filter((l) => l.total_atendimentos === 0).length,
    semAtendimentoRecente: alerta.length,
    totalAtendimentos: linhas.reduce((a, l) => a + l.total_atendimentos, 0),
    totalDoacoes: linhas.reduce((a, l) => a + l.total_doacoes, 0),
    totalMatriculas: linhas.reduce((a, l) => a + l.total_matriculas, 0),
  };

  return {
    filtros,
    linhas,
    resumo,
    porIdade: distribuir(linhas, FAIXAS_IDADE, 'faixa_idade'),
    porRenda: distribuir(linhas, FAIXAS_RENDA, 'faixa_renda'),
    motivos,
    alerta,
    geradoEm: hoje,
  };
}

export {
  DIAS_SEM_ATENDIMENTO,
  STATUS,
  FAIXAS_IDADE,
  FAIXAS_RENDA,
  mascararCpf,
  faixaIdade,
  faixaRenda,
  normalizarFiltros,
  gerarRelatorio,
};
