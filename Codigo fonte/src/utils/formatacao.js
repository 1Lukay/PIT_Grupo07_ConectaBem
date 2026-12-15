// utils/formatacao.js — formatação para exibição (registrados em app.locals).

/** 52998224725 → 529.982.247-25 */
function formatarCpf(valor) {
  const d = String(valor || '').replace(/\D/g, '');
  if (d.length !== 11) return valor || '—';
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** 18999990000 → (18) 99999-0000; 1832220000 → (18) 3222-0000 */
function formatarTelefone(valor) {
  const d = String(valor || '').replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return valor || '—';
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 1234.5 → R$ 1.234,50 */
function formatarMoeda(valor) {
  if (valor === null || valor === undefined || valor === '') return '—';
  const n = Number(valor);
  return Number.isFinite(n) ? moeda.format(n) : '—';
}

/** Iniciais para o avatar (ex.: "Maria da Silva" → "MS"). */
function iniciais(nome) {
  const partes = String(nome || '')
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-ZÀ-Ú]/.test(p));
  if (!partes.length) return '?';
  const primeira = partes[0][0];
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : '';
  return (primeira + ultima).toUpperCase();
}

export { formatarCpf, formatarTelefone, formatarMoeda, iniciais };
