import { describe, expect, it } from 'vitest';
import { TABULEIROS, montar, pecas, pular, pulos } from './resta-um/index.ts';
import { despejar, gerarSepare, resolverSepare, resolvido as separado } from './separe/index.ts';
import { dicaRush, gerarRush, minimoMovimentos, resolvido as rushResolvido, limites, mover } from './rush/index.ts';
import { caminhoLivre, gerarSetas, tirar, vazio } from './setas/index.ts';
import { cruzadas, gerarDesembaraco } from './desembaraco/index.ts';

describe('resta um', () => {
  it('inglês começa com 32 peças e 4 pulos', () => {
    const e = montar(TABULEIROS[0]);
    expect(pecas(e)).toBe(32);
    expect(pulos(e)).toHaveLength(4);
    expect(pecas(pular(e, pulos(e)[0]))).toBe(31);
  });
});

describe('separe as cores', () => {
  it('gera tubos com solução que funciona', () => {
    const t = gerarSepare(6, 2, 's');
    const sol = resolverSepare(t)!;
    let x = t;
    for (const [a, b] of sol) x = despejar(x, a, b);
    expect(separado(x)).toBe(true);
  });
});

describe('hora do rush', () => {
  it('gera com o mínimo de movimentos pedido', () => {
    const r = gerarRush(8, 20, 'r');
    expect(minimoMovimentos(r.veiculos)).toBe(r.movimentos);
    expect(rushResolvido(r.veiculos)).toBe(false);
    for (const v of r.veiculos) {
      expect(v.x + (v.horizontal ? v.tam : 1)).toBeLessThanOrEqual(6);
      expect(v.y + (v.horizontal ? 1 : v.tam)).toBeLessThanOrEqual(6);
    }
  });
  it('seguir a dica resolve no mínimo de movimentos', () => {
    const r = gerarRush(8, 20, 'dica');
    let v = r.veiculos;
    for (let n = r.movimentos; n > 0; n--) { const d = dicaRush(v)!; expect(d.faltam).toBe(n); v = mover(v, d.k, d.passos); }
    expect(rushResolvido(v)).toBe(true);
  });
  it('limites e mover respeitam os outros carros', () => {
    const v = [{ x: 0, y: 2, tam: 2, horizontal: true }, { x: 3, y: 1, tam: 3, horizontal: false }];
    expect(limites(v, 0)).toEqual([0, 1]);
    expect(mover(v, 0, 1)[0].x).toBe(1);
  });
  it('as faixas difíceis saem no número de movimentos pedido, dentro do tabuleiro', () => {
    for (const [a, b, s] of [[9, 16, 'm'], [17, 26, 'd']] as const) {
      const r = gerarRush(a, b, s, 60000);
      expect(r.movimentos).toBeGreaterThanOrEqual(a);
      expect(r.movimentos).toBeLessThanOrEqual(b);
      expect(minimoMovimentos(r.veiculos)).toBe(r.movimentos);
      const casas = r.veiculos.flatMap((v) => Array.from({ length: v.tam }, (_, d) => (v.y + (v.horizontal ? 0 : d)) * 6 + v.x + (v.horizontal ? d : 0)));
      expect(new Set(casas).size).toBe(casas.length);
    }
  });
});

describe('setas', () => {
  it('a ordem inversa sempre resolve', () => {
    for (const sem of ['x', 'y', 'z']) {
      let s = gerarSetas(8, 11, 8, sem);
      const ocupadas = s.setas.reduce((n, x) => n + x.corpo.length, 0);
      expect(ocupadas).toBeGreaterThan(8 * 11 * 0.7);
      expect(s.setas.every((x) => x.corpo.length >= 2)).toBe(true);
      for (let passos = 0; passos < 200 && !vazio(s); passos++) {
        const livre = s.setas.find((x) => caminhoLivre(s, x.id));
        expect(livre).toBeDefined();
        s = tirar(s, livre!.id);
      }
      expect(vazio(s)).toBe(true);
    }
  });
});

describe('desembaraço', () => {
  it('gera grafo embaraçado', () => {
    const g = gerarDesembaraco(10, 'd');
    expect(cruzadas(g).size).toBeGreaterThan(0);
  });
});

import { minimoHanoi, moverHanoi, novaHanoi, podeMover, resolvidaHanoi, solucaoHanoi } from './hanoi/index.ts';
describe('torre de hanói', () => {
  it('não põe disco maior sobre menor nem move de haste vazia', () => {
    let e = novaHanoi(3);
    expect(e.hastes).toEqual([[3, 2, 1], [], []]);
    expect(podeMover(e, 1, 0)).toBe(false);
    e = moverHanoi(e, 0, 1);
    expect(podeMover(e, 0, 1)).toBe(false);
    expect(moverHanoi(e, 0, 1)).toBe(e);
    expect(e.movimentos).toBe(1);
  });
  it('a solução mínima tem 2^n − 1 movimentos e termina a torre', () => {
    for (let n = 1; n <= 8; n++) {
      let e = novaHanoi(n);
      const passos = solucaoHanoi(n);
      expect(passos.length).toBe(minimoHanoi(n));
      for (const [de, para] of passos) {
        expect(resolvidaHanoi(e)).toBe(false);
        const novo = moverHanoi(e, de, para);
        expect(novo).not.toBe(e);
        e = novo;
      }
      expect(resolvidaHanoi(e)).toBe(true);
      expect(e.movimentos).toBe(minimoHanoi(n));
    }
  });
  it('vale terminar na haste do meio', () => {
    let e = novaHanoi(2);
    for (const [de, para] of solucaoHanoi(2, 0, 1, 2)) e = moverHanoi(e, de, para);
    expect(resolvidaHanoi(e)).toBe(true);
  });
});
