// Testes unitários do Relatório de Beneficiários (RF_S07) — sem banco.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/modules/beneficiarios/beneficiarios.repository.js', () => ({
  listParaRelatorio: vi.fn(),
}));

import * as repository from '../../src/modules/beneficiarios/beneficiarios.repository.js';
import * as relatorio from '../../src/modules/beneficiarios/beneficiarios.relatorio.js';

const mockedList = vi.mocked(repository.listParaRelatorio);
const HOJE = '2026-11-30';

function linha(extra = {}) {
  return {
    id: 1,
    nome: 'Maria',
    cpf: '52998224725',
    data_nascimento: '1990-05-15',
    pessoas_familia: 4,
    renda_familiar: '1200.00',
    ativo: 1,
    motivo_inativacao: null,
    inativado_em: null,
    created_at: '2026-01-10 10:00:00',
    total_atendimentos: 2,
    ultimo_atendimento: '2026-11-20 09:00:00',
    total_doacoes: 1,
    total_matriculas: 0,
    ...extra,
  };
}

beforeEach(() => {
  mockedList.mockReset();
});

describe('mascararCpf', () => {
  it('mostra só os 6 dígitos do meio', () => {
    expect(relatorio.mascararCpf('52998224725')).toBe('***.982.247-**');
    expect(relatorio.mascararCpf('529.982.247-25')).toBe('***.982.247-**');
  });
  it('CPF inválido vira máscara completa', () => {
    expect(relatorio.mascararCpf('123')).toBe('***.***.***-**');
    expect(relatorio.mascararCpf(null)).toBe('***.***.***-**');
  });
});

describe('faixas', () => {
  it('idade: limites de cada faixa', () => {
    expect(relatorio.faixaIdade(0).chave).toBe('0-17');
    expect(relatorio.faixaIdade(17).chave).toBe('0-17');
    expect(relatorio.faixaIdade(18).chave).toBe('18-29');
    expect(relatorio.faixaIdade(59).chave).toBe('30-59');
    expect(relatorio.faixaIdade(60).chave).toBe('60+');
    expect(relatorio.faixaIdade(null).chave).toBe('nao-informada');
  });
  it('renda per capita: limites de cada faixa', () => {
    expect(relatorio.faixaRenda(0).chave).toBe('ate-300');
    expect(relatorio.faixaRenda(300).chave).toBe('ate-300');
    expect(relatorio.faixaRenda(300.004).chave).toBe('ate-300');
    expect(relatorio.faixaRenda(300.01).chave).toBe('300-700');
    expect(relatorio.faixaRenda(1500).chave).toBe('700-1500');
    expect(relatorio.faixaRenda(1500.01).chave).toBe('acima-1500');
    expect(relatorio.faixaRenda(null).chave).toBe('nao-informada');
  });
});

describe('normalizarFiltros', () => {
  it('aceita filtros vazios', () => {
    expect(relatorio.normalizarFiltros({})).toEqual({
      status: '',
      cadastroInicio: null,
      cadastroFim: null,
      faixaIdade: '',
      faixaRenda: '',
    });
  });
  it.each([
    [{ status: 'xpto' }, 'Status inválido'],
    [{ cadastro_inicio: '2026-02-31' }, 'Data inicial de cadastro inválida'],
    [{ cadastro_fim: 'ontem' }, 'Data final de cadastro inválida'],
    [{ cadastro_inicio: '2026-05-01', cadastro_fim: '2026-04-01' }, 'não pode ser maior'],
    [{ faixa_idade: '99+' }, 'Faixa de idade inválida'],
    [{ faixa_renda: 'rico' }, 'Faixa de renda inválida'],
  ])('rejeita %o', (query, msg) => {
    expect(() => relatorio.normalizarFiltros(query)).toThrow(msg);
  });
});

