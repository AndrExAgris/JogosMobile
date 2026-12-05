import { describe, expect, it } from 'vitest';
import { cheia, novaCobra, passo, virar } from './cobrinha/index.ts';

describe('cobrinha', () => {
  it('anda, vira e não volta para trás', () => {
    let e = novaCobra(10, 10, false, 's');
    const cab = e.corpo[0];
    e = passo(e);
    expect(e.corpo[0]).toBe(cab + 1);
    e = virar(e, 'esquerda');
    expect(e.fila).toEqual([]);
    e = virar(virar(e, 'baixo'), 'esquerda');
    e = passo(passo(e));
    expect(e.corpo[0]).toBe(cab + 1 + 10 - 1);
    expect(e.corpo.length).toBe(3);
  });

  it('morre na parede, ou atravessa com a opção', () => {
    let e = novaCobra(6, 6, false, 's');
    for (let k = 0; k < 6 && !e.morta; k++) e = passo({ ...e, comida: 0 });
    expect(e.morta).toBe(true);
    let t = novaCobra(6, 6, true, 's');
    for (let k = 0; k < 6; k++) t = passo({ ...t, comida: 0 });
    expect(t.morta).toBe(false);
  });

  it('come, cresce e a comida nasce fora do corpo', () => {
    let e = novaCobra(8, 8, true, 'x');
    e = { ...e, comida: e.corpo[0] + 1 };
    e = passo(e);
    expect(e.corpo.length).toBe(4);
    expect(e.comidas).toBe(1);
    expect(e.corpo.includes(e.comida)).toBe(false);
  });

  it('morre ao bater no corpo', () => {
    let e = novaCobra(10, 10, true, 's');
    e = { ...e, corpo: [44, 43, 42, 41, 40], comida: 0 };
    for (const d of ['baixo', 'esquerda', 'cima'] as const) { e = virar(e, d); e = passo(e); }
    expect(e.morta).toBe(true);
    expect(cheia(e)).toBe(false);
  });
});
