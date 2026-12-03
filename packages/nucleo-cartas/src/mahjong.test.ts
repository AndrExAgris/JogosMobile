import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { aplicarMahjong, fechou, jogadaMahjong, novoMahjong, pontuar, shanten, vezMahjong, visaoMahjong, type EstadoMahjong } from './mahjong/index.ts';

const C = (n: number) => 6 + n; // caracteres 1-9: 7..15
describe('mahjong', () => {
  it('shanten: mão fechada é −1; uma peça a menos, 0', () => {
    const fechada = [C(1), C(2), C(3), C(4), C(5), C(6), 0, 0, 0, 3, 3, 3, C(9), C(9)];
    expect(shanten(fechada)).toBe(-1);
    expect(fechou(fechada, 0)).toBe(true);
    expect(shanten(fechada.slice(0, 13))).toBe(0);
    expect(shanten([0, 1, 2, 3, 4, 5, 6, 0, 1, 2, 3, 4, 5])).toBe(3);
    expect(shanten([0, 1, 2, 3, 4, 5, 6, 7, 11, 15, 16, 20, 24])).toBe(8);
  });
  it('distribui 13 para cada um e 14 para o leste; 144 peças no total', () => {
    const e = novoMahjong('a');
    expect(e.maos[e.leste]).toHaveLength(14);
    expect(e.maos.filter((m, j) => j !== e.leste).every((m) => m.length === 13)).toBe(true);
    expect(e.maos.flat().length + e.muro.length + e.flores.flat().length).toBe(144);
  });
  it('pontuação: um naipe só, fechada, comprou a própria', () => {
    const e = novoMahjong('p');
    const mao = [C(1), C(2), C(3), C(4), C(5), C(6), C(7), C(8), C(9), C(1), C(1), C(1), C(5), C(5)];
    const p = pontuar({ ...e, flores: [[], [], [], []] }, 0, mao, true);
    expect(p.itens).toContain('Um naipe só 6');
    expect(p.itens).toContain('Mão fechada 1');
    expect(p.pontos).toBe(1 + 1 + 1 + 6 + 1);
  });
  it('partidas inteiras entre computadores fecham 4 mãos e a visão esconde as mãos', () => {
    for (const sem of ['x', 'y', 'z']) {
      const r = criarAleatorio(sem);
      let e: EstadoMahjong = novoMahjong(sem);
      const niveis = ['dificil', 'medio', 'facil', 'medio'] as const;
      let ganhou = 0;
      for (let k = 0; k < 4000 && !e.vencedores; k++) {
        const j = vezMahjong(e)[0];
        const v = visaoMahjong(e, j);
        expect(v.maos.filter((m) => Array.isArray(m))).toHaveLength(1);
        const antes = e.numero;
        const x = aplicarMahjong(e, -1, jogadaMahjong(e, j, niveis[j], () => r.real()));
        if (typeof x === 'string') throw new Error(x);
        if (x.numero !== antes || x.vencedores) { if (x.ultimaMao?.vencedor !== null) ganhou++; }
        e = x;
      }
      expect(e.vencedores).not.toBeNull();
      expect(e.numero).toBe(4);
      expect(ganhou).toBeGreaterThanOrEqual(2);
    }
  });
});
