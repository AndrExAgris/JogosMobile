import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { QUEBRA_CABECAS, enviar, novoConexoes, venceu, perdeu } from './conexoes/index.ts';

describe('Conexões', () => {
  it('banco com 16 palavras distintas por quebra-cabeça', () => {
    expect(QUEBRA_CABECAS.length).toBeGreaterThanOrEqual(100);
    for (const q of QUEBRA_CABECAS) {
      expect(q.length).toBe(4);
      expect(new Set(q.flatMap((g) => g.palavras)).size).toBe(16);
      expect(q.map((g) => g.cor)).toEqual([1, 2, 3, 4]);
    }
  });
  it('acerto, falta uma, repetido e derrota', () => {
    let e = novoConexoes(criarAleatorio('a'), 0);
    const [g1, g2] = e.grupos;
    let r = enviar(e, g1.palavras);
    expect(r.resposta).toBe('certo');
    e = r.estado;
    const quase = [...g2.palavras.slice(0, 3), e.grupos[2].palavras[0]];
    r = enviar(e, quase);
    expect(r.resposta).toBe('falta-uma');
    expect(enviar(r.estado, quase).resposta).toBe('repetido');
    e = r.estado;
    for (const g of e.grupos.slice(1)) e = enviar(e, g.palavras).estado;
    expect(venceu(e)).toBe(true);
    let f = novoConexoes(criarAleatorio('b'), 1);
    const m = f.grupos;
    for (let k = 0; k < 4; k++) f = enviar(f, [m[0].palavras[0], m[1].palavras[0], m[2].palavras[k], m[3].palavras[k]]).estado;
    expect(perdeu(f)).toBe(true);
  });
});
