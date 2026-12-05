import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { FICHAS_INICIAIS } from './poquer/index.ts';
import { aplicarFechado, descarteSugerido, jogadaFechado, maxTroca, novoFechado, poteF, retirarFechado, visaoFechado, type EstadoFechado } from './poquer-fechado/index.ts';

const fichasNaMesa = (e: EstadoFechado) => e.fichas.reduce((a, b) => a + b, 0) + poteF(e);

describe('pôquer fechado', () => {
  it('dá cinco cartas e começa a primeira rodada com os blinds', () => {
    const e = novoFechado(4, 's');
    expect(e.cartas.every((c) => c.length === 5)).toBe(true);
    expect(e.fase).toBe('aposta1');
    expect(poteF(e)).toBe(30);
    expect(new Set(e.cartas.flat().map((c) => `${c.n}${c.v}`)).size).toBe(20);
  });

  it('troca até 3 (4 com Ás) e passa para a segunda rodada', () => {
    let e = novoFechado(2, 't');
    // Botão (0) paga o blind pequeno e fala primeiro; o outro passa.
    e = aplicarFechado(e, e.vez, { tipo: 'pagar' }) as EstadoFechado;
    e = aplicarFechado(e, e.vez, { tipo: 'passar' }) as EstadoFechado;
    expect(e.fase).toBe('troca');
    expect(typeof aplicarFechado(e, e.vez, { tipo: 'trocar', cartas: [0, 1, 2, 3, 4] })).toBe('string');
    const mao = e.cartas[e.vez];
    const quem = e.vez;
    e = aplicarFechado(e, e.vez, { tipo: 'trocar', cartas: [0, 1] }) as EstadoFechado;
    expect(e.cartas[quem].slice(2)).toEqual(mao.slice(2));
    expect(e.cartas[quem][0]).not.toEqual(mao[0]);
    e = aplicarFechado(e, e.vez, { tipo: 'trocar', cartas: [] }) as EstadoFechado;
    expect(e.fase).toBe('aposta2');
    expect(maxTroca([{ n: 0, v: 14 }, { n: 1, v: 3 }, { n: 1, v: 5 }, { n: 2, v: 8 }, { n: 3, v: 9 }], [1, 2, 3, 4])).toBe(4);
  });

  it('descarte sugerido mantém os pares e quatro para flush', () => {
    expect(descarteSugerido([{ n: 0, v: 5 }, { n: 1, v: 5 }, { n: 1, v: 9 }, { n: 2, v: 12 }, { n: 3, v: 2 }]).sort()).toEqual([2, 3, 4]);
    expect(descarteSugerido([{ n: 0, v: 5 }, { n: 0, v: 7 }, { n: 0, v: 9 }, { n: 0, v: 12 }, { n: 3, v: 2 }])).toEqual([4]);
  });

  it('partidas inteiras entre computadores conservam as fichas e terminam', () => {
    for (const [j, sem] of [[2, 'a'], [4, 'b'], [6, 'c']] as const) {
      const rnd = criarAleatorio(`ia:${sem}`).real;
      let e = novoFechado(j, sem);
      let passos = 0;
      while (e.vencedor === null && passos < 6000) {
        const a = jogadaFechado(e, e.vez, (['facil', 'medio', 'dificil'] as const)[e.vez % 3], rnd);
        const n = aplicarFechado(e, e.vez, a);
        expect(typeof n, JSON.stringify(a)).toBe('object');
        e = n as EstadoFechado;
        expect(fichasNaMesa(e)).toBe(FICHAS_INICIAIS * j);
        passos++;
      }
      if (e.vencedor === null) expect(typeof retirarFechado(retirarFechado(e, 1), 0)).toBe('object');
      expect(passos).toBeGreaterThan(5);
    }
  });

  it('visão esconde as cartas dos outros e o monte', () => {
    const v = visaoFechado(novoFechado(3, 'v'), 1);
    expect(v.cartas[0]).toBe(5);
    expect(Array.isArray(v.cartas[1])).toBe(true);
    expect(typeof v.monte).toBe('number');
  });
});
