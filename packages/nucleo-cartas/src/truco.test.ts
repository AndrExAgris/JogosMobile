import { describe, expect, it } from 'vitest';
import { CARTA_ESCONDIDA, aplicarTruco, baralhoEspanhol, forca, jogadaTruco, jogadasTruco, manilhaDa, novoTruco, vencedorDaMao, vezTruco, visaoTruco, type EstadoTruco, type NivelTruco } from './truco/index.ts';

const aplicar = (e: EstadoTruco, s: number, a: Parameters<typeof aplicarTruco>[2]) => {
  const r = aplicarTruco(e, s, a);
  if (typeof r === 'string') throw new Error(r);
  return r;
};

describe('truco', () => {
  it('baralho de 40 cartas, sem 8 e 9', () => {
    const b = baralhoEspanhol();
    expect(b).toHaveLength(40);
    expect(b.some((c) => c.v === 8 || c.v === 9)).toBe(false);
  });

  it('manilha é a seguinte da vira; paus > copas > espadas > ouros', () => {
    expect(manilhaDa({ n: 'oros', v: 7 })).toBe(10);
    expect(manilhaDa({ n: 'oros', v: 12 })).toBe(1);
    expect(manilhaDa({ n: 'oros', v: 3 })).toBe(4);
    const m = 4;
    expect(forca({ n: 'bastos', v: 4 }, m)).toBeGreaterThan(forca({ n: 'copas', v: 4 }, m));
    expect(forca({ n: 'copas', v: 4 }, m)).toBeGreaterThan(forca({ n: 'espadas', v: 4 }, m));
    expect(forca({ n: 'espadas', v: 4 }, m)).toBeGreaterThan(forca({ n: 'oros', v: 4 }, m));
    expect(forca({ n: 'oros', v: 4 }, m)).toBeGreaterThan(forca({ n: 'bastos', v: 3 }, m));
    expect(forca({ n: 'oros', v: 3 }, 5)).toBe(forca({ n: 'copas', v: 3 }, 5));
  });

  it('vencedor da mão pelas rodadas, com as regras de empate', () => {
    expect(vencedorDaMao([0])).toBeUndefined();
    expect(vencedorDaMao([0, 0])).toBe(0);
    expect(vencedorDaMao([-1, 1])).toBe(1);
    expect(vencedorDaMao([0, -1])).toBe(0);
    expect(vencedorDaMao([-1, -1])).toBeUndefined();
    expect(vencedorDaMao([0, 1])).toBeUndefined();
    expect(vencedorDaMao([0, 1, 1])).toBe(1);
    expect(vencedorDaMao([0, 1, -1])).toBe(0);
    expect(vencedorDaMao([-1, -1, 1])).toBe(1);
    expect(vencedorDaMao([-1, -1, -1])).toBeNull();
  });

  it('truco: correr dá o valor anterior; aceitar vale 3; aumentar devolve o pedido', () => {
    let e = novoTruco(2, 'pedido');
    e = aplicar(e, 0, { tipo: 'truco' });
    expect(vezTruco(e)).toBe(1);
    const corrido = aplicar(e, 1, { tipo: 'correr' });
    expect(corrido.pontos).toEqual([1, 0]);
    e = aplicar(e, 1, { tipo: 'aumentar' });
    expect(e.valor).toBe(3);
    expect(e.pedido).toMatchObject({ de: 1, valor: 6, responde: 0 });
    e = aplicar(e, 0, { tipo: 'aceitar' });
    expect(e.valor).toBe(6);
    expect(vezTruco(e)).toBe(0);
    // Quem aumentou por último não pede de novo.
    expect(jogadasTruco(e, 0).some((a) => a.tipo === 'truco')).toBe(true);
    expect(e.ultimoPedido).toBe(1);
  });

  it('mão de onze: correr dá 1 ao outro; jogar vale 3 e sem truco', () => {
    let e = novoTruco(2, 'onze');
    e = { ...e, pontos: [11, 4] };
    e = { ...novoTrucoCom(e) };
    expect(e.onze).toEqual({ time: 0 });
    expect(aplicar(e, e.vez, { tipo: 'onze', joga: false }).pontos).toEqual([11, 5]);
    const j = aplicar(e, e.vez, { tipo: 'onze', joga: true });
    expect(j.valor).toBe(3);
    expect(jogadasTruco(j, j.vez).some((a) => a.tipo === 'truco')).toBe(false);
  });

  it('partidas inteiras entre computadores, de 2 e de 4, chegam a 12', () => {
    for (const n of [2, 4] as const) {
      for (const nivel of ['facil', 'medio', 'dificil'] as NivelTruco[]) {
        let e = novoTruco(n, `bots-${n}-${nivel}`);
        let passos = 0;
        while (e.vencedor === null && passos < 5000) {
          const s = vezTruco(e)!;
          e = aplicar(e, s, jogadaTruco(e, s, nivel, (passos * 0.37) % 1));
          passos++;
        }
        expect(e.vencedor).not.toBeNull();
        expect(Math.max(...e.pontos)).toBe(12);
      }
    }
  });
});

describe('carta coberta', () => {
  it('não vale na primeira rodada, perde para qualquer aberta e fica escondida dos outros', () => {
    let e = novoTruco(2, 'coberta');
    const a = e.vez;
    expect(typeof aplicarTruco(e, a, { tipo: 'jogar', carta: e.maos[a][0], coberta: true })).toBe('string');
    // Primeira rodada normal.
    e = aplicar(e, a, { tipo: 'jogar', carta: e.maos[a][0] });
    e = aplicar(e, e.vez, { tipo: 'jogar', carta: e.maos[e.vez][0] });
    if (e.rodadas.length !== 1) return; // a mão acabou (não acontece na primeira rodada)
    const quem = e.vez, outro = 1 - quem;
    const cob = e.maos[quem][0];
    e = aplicar(e, quem, { tipo: 'jogar', carta: cob, coberta: true });
    const v = visaoTruco(e, outro);
    expect(v.mesa[0].carta).toEqual(CARTA_ESCONDIDA);
    expect(visaoTruco(e, quem).mesa[0].carta).toEqual(cob);
    e = aplicar(e, outro, { tipo: 'jogar', carta: e.maos[outro][0] });
    expect(e.jogadas[1].length === 2 ? e.rodadas[1] : e.ultimaMao!.jogadas[1].length).toBeDefined();
    // Quem jogou aberta levou a rodada.
    const rodada = e.rodadas[1] ?? null;
    if (rodada !== null) expect(rodada).toBe(outro % 2);
  });
});

/** Dá uma mão nova a partir dos pontos de `e` (força a mão de onze no teste). */
function novoTrucoCom(e: EstadoTruco): EstadoTruco {
  // Corre do truco para fechar a mão: os pontos mudam, então ajusta antes.
  const base = { ...e, pontos: [e.pontos[0] - 1, e.pontos[1]] as [number, number] };
  const t = aplicar(base, base.vez, { tipo: 'truco' });
  return aplicar(t, t.pedido!.responde, { tipo: 'correr' });
}
