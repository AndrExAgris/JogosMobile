import { describe, expect, it } from 'vitest';
import { FROTA, LADO, atirar, casasDoNavio, colocar, derrotado, faltam, posicionar, type Mar } from './naval/index.ts';
import { ladoDe, ladosValidos, pontas } from './domino/index.ts';

describe('Batalha Naval', () => {
  it('navio não passa da borda', () => {
    expect(casasDoNavio(3, 7, true)).toEqual([7, 8, 9]);
    expect(casasDoNavio(3, 8, true)).toBeNull();
    expect(casasDoNavio(2, 8 * LADO, false)).toEqual([80, 90]);
    expect(casasDoNavio(2, 9 * LADO, false)).toBeNull();
  });

  it('navios não encostam, nem na diagonal', () => {
    const um = colocar([], 3, 0, true)!; // casas 0, 1, 2
    expect(colocar(um, 2, 13, true)).toBeNull(); // 13 é diagonal do 2
    expect(colocar(um, 2, 3, true)).toBeNull(); // logo ao lado
    expect(colocar(um, 2, 20, true)).not.toBeNull(); // uma linha de folga
  });

  it('frota sorteada completa, sem navio encostado', () => {
    for (const semente of ['a', 'b', 'c']) {
      const navios = posicionar(semente);
      expect(navios.map((n) => n.casas.length).sort()).toEqual([...FROTA].sort());
      expect(faltam(navios)).toEqual([]);
      let refeita: typeof navios = [];
      for (const n of navios) {
        refeita = colocar(refeita, n.casas.length, n.casas[0], n.casas[1] - n.casas[0] === 1)!;
        expect(refeita).not.toBeNull();
      }
    }
  });

  it('água, acerto, afundou e derrota; tiro repetido não vale', () => {
    let m: Mar = { navios: [{ casas: [0, 1] }, { casas: [50, 60] }], tiros: [] };
    const tiro = (i: number) => { const r = atirar(m, i)!; m = r.mar; return r.resultado; };
    expect(tiro(5)).toBe('agua');
    expect(atirar(m, 5)).toBeNull();
    expect(tiro(0)).toBe('acerto');
    expect(tiro(1)).toBe('afundou');
    expect(derrotado(m)).toBe(false);
    tiro(50);
    expect(tiro(60)).toBe('afundou');
    expect(derrotado(m)).toBe(true);
  });
});

describe('Dominó: encaixe', () => {
  it('pontas da mesa e lados em que a pedra encaixa', () => {
    const mesa = { mesa: [[6, 3], [3, 1]] as [number, number][], obrigatoria: null };
    expect(pontas(mesa)).toEqual([6, 1]);
    expect(ladosValidos(mesa, [6, 2])).toEqual(['e']);
    expect(ladosValidos(mesa, [1, 4])).toEqual(['d']);
    expect(ladosValidos(mesa, [6, 1])).toEqual(['e', 'd']);
    expect(ladosValidos(mesa, [2, 4])).toEqual([]);
  });

  it('pontas iguais: um lado só, para não repetir a mesma jogada', () => {
    const mesa = { mesa: [[5, 2], [2, 5]] as [number, number][], obrigatoria: null };
    expect(ladosValidos(mesa, [5, 0])).toEqual(['e']);
  });

  it('mesa vazia: só a carroça obrigatória abre a primeira mão', () => {
    const e = { mesa: [] as [number, number][], obrigatoria: [6, 6] as [number, number] };
    expect(ladosValidos(e, [6, 6])).toEqual(['d']);
    expect(ladosValidos(e, [5, 5])).toEqual([]);
    expect(ladosValidos({ mesa: [], obrigatoria: null }, [1, 2])).toEqual(['d']);
  });

  it('com 4 jogadores, os parceiros somam no mesmo lado', () => {
    expect([0, 1, 2, 3].map((j) => ladoDe({ duplas: true }, j))).toEqual([0, 1, 0, 1]);
    expect([0, 1, 2].map((j) => ladoDe({ duplas: false }, j))).toEqual([0, 1, 2]);
  });
});
