// utils/datas.js — datas no fuso da instituição (America/Sao_Paulo).
//
// Antes, vários módulos usavam `new Date().toISOString().slice(0, 10)` como
// "hoje". Isso devolve a data em UTC: a partir das 21h (horário de Brasília) o
// sistema gravava o dia SEGUINTE. Também havia validação só por regex
// (aceitava "2026-02-31", que o MySQL rejeita com erro 500).

const FUSO = process.env.APP_TZ || 'America/Sao_Paulo';

function partes(data = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: FUSO,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const p = Object.fromEntries(fmt.formatToParts(data).map((x) => [x.type, x.value]));
  return p;
}

/** Data de hoje (AAAA-MM-DD) no fuso da instituição. */
function hojeISO(agora = new Date()) {
  const p = partes(agora);
  return `${p.year}-${p.month}-${p.day}`;
}

/** Data e hora atuais (AAAA-MM-DD HH:MM:SS) no fuso da instituição. */
function agoraISO(agora = new Date()) {
  const p = partes(agora);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/** true se `valor` é uma data real no formato AAAA-MM-DD (rejeita 2026-02-31). */
function isDataValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const [ano, mes, dia] = valor.split('-').map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/**
 * Normaliza uma data de formulário.
 * @param {string} valor valor bruto (AAAA-MM-DD) ou vazio
 * @param {object} opcoes
 * @param {string} opcoes.rotulo nome do campo para a mensagem de erro
 * @param {boolean} [opcoes.padraoHoje=true] vazio → hoje
 * @param {boolean} [opcoes.permitirFutura=false]
 */
function normalizarData(
  valor,
  { rotulo = 'Data', padraoHoje = true, permitirFutura = false } = {},
) {
  const texto = String(valor ?? '').trim();
  if (!texto) {
    if (padraoHoje) return hojeISO();
    throw new Error(`${rotulo} é obrigatória.`);
  }
  if (!isDataValida(texto)) throw new Error(`${rotulo} inválida.`);
  if (!permitirFutura && texto > hojeISO()) throw new Error(`${rotulo} não pode ser futura.`);
  return texto;
}

/**
 * Converte o valor de um DATE/DATETIME vindo do mysql2 (objeto Date em hora
 * local do servidor) ou string para AAAA-MM-DD, sem deslocamento de fuso.
 */
function paraISO(valor) {
  if (!valor) return '';
  if (valor instanceof Date) {
    const ano = valor.getFullYear();
    const mes = String(valor.getMonth() + 1).padStart(2, '0');
    const dia = String(valor.getDate()).padStart(2, '0');
    return `${ano}-${mes}-${dia}`;
  }
  return String(valor).slice(0, 10);
}

/** AAAA-MM-DD (ou Date) → DD/MM/AAAA para exibição. */
function formatarDataBR(valor) {
  const iso = paraISO(valor);
  if (!iso) return '—';
  const [ano, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${ano}`;
}

/** Date/DATETIME → DD/MM/AAAA HH:MM para exibição. */
function formatarDataHoraBR(valor) {
  if (!valor) return '—';
  const d = valor instanceof Date ? valor : new Date(String(valor).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(valor);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()} ${hh}:${mi}`;
}

/** Idade completa em anos a partir da data de nascimento (ou null). */
function calcularIdade(nascimento, hoje = hojeISO()) {
  const iso = paraISO(nascimento);
  if (!iso) return null;
  const [a, m, d] = iso.split('-').map(Number);
  const [ha, hm, hd] = hoje.split('-').map(Number);
  let idade = ha - a;
  if (hm < m || (hm === m && hd < d)) idade -= 1;
  return idade >= 0 ? idade : null;
}

export {
  FUSO,
  hojeISO,
  agoraISO,
  isDataValida,
  normalizarData,
  paraISO,
  formatarDataBR,
  formatarDataHoraBR,
  calcularIdade,
};
