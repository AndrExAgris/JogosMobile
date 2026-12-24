import { describe, expect, it } from 'vitest';
import { dicaSepare, despejar, gerarSepare, resolvido } from './index.ts';

describe('dica do Separe', () => {
  it('seguir o caminho resolve', () => {
    let t = gerarSepare(6, 2, 'dica');
    const lances = dicaSepare(t);
    expect(Array.isArray(lances)).toBe(true);
    for (const [de, para] of lances as [number, number][]) t = despejar(t, de, para);
    expect(resolvido(t)).toBe(true);
  });
  it('avisa quando não há saída e não afirma nada se parou no limite', () => {
    expect(dicaSepare([[0, 1, 0, 1], [1, 0, 1, 0]])).toBe('sem-saida');
    expect(dicaSepare(gerarSepare(8, 2, 'x'), 1)).toBeNull();
  });
});
