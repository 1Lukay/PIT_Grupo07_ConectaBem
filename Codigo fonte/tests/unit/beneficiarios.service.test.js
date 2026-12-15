// Testes unitários das regras de beneficiários (RF_05–08, RN04) — sem banco.
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/modules/beneficiarios/beneficiarios.repository.js', () => ({
  findByCpf: vi.fn(),
  findById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  setAtivo: vi.fn(),
  softDelete: vi.fn(),
  createAtendimento: vi.fn(),
}));

import * as repository from '../../src/modules/beneficiarios/beneficiarios.repository.js';
import * as service from '../../src/modules/beneficiarios/beneficiarios.service.js';
import { hojeISO } from '../../src/utils/datas.js';

const mockedFindByCpf = vi.mocked(repository.findByCpf);
const mockedFindById = vi.mocked(repository.findById);
const mockedCreate = vi.mocked(repository.create);
const mockedSetAtivo = vi.mocked(repository.setAtivo);
const mockedSoftDelete = vi.mocked(repository.softDelete);
const mockedCreateAtendimento = vi.mocked(repository.createAtendimento);

const dadosValidos = {
  nome: 'Maria da Silva',
  cpf: '529.982.247-25',
  telefone: '(18) 99999-0000',
  endereco: 'Rua A, 1',
  situacao_social: 'Vulnerabilidade social',
  data_nascimento: '1980-01-01',
};

const ativo = { id: 1, nome: 'Maria da Silva', ativo: 1 };
const inativo = { id: 1, nome: 'Maria da Silva', ativo: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  mockedFindByCpf.mockResolvedValue(null);
  mockedCreate.mockResolvedValue(1);
  mockedFindById.mockResolvedValue(ativo);
  mockedSoftDelete.mockResolvedValue(1);
  mockedCreateAtendimento.mockResolvedValue(10);
});

describe('beneficiarios.service — criar (RF_05, RN04)', () => {
  it('rejeita CPF duplicado', async () => {
    mockedFindByCpf.mockResolvedValue({ id: 7, excluido: false });
    await expect(service.criar(dadosValidos)).rejects.toThrow(
      'Já existe um beneficiário com este CPF.',
    );
  });

  it('avisa quando o CPF pertence a um beneficiário excluído', async () => {
    mockedFindByCpf.mockResolvedValue({ id: 7, excluido: true });
    await expect(service.criar(dadosValidos)).rejects.toThrow(/beneficiário excluído/);
  });

  it('rejeita CPF inválido (dígito verificador)', async () => {
    await expect(service.criar({ ...dadosValidos, cpf: '529.982.247-26' })).rejects.toThrow(
      'CPF inválido.',
    );
  });

  it('rejeita nome vazio e nome curto', async () => {
    await expect(service.criar({ ...dadosValidos, nome: '  ' })).rejects.toThrow(
      'Nome é obrigatório.',
    );
    await expect(service.criar({ ...dadosValidos, nome: 'Al' })).rejects.toThrow(/ao menos 3/);
  });

  it('normaliza CPF, telefone, nome e e-mail ao persistir', async () => {
    await service.criar({
      ...dadosValidos,
      nome: '  Maria   da  Silva ',
      email: 'MARIA@Exemplo.com',
    });
    const chamada = mockedCreate.mock.calls[0][0];
    expect(chamada.cpf).toBe('52998224725');
    expect(chamada.telefone).toBe('18999990000');
    expect(chamada.nome).toBe('Maria da Silva');
    expect(chamada.email).toBe('maria@exemplo.com');
  });

  it('converte violação de UNIQUE (cadastro simultâneo) em erro amigável', async () => {
    mockedCreate.mockRejectedValue(Object.assign(new Error('dup'), { code: 'ER_DUP_ENTRY' }));
    await expect(service.criar(dadosValidos)).rejects.toMatchObject({
      status: 400,
      message: 'Já existe um beneficiário com este CPF.',
    });
  });
});

describe('beneficiarios.service — validações de campos', () => {
  it.each([
    [{ data_nascimento: '2026-02-31' }, 'Data de nascimento inválida.'],
    [{ data_nascimento: '2999-01-01' }, 'Data de nascimento não pode ser futura.'],
    [{ data_nascimento: '1800-01-01' }, 'Data de nascimento inválida.'],
    [{ telefone: '1234' }, /10 ou 11 dígitos/],
    [{ email: 'sem-arroba' }, 'E-mail inválido.'],
    [{ pessoas_familia: '0' }, /entre 1 e 30/],
    [{ pessoas_familia: '2.5' }, /entre 1 e 30/],
    [{ renda_familiar: '-10' }, 'Renda familiar inválida.'],
  ])('rejeita %o', (extra, mensagem) => {
    expect(() => service.normalizarDados({ ...dadosValidos, ...extra })).toThrow(mensagem);
  });

  it('aceita renda no formato brasileiro (1.234,56)', () => {
    const r = service.normalizarDados({ ...dadosValidos, renda_familiar: '1.234,56' });
    expect(r.rendaFamiliar).toBe(1234.56);
  });

  it('campos opcionais vazios viram null', () => {
    const r = service.normalizarDados({ nome: 'Maria da Silva', cpf: '52998224725' });
    expect(r).toMatchObject({
      dataNascimento: null,
      telefone: null,
      email: null,
      endereco: null,
      pessoasFamilia: null,
      rendaFamiliar: null,
      situacaoSocial: null,
      observacoes: null,
    });
  });
});

