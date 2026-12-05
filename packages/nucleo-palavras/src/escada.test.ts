import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { atual, caminho, chegou, conferir, dica, montarGrafo, sortearEscada, subir } from './escada/index.ts';

const palavras = ['gato', 'rato', 'pato', 'pata', 'pira', 'mata', 'mato', 'muro', 'puro', 'pura', 'para', 'pela', 'bola', 'mola', 'gola', 'gata'];
const g = montarGrafo(palavras);

describe('escada de palavras', () => {
  it('caminho mais curto', () => {
    expect(caminho(g, 'gato', 'mata')).toEqual(['gato', 'mato', 'mata']);
    expect(caminho(g, 'gato', 'bola')).toBeNull();
  });

  it('confere os degraus', () => {
    const e = { inicio: 'gato', fim: 'pura', minimo: 4, degraus: [], dicas: 0 };
    const v = new Set(palavras);
    expect(conferir(e, 'rato', v)).toBeNull();
    expect(conferir(e, 'rata', v)).toBe('uma-letra');
    expect(conferir(e, 'gatx', v)).toBe('nao-existe');
    expect(conferir(e, 'gat', v)).toBe('tamanho');
    const e2 = subir(e, 'pato');
    expect(atual(e2)).toBe('pato');
    expect(conferir(e2, 'gato', v)).toBe('repetida');
    expect(dica(e2, g, g)).toBe('pata');
  });

  it('sorteia com o mínimo na faixa e dá para chegar seguindo as dicas', () => {
    const e = sortearEscada(g, palavras, [2, 4], criarAleatorio('x'));
    expect(e.minimo).toBeGreaterThanOrEqual(2);
    expect(e.minimo).toBeLessThanOrEqual(4);
    let x = e;
    for (let k = 0; k < 10 && !chegou(x); k++) x = subir(x, dica(x, g, g)!);
    expect(chegou(x)).toBe(true);
    expect(x.degraus.length).toBe(e.minimo);
  });
});
