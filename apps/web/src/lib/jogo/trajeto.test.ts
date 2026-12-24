import { describe, expect, it } from 'vitest';
import { trajeto } from './trajeto.ts';

describe('trajeto do dedo', () => {
  it('parado ou perto: só o ponto final', () => {
    expect(trajeto(5, 5, 5, 5)).toEqual([[5, 5]]);
    expect(trajeto(0, 0, 6, 0)).toEqual([[6, 0]]);
  });
  it('gesto rápido: não pula mais que o passo e termina no ponto certo', () => {
    const p = trajeto(10, 20, 110, 95, 8);
    expect(p.at(-1)).toEqual([110, 95]);
    let [x, y] = [10, 20];
    for (const [a, b] of p) { expect(Math.hypot(a - x, b - y)).toBeLessThanOrEqual(8.001); [x, y] = [a, b]; }
  });
});
