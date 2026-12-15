import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/config/db.js', () => ({
  pool: { getConnection: vi.fn() },
}));

vi.mock('../../src/modules/campanhas/campanhas.repository.js', () => ({
  create: vi.fn(),
  update: vi.fn(),
  findById: vi.fn(),
  findAssociacao: vi.fn(),
  associarVoluntario: vi.fn(),
}));

vi.mock('../../src/modules/voluntarios/voluntarios.repository.js', () => ({
  findById: vi.fn(),
}));

vi.mock('../../src/modules/beneficiarios/beneficiarios.repository.js', () => ({
  findById: vi.fn(),
}));

vi.mock('../../src/modules/doacoes/doacoes.service.js', () => ({
  registrarDistribuicao: vi.fn(),
}));

import * as repository from '../../src/modules/campanhas/campanhas.repository.js';
import * as voluntariosRepo from '../../src/modules/voluntarios/voluntarios.repository.js';
import * as service from '../../src/modules/campanhas/campanhas.service.js';

const mockedCreate = vi.mocked(repository.create);
const mockedUpdate = vi.mocked(repository.update);
const mockedFindById = vi.mocked(repository.findById);
const mockedFindAssociacao = vi.mocked(repository.findAssociacao);
const mockedAssociar = vi.mocked(repository.associarVoluntario);
const mockedFindVoluntario = vi.mocked(voluntariosRepo.findById);

const dadosValidos = {
  titulo: 'Campanha do Agasalho',
  descricao: 'Arrecadação de agasalhos',
  data_inicio: '2026-09-01',
  data_fim: '2026-09-30',
  status: 'ATIVA',
};

function hojeIso() {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`;
}

describe('campanhas.service — datas (UC11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedCreate.mockResolvedValue(1);
  });

  it('rejeita data de término anterior à de início (mensagem amigável)', async () => {
    await expect(
      service.criar({ ...dadosValidos, data_inicio: '2026-09-30', data_fim: '2026-09-01' }),
    ).rejects.toThrow('A data de término deve ser igual ou posterior à data de início.');
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('valida diretamente o período via validarPeriodo', () => {
    expect(() => service.validarPeriodo('2026-09-01', '2026-09-30')).not.toThrow();
    expect(() => service.validarPeriodo('2026-09-30', '2026-09-01')).toThrow(
      'A data de término deve ser igual ou posterior à data de início.',
    );
  });

  it('aceita período válido e persiste', async () => {
    await service.criar(dadosValidos);
    const chamada = mockedCreate.mock.calls[0][0];
    expect(chamada.dataInicio).toBe('2026-09-01');
    expect(chamada.dataFim).toBe('2026-09-30');
    expect(chamada.status).toBe('ATIVA');
  });
});

describe('campanhas.service — validações de cadastro (Etapa 10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedCreate.mockResolvedValue(1);
    mockedUpdate.mockResolvedValue(undefined);
    mockedFindById.mockResolvedValue(null);
  });

  it('rejeita descrição vazia', async () => {
    await expect(service.criar({ ...dadosValidos, descricao: '   ' })).rejects.toThrow(
      'Descrição é obrigatória.',
    );
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('rejeita datas e status ausentes', async () => {
    await expect(service.criar({ ...dadosValidos, data_inicio: '' })).rejects.toThrow(
      'Data de início é obrigatória.',
    );
    await expect(service.criar({ ...dadosValidos, data_fim: '' })).rejects.toThrow(
      'Data de término é obrigatória.',
    );
    await expect(service.criar({ ...dadosValidos, status: '' })).rejects.toThrow(
      'Status é obrigatório.',
    );
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('rejeita datas de calendário inválidas', async () => {
    await expect(service.criar({ ...dadosValidos, data_inicio: '2026-02-30' })).rejects.toThrow(
      'Data de início inválida.',
    );
    await expect(
      service.criar({ ...dadosValidos, data_inicio: '2026-01-01', data_fim: '2026-13-01' }),
    ).rejects.toThrow('Data de término inválida.');
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('rejeita campanha PLANEJADA com início no passado na criação', async () => {
    await expect(
      service.criar({
        ...dadosValidos,
        status: 'PLANEJADA',
        data_inicio: '2020-01-01',
        data_fim: '2020-01-31',
      }),
    ).rejects.toThrow(
      'A data de início de uma campanha planejada deve ser igual ou posterior à data atual.',
    );
    expect(mockedCreate).not.toHaveBeenCalled();
  });

  it('aceita campanha PLANEJADA com início hoje', async () => {
    const hoje = hojeIso();
    await service.criar({
      ...dadosValidos,
      status: 'PLANEJADA',
      data_inicio: hoje,
      data_fim: hoje,
    });
    expect(mockedCreate).toHaveBeenCalled();
  });

  it('edita campanha PLANEJADA antiga apenas mudando o título', async () => {
    mockedFindById.mockResolvedValue({
      id: 10,
      data_inicio: new Date(2020, 0, 1),
      status: 'PLANEJADA',
    });

    await service.atualizar(10, {
      ...dadosValidos,
      titulo: 'Campanha antiga (título novo)',
      status: 'PLANEJADA',
      data_inicio: '2020-01-01',
      data_fim: '2020-12-31',
    });

    expect(mockedUpdate).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ titulo: 'Campanha antiga (título novo)' }),
    );
  });

  it('rejeita alteração da data de início de PLANEJADA para o passado', async () => {
    mockedFindById.mockResolvedValue({
      id: 10,
      data_inicio: '2020-01-01',
      status: 'PLANEJADA',
    });

    await expect(
      service.atualizar(10, {
        ...dadosValidos,
        status: 'PLANEJADA',
        data_inicio: '2020-02-01',
        data_fim: '2020-12-31',
      }),
    ).rejects.toThrow(
      'A data de início de uma campanha planejada deve ser igual ou posterior à data atual.',
    );
    expect(mockedUpdate).not.toHaveBeenCalled();
  });
});

describe('campanhas.service — associação de voluntário (RF_23)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFindVoluntario.mockResolvedValue({ id: 3, nome: 'Ana', ativo: 1 });
  });

  it('rejeita associação duplicada com mensagem amigável', async () => {
    mockedFindAssociacao.mockResolvedValue({ id: 1 });
    await expect(service.associarVoluntario(10, '3')).rejects.toThrow(
      'Este voluntário já está associado a esta campanha.',
    );
    expect(mockedAssociar).not.toHaveBeenCalled();
  });

  it('associa voluntário quando não há duplicidade', async () => {
    mockedFindAssociacao.mockResolvedValue(null);
    await service.associarVoluntario(10, '3');
    expect(mockedAssociar).toHaveBeenCalledWith(10, '3');
  });

  it('rejeita associação de voluntário inexistente', async () => {
    mockedFindVoluntario.mockResolvedValue(null);
    await expect(service.associarVoluntario(10, '999')).rejects.toThrow(
      'Voluntário não encontrado.',
    );
  });
});