describe('beneficiarios.service — atualizar (RF_06)', () => {
  it('404 quando o beneficiário não existe', async () => {
    mockedFindById.mockResolvedValue(null);
    await expect(service.atualizar(99, dadosValidos)).rejects.toMatchObject({ status: 404 });
  });

  it('rejeita CPF de outro beneficiário', async () => {
    mockedFindByCpf.mockResolvedValue({ id: 2, excluido: false });
    await expect(service.atualizar(1, dadosValidos)).rejects.toThrow(
      'Já existe outro beneficiário com este CPF.',
    );
    expect(mockedFindByCpf).toHaveBeenCalledWith('52998224725', 1);
  });
});

describe('beneficiarios.service — status e exclusão', () => {
  it('inativação exige motivo', async () => {
    await expect(service.alterarStatus(1, { ativo: '0', motivo: ' ' })).rejects.toThrow(
      'Informe o motivo da inativação.',
    );
    expect(mockedSetAtivo).not.toHaveBeenCalled();
  });

  it('inativa com motivo', async () => {
    await service.alterarStatus(1, { ativo: '0', motivo: 'Mudou de cidade' });
    expect(mockedSetAtivo).toHaveBeenCalledWith(1, false, 'Mudou de cidade');
  });

  it('reativa beneficiário inativo', async () => {
    mockedFindById.mockResolvedValue(inativo);
    await expect(service.alterarStatus(1, { ativo: '1' })).resolves.toEqual({ ativo: true });
    expect(mockedSetAtivo).toHaveBeenCalledWith(1, true);
  });

  it('não reativa quem já está ativo', async () => {
    await expect(service.alterarStatus(1, { ativo: '1' })).rejects.toThrow('já está ativo');
  });

  it('exclusão de id inexistente devolve 404', async () => {
    mockedSoftDelete.mockResolvedValue(0);
    await expect(service.excluir(99)).rejects.toMatchObject({ status: 404 });
  });
});

describe('beneficiarios.service — atendimentos (RF_07)', () => {
  it('registra com o usuário logado e data informada', async () => {
    await service.registrarAtendimento(
      1,
      { descricao: 'Entrega de cesta básica', data_atendimento: '2026-09-10T14:30' },
      5,
    );
    expect(mockedCreateAtendimento).toHaveBeenCalledWith({
      beneficiarioId: 1,
      data: '2026-09-10 14:30:00',
      descricao: 'Entrega de cesta básica',
      observacao: null,
      usuarioId: 5,
    });
  });

  it('sem data usa o momento atual (fuso da instituição)', async () => {
    await service.registrarAtendimento(1, { descricao: 'Orientação' }, 5);
    const { data } = mockedCreateAtendimento.mock.calls[0][0];
    expect(data.slice(0, 10)).toBe(hojeISO());
  });

  it('descrição é obrigatória e limitada a 255 caracteres', async () => {
    await expect(service.registrarAtendimento(1, { descricao: '' }, 5)).rejects.toThrow(
      'Descreva o atendimento realizado.',
    );
    await expect(
      service.registrarAtendimento(1, { descricao: 'x'.repeat(256) }, 5),
    ).rejects.toThrow(/255/);
  });

  it('rejeita data futura e data inexistente', async () => {
    await expect(
      service.registrarAtendimento(1, { descricao: 'A', data_atendimento: '2999-01-01T10:00' }, 5),
    ).rejects.toThrow('não pode ser futura');
    await expect(
      service.registrarAtendimento(1, { descricao: 'A', data_atendimento: '2026-02-30' }, 5),
    ).rejects.toThrow('Data do atendimento inválida.');
  });

  it('beneficiário inativo não recebe atendimento', async () => {
    mockedFindById.mockResolvedValue(inativo);
    await expect(service.registrarAtendimento(1, { descricao: 'A' }, 5)).rejects.toThrow(
      /inativo não recebe/,
    );
    expect(mockedCreateAtendimento).not.toHaveBeenCalled();
  });
});
