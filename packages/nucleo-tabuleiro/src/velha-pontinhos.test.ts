import { describe, expect, it } from 'vitest';
import { jogarVelha, lancesVelha, novaVelha } from './velha/index.ts';
import { jogarPontinhos, lancesPontinhos, novosPontinhos } from './pontinhos/index.ts';
import { iaPontinhos, iaVelha } from './ia/index.ts';
import { criarAleatorio } from '@ja/contrato';

describe('jogo da velha', () => {
  it('três em linha vence', () => {
    let e = novaVelha('classico');
    for (const i of [0, 3, 1, 4, 2]) e = jogarVelha(e, i);
    expect(e.vencedor).toBe(1);
    expect(e.linha).toEqual([0, 1, 2]);
  });
  it('supremo: a casa jogada manda para o tabuleiro dela; fechado libera todos', () => {
    let e = novaVelha('supremo');
    e = jogarVelha(e, 4 * 9 + 2);
    expect(e.proximo).toBe(2);
    expect(lancesVelha(e).every((i) => Math.floor(i / 9) === 2)).toBe(true);
    // Tabuleiro 0 com X em 0 e 1: X fecha em 2 e ganha o pequeno; quem for mandado para o 0 joga em qualquer um.
    const f = { ...novaVelha('supremo'), proximo: 0 };
    f.casas[0] = 1; f.casas[1] = 1;
    const g = jogarVelha(f, 2);
    expect(g.ganhos[0]).toBe(1);
    expect(g.proximo).toBe(2);
    const h = jogarVelha(g, 2 * 9 + 0);
    expect(h.proximo).toBe(-1);
    expect(lancesVelha(h).some((i) => Math.floor(i / 9) === 5)).toBe(true);
  });
  it('clássico difícil nunca perde (contra lances aleatórios)', () => {
    for (let k = 0; k < 30; k++) {
      const r = criarAleatorio(`v${k}`);
      let e = novaVelha('classico');
      while (!e.vencedor) e = jogarVelha(e, e.vez === 2 ? iaVelha(e, 'dificil', () => r.real()) : r.embaralhar(lancesVelha(e))[0]);
      expect(e.vencedor).not.toBe(1);
    }
  });
  it('supremo: partidas inteiras do computador terminam', () => {
    const r = criarAleatorio('sup');
    let e = novaVelha('supremo');
    while (!e.vencedor) e = jogarVelha(e, iaVelha(e, e.vez === 1 ? 'medio' : 'facil', () => r.real()));
    expect(e.vencedor).toBeTruthy();
  });
});

describe('pontinhos', () => {
  it('fechar caixa dá ponto e outra jogada', () => {
    let e = novosPontinhos(2);
    // Caixa 0: cima 0, baixo 2, esquerda 6, direita 7.
    for (const r of [0, 2, 6]) e = jogarPontinhos(e, r);
    expect(e.vez).toBe(2);
    e = jogarPontinhos(e, 7);
    expect(e.caixas[0]).toBe(2);
    expect(e.pontos).toEqual([0, 1]);
    expect(e.vez).toBe(2);
  });
  it('computador difícil ganha do fácil quase sempre e as partidas fecham', () => {
    let vit = 0;
    for (let k = 0; k < 10; k++) {
      const r = criarAleatorio(`p${k}`);
      let e = novosPontinhos(4);
      while (!e.vencedor) {
        const l = e.vez === 1 ? iaPontinhos(e, 'dificil', () => r.real()) : iaPontinhos(e, 'facil', () => r.real());
        expect(lancesPontinhos(e)).toContain(l);
        e = jogarPontinhos(e, l);
      }
      expect(e.pontos[0] + e.pontos[1]).toBe(16);
      if (e.vencedor === 1) vit++;
    }
    expect(vit).toBeGreaterThanOrEqual(7);
  });
});
