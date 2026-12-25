import { describe, expect, it } from 'vitest';
import { distancia, empurrar, gerarDeslizante, pecaPara, resolvida, temSolucao, type Grade } from './deslizante/index.ts';

const pronta = (n: number): Grade => Array.from({ length: n * n }, (_, i) => (i + 1) % (n * n));

describe('15 deslizante', () => {
  it('a paridade separa certo as 3 × 3 com solução: metade das posições alcançáveis a partir da pronta', () => {
    // Busca completa na 2 × 3 não serve (só grades quadradas): 3 × 3 tem 9!/2 posições alcançáveis.
    const vistas = new Set<string>([pronta(3).join('')]);
    let fila = [pronta(3)];
    while (fila.length) {
      const prox: Grade[] = [];
      for (const g of fila) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = pecaPara(g, dx, dy);
        if (i < 0) continue;
        const v = empurrar(g, i)!;
        const k = v.join('');
        if (!vistas.has(k)) { vistas.add(k); prox.push(v); }
      }
      fila = prox;
    }
    expect(vistas.size).toBe(181440);
    for (const k of [...vistas].slice(0, 3000)) expect(temSolucao([...k].map(Number))).toBe(true);
    for (let s = 0; s < 200; s++) expect(vistas.has(gerarDeslizante(3, `v${s}`).join(''))).toBe(true);
  });

  it('gera 3 × 3, 4 × 4 e 5 × 5 com solução, com todas as peças e longe do fim', () => {
    for (const n of [3, 4, 5]) for (let s = 0; s < 200; s++) {
      const g = gerarDeslizante(n, `d${n}-${s}`);
      expect([...g].sort((a, b) => a - b)).toEqual(Array.from({ length: n * n }, (_, i) => i));
      expect(temSolucao(g)).toBe(true);
      expect(resolvida(g)).toBe(false);
      expect(distancia(g)).toBeGreaterThanOrEqual(n * n);
    }
  });

  it('jogadas legais nunca mudam a paridade, também no lado par', () => {
    let g = gerarDeslizante(4, 'p');
    for (let k = 0; k < 500; k++) {
      const i = pecaPara(g, ...([[1, 0], [-1, 0], [0, 1], [0, -1]][(k * 7 + g[3]) % 4] as [number, number]));
      if (i >= 0) g = empurrar(g, i)!;
      expect(temSolucao(g)).toBe(true);
    }
    expect(temSolucao([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 14, 0])).toBe(false);
  });

  it('empurra a linha inteira e recusa casa fora da linha e da coluna do vazio', () => {
    const g = pronta(3);
    expect(empurrar(g, 6)).toEqual([1, 2, 3, 4, 5, 6, 0, 7, 8]);
    expect(empurrar(g, 2)).toEqual([1, 2, 0, 4, 5, 3, 7, 8, 6]);
    expect(empurrar(g, 4)).toBeNull();
    expect(empurrar(g, 8)).toBeNull();
    expect(resolvida(g)).toBe(true);
  });
});
