import { describe, expect, it } from 'vitest';
import { casasComErro, contarSolucoes, gerarSlither, lados, nArestas, resolveu, umLaco } from './slitherlink/index.ts';

describe('slitherlink', () => {
  it('um laço em volta de uma casa', () => {
    const linhas = new Array(nArestas(2, 2)).fill(0);
    for (const e of lados(2, 2, 0)) linhas[e] = 1;
    expect(umLaco(2, 2, linhas)).toBe(true);
    for (const e of lados(2, 2, 3)) linhas[e] = 1;
    expect(umLaco(2, 2, linhas)).toBe(false);
  });

  it('gera com solução única e a solução resolve', () => {
    for (const [n, nivel] of [[5, 'facil'], [7, 'medio']] as const) {
      const t0 = performance.now();
      const p = gerarSlither(n, n, `t${n}`, nivel);
      const ms = performance.now() - t0;
      expect(contarSolucoes(n, n, p.pistas)).toBe(1);
      expect(resolveu(p, p.solucao)).toBe(true);
      expect(casasComErro(p, p.solucao)).toEqual([]);
      console.log(n, nivel, Math.round(ms), 'ms', p.pistas.filter((x) => x >= 0).length, 'pistas');
    }
  });

  it('10 × 10 no tempo', () => {
    const t0 = performance.now();
    const p = gerarSlither(10, 10, 'q1', 'dificil');
    console.log('10x10', Math.round(performance.now() - t0), 'ms', p.pistas.filter((x) => x >= 0).length, 'pistas');
    expect(resolveu(p, p.solucao)).toBe(true);
  }, 60000);
});