describe('gerarRelatorio', () => {
  it('repassa status e período ao repository', async () => {
    mockedList.mockResolvedValue([]);
    await relatorio.gerarRelatorio(
      { status: 'ativo', cadastro_inicio: '2026-01-01', cadastro_fim: '2026-06-30' },
      HOJE,
    );
    expect(mockedList).toHaveBeenCalledWith({
      status: 'ativo',
      cadastroInicio: '2026-01-01',
      cadastroFim: '2026-06-30',
    });
  });

  it('calcula idade, renda per capita, faixas e mascara o CPF', async () => {
    mockedList.mockResolvedValue([linha()]);
    const r = await relatorio.gerarRelatorio({}, HOJE);
    const l = r.linhas[0];
    expect(l.cpf).toBe('***.982.247-**');
    expect(l.idade).toBe(36);
    expect(l.renda_per_capita).toBe(300);
    expect(l.faixa_renda.chave).toBe('ate-300');
    expect(l.dias_sem_atendimento).toBe(10);
    expect(JSON.stringify(r)).not.toContain('52998224725');
  });

  it('resumo, distribuição por faixa e motivos agrupados', async () => {
    mockedList.mockResolvedValue([
      linha({ id: 1, nome: 'Ana', pessoas_familia: 2, renda_familiar: '2000.00' }),
      linha({
        id: 2,
        nome: 'Bia',
        data_nascimento: '2015-01-01',
        pessoas_familia: 4,
        renda_familiar: '800.00',
      }),
      linha({
        id: 3,
        nome: 'Caio',
        ativo: 0,
        motivo_inativacao: 'Mudou de cidade',
        pessoas_familia: null,
        renda_familiar: null,
      }),
      linha({
        id: 4,
        nome: 'Davi',
        ativo: 0,
        motivo_inativacao: '  mudou de   cidade ',
        data_nascimento: null,
      }),
    ]);
    const r = await relatorio.gerarRelatorio({}, HOJE);

    expect(r.resumo).toMatchObject({ total: 4, ativos: 2, inativos: 2, totalAtendimentos: 8 });
    expect(r.resumo.mediaPessoas).toBeCloseTo((2 + 4 + 4) / 3);
    expect(r.resumo.rendaMedia).toBeCloseTo((2000 + 800 + 1200) / 3);

    const idade = Object.fromEntries(r.porIdade.map((f) => [f.chave, f.total]));
    expect(idade).toEqual({ '0-17': 1, '18-29': 0, '30-59': 2, '60+': 0, 'nao-informada': 1 });
    expect(r.porIdade.find((f) => f.chave === '30-59').percentual).toBe(50);

    const renda = Object.fromEntries(r.porRenda.map((f) => [f.chave, f.total]));
    expect(renda['acima-1500']).toBe(0);
    expect(renda['700-1500']).toBe(1); // 2000 / 2
    expect(renda['ate-300']).toBe(2); // 800 / 4 e 1200 / 4
    expect(renda['nao-informada']).toBe(1);

    expect(r.motivos).toEqual([{ motivo: 'Mudou de cidade', total: 2 }]);
  });

  it('alerta: só ativos nunca atendidos ou sem atendimento há mais de 90 dias', async () => {
    mockedList.mockResolvedValue([
      linha({ id: 1, nome: 'Recente', ultimo_atendimento: '2026-11-01 10:00:00' }),
      linha({ id: 2, nome: 'Antigo', ultimo_atendimento: '2026-05-01 10:00:00' }),
      linha({ id: 3, nome: 'Nunca', ultimo_atendimento: null, total_atendimentos: 0 }),
      linha({
        id: 4,
        nome: 'Inativo',
        ativo: 0,
        ultimo_atendimento: null,
        total_atendimentos: 0,
      }),
      linha({ id: 5, nome: 'Limite', ultimo_atendimento: '2026-09-01 10:00:00' }), // 90 dias
    ]);
    const r = await relatorio.gerarRelatorio({}, HOJE);
    expect(r.alerta.map((a) => a.nome)).toEqual(['Nunca', 'Antigo']);
    expect(r.resumo.semAtendimentoRecente).toBe(2);
    expect(r.resumo.nuncaAtendidos).toBe(2);
  });

  it('filtra por faixa de idade e de renda', async () => {
    mockedList.mockResolvedValue([
      linha({ id: 1, nome: 'Criança', data_nascimento: '2015-01-01' }),
      linha({ id: 2, nome: 'Adulto', renda_familiar: '8000.00' }),
    ]);
    let r = await relatorio.gerarRelatorio({ faixa_idade: '0-17' }, HOJE);
    expect(r.linhas.map((l) => l.nome)).toEqual(['Criança']);
    r = await relatorio.gerarRelatorio({ faixa_renda: 'acima-1500' }, HOJE);
    expect(r.linhas.map((l) => l.nome)).toEqual(['Adulto']);
  });

  it('relatório vazio não quebra (médias nulas, percentuais zero)', async () => {
    mockedList.mockResolvedValue([]);
    const r = await relatorio.gerarRelatorio({}, HOJE);
    expect(r.resumo.total).toBe(0);
    expect(r.resumo.mediaPessoas).toBeNull();
    expect(r.porIdade.every((f) => f.percentual === 0)).toBe(true);
    expect(r.alerta).toEqual([]);
  });
});
