import { describe, expect, it } from 'vitest';
import { aplicarCanastra, arrumar, jogadaCanastra, novaCanastra, pontuarMao, visaoCanastra, type CartaC, type EstadoCanastra } from './canastra/index.ts';

let id = 1000;
const c = (v: number, n: number): CartaC => ({ id: id++, n, v });

describe('canastra', () => {
  it('sequências: mesmo naipe, um curinga no máximo, 2 no lugar conta como natural, Ás nas pontas', () => {
    expect(arrumar([c(5, 1), c(4, 1), c(3, 1)])?.suja).toBe(false);
    expect(arrumar([c(5, 1), c(4, 2), c(3, 1)])).toBeNull();
    const j = arrumar([c(3, 1), c(0, 0), c(5, 1)])!;
    expect(j.suja).toBe(true);
    expect(j.cartas.map((x) => x.v)).toEqual([3, 0, 5]);
    expect(arrumar([c(3, 1), c(0, 0), c(2, 3), c(6, 1)])).toBeNull();
    expect(arrumar([c(1, 0), c(2, 0), c(3, 0)])?.suja).toBe(false);
    expect(arrumar([c(12, 0), c(13, 0), c(1, 0)])?.suja).toBe(false);
    expect(arrumar([c(13, 0), c(1, 0), c(2, 0)])?.suja).toBe(true); // o 2 vira curinga no lugar da dama: Q K A
    expect(arrumar([c(2, 1), c(2, 1), c(3, 1)])?.suja).toBe(true);
  });

  it('distribui 11 para cada, dois mortos, e a visão esconde os outros', () => {
    const e = novaCanastra('x');
    expect(e.maos.map((m) => m.length)).toEqual([11, 11, 11, 11]);
    expect(e.mortos.map((m) => m.length)).toEqual([11, 11]);
    expect(e.monte.length).toBe(108 - 44 - 22 - 1);
    const v = visaoCanastra(e, 2);
    expect(v.maos[0]).toBe(11);
    expect(v.mortos).toBe(2);
  });

  it('não bate sem morto e canastra limpa; bate com eles', () => {
    let e = novaCanastra('b');
    const mao = [c(4, 0), c(5, 0), c(6, 0), c(9, 2)];
    e = { ...e, vez: 0, fase: 'jogar', maos: [mao, e.maos[1], e.maos[2], e.maos[3]], pegouMorto: [true, false], mortos: [e.mortos[0]] };
    expect(typeof aplicarCanastra(e, 0, { tipo: 'baixar', cartas: [mao[0].id, mao[1].id, mao[2].id] })).toBe('string');
    const limpa = { cartas: [7, 8, 9, 10, 11, 12, 13].map((v) => c(v, 1)), suja: false };
    e = { ...e, jogos: [[limpa], []] };
    const r = aplicarCanastra(e, 0, { tipo: 'baixar', cartas: [mao[0].id, mao[1].id, mao[2].id] }) as EstadoCanastra;
    const b = aplicarCanastra(r, 0, { tipo: 'descartar', carta: mao[3].id }) as EstadoCanastra;
    expect(b.ultimaMao?.bateu).toBe(0);
    expect(b.rodada).toBe(1);
    expect(b.placar[0]).toBeGreaterThan(200); // 200 + 100 + cartas, menos a mão do parceiro
  });

  it('quem fica sem cartas pega o morto', () => {
    let e = novaCanastra('m');
    const mao = [c(4, 0), c(5, 0), c(6, 0)];
    e = { ...e, vez: 0, fase: 'jogar', maos: [mao, e.maos[1], e.maos[2], e.maos[3]] };
    const r = aplicarCanastra(e, 0, { tipo: 'baixar', cartas: mao.map((x) => x.id) }) as EstadoCanastra;
    expect(r.pegouMorto[0]).toBe(true);
    expect(r.maos[0].length).toBe(11);
    expect(r.fase).toBe('jogar');
    expect(pontuarMao(r, null).duplas[1].morto).toBe(-100);
  });

  it('partidas entre computadores terminam', () => {
    for (const sem of ['p', 'q']) {
      let e = novaCanastra(sem);
      let passos = 0;
      for (; passos < 60000 && e.vencedor === null; passos++) {
        const a = jogadaCanastra(e, e.vez, (['facil', 'medio', 'dificil', 'medio'] as const)[e.vez]);
        const r = aplicarCanastra(e, e.vez, a);
        if (typeof r === 'string') throw new Error(`${r} ${JSON.stringify(a)}`);
        e = r;
      }
      expect(e.vencedor).not.toBeNull();
    }
  }, 60000);
});
