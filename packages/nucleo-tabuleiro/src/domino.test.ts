import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { aplicarDomino, jogadaDomino, jogadasDomino, novoDomino, somaPedras, visaoDomino, type EstadoDomino } from './domino/index.ts';

function partida(n: number, sem: string, niveis: ('facil' | 'medio' | 'dificil')[]) {
  const r = criarAleatorio(sem);
  let e: EstadoDomino = novoDomino(n, sem);
  for (let k = 0; k < 5000 && e.vencedor === null; k++) {
    const total = e.maos.flat().length + e.monte.length + e.mesa.length;
    expect(total).toBe(28);
    const a = jogadaDomino(e, e.vez, niveis[e.vez], () => r.real());
    const x = aplicarDomino(e, e.vez, a);
    if (typeof x === 'string') throw new Error(x);
    e = x;
  }
  return e;
}

describe('dominó', () => {
  it('primeira mão sai com a maior carroça e só ela vale', () => {
    const e = novoDomino(4, 'a');
    expect(e.obrigatoria![0]).toBe(6);
    expect(e.obrigatoria![1]).toBe(6);
    expect(jogadasDomino(e)).toHaveLength(1);
    expect(e.monte).toHaveLength(0);
    expect(novoDomino(2, 'b').monte).toHaveLength(14);
  });
  it('partidas de 2, 3 e 4 chegam a 100 e a visão esconde as mãos dos outros', () => {
    for (const n of [2, 3, 4]) {
      const e = partida(n, `p${n}`, ['dificil', 'medio', 'facil', 'medio']);
      expect(Math.max(...e.pontos)).toBeGreaterThanOrEqual(100);
    }
    const e = novoDomino(3, 'v');
    const v = visaoDomino(e, 1);
    expect(typeof v.maos[0]).toBe('number');
    expect(Array.isArray(v.maos[1])).toBe(true);
    expect(v.monte).toBe(7);
  });
  it('batida soma os pontos das mãos dos adversários (sem o parceiro)', () => {
    let e = novoDomino(4, 'c');
    e = { ...e, obrigatoria: null, mesa: [[3, 4]], vez: 0, maos: [[[4, 5]], [[1, 1]], [[6, 6]], [[2, 3]]] };
    const x = aplicarDomino(e, 0, { tipo: 'jogar', pedra: 0, lado: 'd' }) as EstadoDomino;
    expect(x.ultimaMao).toMatchObject({ jogador: 0, motivo: 'batida', pontos: 2 + 5 });
    expect(x.pontos).toEqual([7, 0]);
    expect(x.numero).toBe(2);
    expect(x.vez).toBe(0);
    expect(somaPedras(x.maos.flat())).toBeGreaterThan(0);
  });
  it('difícil ganha do fácil na maioria', () => {
    let v = 0;
    for (let k = 0; k < 20; k++) if (partida(2, `d${k}`, ['dificil', 'facil']).vencedor === 0) v++;
    expect(v).toBeGreaterThanOrEqual(12);
  });
});

import { retirarDomino } from './domino/index.ts';
describe('dominó: saída no multiplayer', () => {
  it('com 3, quem sai fica de fora e a partida segue até 100', () => {
    const r = criarAleatorio('s3');
    let e = retirarDomino(novoDomino(3, 's3'), 1);
    for (let k = 0; k < 5000 && e.vencedor === null; k++) {
      expect(e.vez).not.toBe(1);
      expect(e.maos[1]).toHaveLength(0);
      const x = aplicarDomino(e, e.vez, jogadaDomino(e, e.vez, 'medio', () => r.real()));
      if (typeof x === 'string') throw new Error(x);
      e = x;
    }
    expect(e.vencedor).not.toBe(1);
    expect(retirarDomino(novoDomino(4, 'q'), 2).vencedor).toBe(1);
  });
});
