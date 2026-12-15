// Testes do utilitário de datas (fuso America/Sao_Paulo).
import { describe, it, expect } from 'vitest';
import {
  hojeISO,
  agoraISO,
  isDataValida,
  normalizarData,
  formatarDataBR,
  calcularIdade,
} from '../../src/utils/datas.js';

describe('utils/datas', () => {
  it('hojeISO usa o fuso de Brasília, não UTC', () => {
    // 22/11/2026 01:30 UTC = 21/11/2026 22:30 em Brasília (UTC-3).
    const instante = new Date('2026-11-22T01:30:00Z');
    expect(hojeISO(instante)).toBe('2026-11-21');
    expect(agoraISO(instante)).toBe('2026-11-21 22:30:00');
  });

  it('isDataValida rejeita datas inexistentes', () => {
    expect(isDataValida('2026-02-28')).toBe(true);
    expect(isDataValida('2028-02-29')).toBe(true);
    expect(isDataValida('2026-02-29')).toBe(false);
    expect(isDataValida('2026-02-31')).toBe(false);
    expect(isDataValida('31/01/2026')).toBe(false);
  });

  it('normalizarData: vazio → hoje; futura rejeitada por padrão', () => {
    expect(normalizarData('')).toBe(hojeISO());
    expect(() => normalizarData('2999-01-01', { rotulo: 'Data' })).toThrow('não pode ser futura');
    expect(normalizarData('2999-01-01', { permitirFutura: true })).toBe('2999-01-01');
    expect(() => normalizarData('', { padraoHoje: false, rotulo: 'Data X' })).toThrow(
      'Data X é obrigatória.',
    );
  });

  it('formatarDataBR e calcularIdade', () => {
    expect(formatarDataBR('2026-09-07')).toBe('07/09/2026');
    expect(formatarDataBR(null)).toBe('—');
    expect(calcularIdade('2000-11-22', '2026-11-21')).toBe(25);
    expect(calcularIdade('2000-11-21', '2026-11-21')).toBe(26);
    expect(calcularIdade(null)).toBeNull();
  });
});
