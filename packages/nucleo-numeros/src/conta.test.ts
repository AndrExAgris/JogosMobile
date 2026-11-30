import { describe, expect, it } from 'vitest';
import { aplicar, gerarConta, resolverConta } from './conta/index.ts';

describe('conta certa', () => {
  it('só aceita resultados inteiros e positivos', () => {
    expect(aplicar(3, '−', 5)).toBeNull();
    expect(aplicar(7, '÷', 2)).toBeNull();
    expect(aplicar(8, '÷', 2)).toBe(4);
  });
  it('resolve um caso conhecido', () => {
    const r = resolverConta([25, 50, 75, 100, 3, 6], 952);
    expect(r.valor).toBe(952);
  });
  it('gera rodadas sempre exatas', () => {
    for (let i = 0; i < 5; i++) {
      const r = gerarConta(`c${i}`, 2);
      expect(r.numeros).toHaveLength(6);
      const sol = resolverConta(r.numeros, r.alvo);
      expect(sol.valor).toBe(r.alvo);
      // Os passos refazem o alvo.
      expect(sol.passos[sol.passos.length - 1].r).toBe(r.alvo);
    }
  });
});

import { mover2048, novo2048, podeJogar, type Estado2048 } from './dois-mil/index.ts';
describe('2048', () => {
  const com = (vals: number[]): Estado2048 => ({ n: 4, pecas: vals.map((v, i) => ({ id: i + 1, v, i })).filter((p) => p.v), pontos: 0, jogadas: 0, proximoId: 100, semente: 's', maior: 0 });
  it('começa com duas peças', () => {
    expect(novo2048(4, 'x').pecas.length).toBe(2);
  });
  it('junta pares uma vez só por jogada', () => {
    const e = mover2048(com([2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 'esquerda')!;
    const linha = e.pecas.filter((p) => p.i < 4 && !p.nova).sort((a, b) => a.i - b.i).map((p) => p.v);
    expect(linha).toEqual([4, 4]);
    expect(e.pontos).toBe(8);
  });
  it('não conta jogada que não mexe nada', () => {
    expect(mover2048(com([2, 4, 2, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), 'esquerda')).toBeNull();
  });
  it('percebe o fim', () => {
    expect(podeJogar(com([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]))).toBe(false);
  });
});
