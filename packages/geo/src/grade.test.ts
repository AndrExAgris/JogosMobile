import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { PAISES, acharPais, pais } from './paises/index.ts';
import { conferirCasa, emparelhar, gerarGrade, opcoesDaCasa, serve, textoPista } from './grade/index.ts';

const p = (nome: string) => acharPais(nome)!;

describe('grade de países', () => {
  it('toda grade tem solução com nove países diferentes que servem nas duas pistas', () => {
    for (const nivel of ['facil', 'medio', 'dificil'] as const) {
      let pior = 0;
      for (let k = 0; k < 120; k++) {
        const t = performance.now();
        const g = gerarGrade(nivel, criarAleatorio(`${nivel}-${k}`));
        pior = Math.max(pior, performance.now() - t);
        expect(new Set(g.solucao).size).toBe(9);
        g.solucao.forEach((id, i) => expect(conferirCasa(g, i, pais(id))).toBeNull());
        const textos = [...g.linhas, ...g.colunas].map(textoPista);
        expect(new Set(textos).size).toBe(6);
        for (const l of g.linhas) for (const c of g.colunas) expect(opcoesDaCasa(l, c).length).toBeGreaterThanOrEqual(nivel === 'facil' ? 6 : nivel === 'medio' ? 3 : 1);
      }
      expect(pior).toBeLessThan(1500);
    }
  }, 30_000);

  it('pistas conferem com países conhecidos', () => {
    expect(serve({ tipo: 'vizinho', valor: 'BRA' }, p('Uruguai'))).toBe(true);
    expect(serve({ tipo: 'vizinho', valor: 'BRA' }, p('Chile'))).toBe(false);
    expect(serve({ tipo: 'litoral', valor: false }, p('Bolívia'))).toBe(true);
    expect(serve({ tipo: 'letra', valor: 'A' }, p('Áustria'))).toBe(true);
    expect(serve({ tipo: 'vizinhos', valor: 1 }, p('Portugal'))).toBe(true);
    // Sri Lanka é ilha, embora a base ligue o país à Índia só por um lado.
    expect(serve({ tipo: 'vizinhos', valor: 0 }, p('Sri Lanka'))).toBe(true);
    expect(serve({ tipo: 'vizinho', valor: 'IND' }, p('Sri Lanka'))).toBe(false);
    // Kosovo está sem população na base: não vale nem como "menos de".
    expect(serve({ tipo: 'populacao', valor: 5e6, mais: false }, p('Kosovo'))).toBe(false);
  });

  it('textos', () => {
    expect(textoPista({ tipo: 'populacao', valor: 1e6, mais: false })).toBe('Menos de 1 milhão de habitantes');
    expect(textoPista({ tipo: 'area', valor: 3e5, mais: true })).toBe('Mais de 300 mil km²');
    expect(textoPista({ tipo: 'area', valor: 1e6, mais: true })).toBe('Mais de 1 milhão de km²');
    expect(textoPista({ tipo: 'vizinhos', valor: 1 })).toBe('Só 1 vizinho');
    expect(textoPista({ tipo: 'continente', valor: 'Oceania' })).toBe('Fica na Oceania');
    expect(PAISES.every((x) => !textoPista({ tipo: 'vizinho', valor: x.id }).includes('undefined'))).toBe(true);
  });

  it('emparelha quando as primeiras opções se chocam, e diz quando não dá', () => {
    expect(emparelhar([['a', 'b'], ['a'], ['b', 'c']])).toEqual(['b', 'a', 'c']);
    expect(emparelhar([['a'], ['a']])).toBeNull();
  });
});
