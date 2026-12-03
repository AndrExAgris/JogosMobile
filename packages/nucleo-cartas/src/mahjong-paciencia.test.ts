import { describe, expect, it } from 'vitest';
import { dica, FORMACOES, acharFormacao, combinam, embaralhar, novaPaciencia, paresLivres, retirar, venceu, } from './mahjong-paciencia/index.ts';

describe('mahjong paciência', () => {
  it('formações com número par de peças, sem posições repetidas', () => {
    for (const f of FORMACOES) {
      expect(f.posicoes.length % 2).toBe(0);
      expect(new Set(f.posicoes.map((p) => `${p.x},${p.y},${p.z}`)).size).toBe(f.posicoes.length);
      // Toda peça de cima apoia em peças da camada de baixo.
      for (const p of f.posicoes) if (p.z) expect(f.posicoes.some((q) => q.z === p.z - 1 && Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2)).toBe(true);
    }
    expect(FORMACOES.map((f) => f.posicoes.length)).toEqual([80, 96, 142]);
  });
  it('cada peça tem par e a partida tem solução', () => {
    for (const f of FORMACOES) for (const s of ['a', 'b']) {
      const e = novaPaciencia(f.id, `${f.id}-${s}`);
      const sobra = [...e.pecas];
      while (sobra.length) { const t = sobra.pop()!; const k = sobra.findIndex((u) => combinam(t, u)); expect(k).toBeGreaterThanOrEqual(0); sobra.splice(k, 1); }
      // A ordem do gerador resolve a partida.
      let x = e;
      for (const [i, j] of e.solucao) { const y = retirar(x, i, j); expect(y).not.toBeNull(); x = y!; }
      expect(venceu(x)).toBe(true);
    }
  });
  it('embaralhar mantém as peças e a solução', () => {
    let e = novaPaciencia('piramide', 'x');
    for (let k = 0; k < 10; k++) { const [i, j] = paresLivres(e)[0]; e = retirar(e, i, j)!; }
    const n = embaralhar(e, 'y');
    expect(n.pecas.filter((t) => t >= 0).sort()).toEqual(e.pecas.filter((t) => t >= 0).sort());
    expect(n.embaralhadas).toBe(1);
    let x = n;
    for (const [i, j] of n.solucao) x = retirar(x, i, j)!;
    expect(venceu(x)).toBe(true);
    expect(acharFormacao('nada').id).toBe('piramide');
    expect(dica(n)).toEqual(n.solucao[0]);
  });
});
