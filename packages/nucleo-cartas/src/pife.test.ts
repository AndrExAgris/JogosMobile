import { describe, expect, it } from 'vitest';
import { aplicarPife, jogadaPife, jogoValido, novoPife, retirarPife, tresJogos, visaoPife, type EstadoPife } from './pife/index.ts';

const c = (v: number, n: number) => ({ n, v });

describe('pife', () => {
  it('jogos: trinca de naipes diferentes, sequência do mesmo naipe, Ás nas pontas', () => {
    expect(jogoValido([c(7, 0), c(7, 1), c(7, 2)])).toBe(true);
    expect(jogoValido([c(7, 0), c(7, 0), c(7, 2)])).toBe(false);
    expect(jogoValido([c(4, 1), c(5, 1), c(6, 1)])).toBe(true);
    expect(jogoValido([c(1, 1), c(2, 1), c(3, 1)])).toBe(true);
    expect(jogoValido([c(12, 1), c(13, 1), c(1, 1)])).toBe(true);
    expect(jogoValido([c(13, 1), c(1, 1), c(2, 1)])).toBe(false);
    expect(tresJogos([c(1, 0), c(2, 0), c(3, 0), c(9, 0), c(9, 1), c(9, 3), c(5, 2), c(6, 2), c(7, 2)])).not.toBeNull();
  });

  it('distribui 9 para cada, uma no lixo, e a visão esconde os outros', () => {
    const e = novoPife(3, 'x');
    expect(e.maos.map((m) => m.length)).toEqual([9, 9, 9]);
    expect(e.lixo.length).toBe(1);
    expect(e.monte.length).toBe(104 - 27 - 1);
    const v = visaoPife(e, 1);
    expect(v.maos[0]).toBe(9);
    expect(Array.isArray(v.maos[1])).toBe(true);
  });

  it('compra, descarta e bate', () => {
    let e = novoPife(2, 'b');
    const mao = [c(1, 0), c(2, 0), c(3, 0), c(9, 0), c(9, 1), c(9, 3), c(5, 2), c(6, 2), c(13, 1)];
    e = { ...e, maos: [mao, e.maos[1]], lixo: [c(7, 2)] };
    expect(typeof aplicarPife(e, 0, { tipo: 'descartar', carta: 0 })).toBe('string');
    const r = aplicarPife(e, 0, { tipo: 'comprar', de: 'lixo' }) as EstadoPife;
    const k = r.maos[0].findIndex((x) => x.v === 13);
    const b = aplicarPife(r, 0, { tipo: 'descartar', carta: k }) as EstadoPife;
    expect(b.placar[0]).toBe(1);
    expect(b.batida?.assento).toBe(0);
    expect(b.rodada).toBe(1);
  });

  it('partidas entre computadores terminam e quem sai deixa o outro vencer', () => {
    for (const [sem, n] of [['p', 2], ['q', 4]] as const) {
      let e = novoPife(n, sem);
      for (let passos = 0; passos < 20000 && e.vencedor === null; passos++) {
        const r = aplicarPife(e, e.vez, jogadaPife(e, e.vez, (['facil', 'medio', 'dificil'] as const)[e.vez % 3]));
        expect(typeof r).toBe('object');
        e = r as EstadoPife;
      }
      expect(e.vencedor).not.toBeNull();
    }
    const e = retirarPife(novoPife(2, 'r'), 1);
    expect(e.vencedor).toBe(0);
  }, 60000);
});
