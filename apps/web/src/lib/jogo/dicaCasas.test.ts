import { describe, expect, it } from 'vitest';
import { proximaDica } from './dicaCasas.svelte.ts';

describe('dica das casas', () => {
  const s = (...n: number[]) => new Set(n);
  it('aponta primeiro o que está errado', () => {
    expect(proximaDica([1, 5], s(1, 3), s(5), () => 1)).toEqual({ casa: 3, tipo: 'tirar' });
    expect(proximaDica([1, 5], s(1), s(5), () => 1)).toEqual({ casa: 5, tipo: 'desmarcar' });
  });
  it('depois, a casa com menos opções; no fim, nada', () => {
    expect(proximaDica([1, 5, 7], s(1), s(), (c) => (c === 7 ? 1 : 3))).toEqual({ casa: 7, tipo: 'por' });
    expect(proximaDica([1, 5], s(1, 5), s(), () => 1)).toBeNull();
  });
});
