import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { COLUNAS, LINHAS, intervalo, novaCobrinha, passo, virar } from './cobrinha/index.ts';

describe('Cobrinha', () => {
  it('anda, vira sem voltar para trás e guarda duas viradas rápidas', () => {
    const a = criarAleatorio('c1');
    const e = novaCobrinha(a);
    const [x, y] = e.corpo[0];
    expect(virar(e, 'baixo')).toBe(false);
    expect(virar(e, 'esquerda')).toBe(true);
    expect(virar(e, 'baixo')).toBe(true);
    passo(e, a);
    expect(e.corpo[0]).toEqual([x - 1, y]);
    passo(e, a);
    expect(e.corpo[0]).toEqual([x - 1, y + 1]);
    expect(e.corpo.length).toBe(3);
  });
  it('come, cresce e acelera; bate na parede', () => {
    const a = criarAleatorio('c2');
    const e = novaCobrinha(a);
    const [x, y] = e.corpo[0];
    e.comida = [x, y - 1];
    expect(passo(e, a)).toBe('comeu');
    expect(e.corpo.length).toBe(4);
    expect(e.pontos).toBe(1);
    expect(intervalo(e)).toBeLessThan(intervalo({ pontos: 0 }));
    let ev = null;
    for (let k = 0; k < LINHAS + 2 && !e.fim; k++) { e.comida = [COLUNAS - 1, LINHAS - 1]; ev = passo(e, a); }
    expect(ev).toBe('bateu');
    expect(e.fim).toBe(true);
  });
  it('bate no próprio corpo', () => {
    const a = criarAleatorio('c3');
    const e = novaCobrinha(a);
    e.corpo = [[5, 5], [5, 6], [6, 6], [6, 5], [6, 4]];
    e.direcao = 'cima';
    virar(e, 'direita');
    expect(passo(e, a)).toBe('bateu');
  });
});

describe('cobrinha sem paredes', () => {
  it('sai por cima e volta por baixo, e por um lado volta pelo outro', () => {
    const a = criarAleatorio('sp');
    const e = novaCobrinha(a, true);
    e.corpo = [[3, 0], [3, 1], [3, 2]];
    e.comida = [10, 10];
    expect(passo(e, a)).toBeNull();
    expect(e.corpo[0]).toEqual([3, LINHAS - 1]);
    expect(e.fim).toBe(false);
    virar(e, 'esquerda');
    e.corpo = [[0, 5], [1, 5], [2, 5]];
    passo(e, a);
    expect(e.corpo[0]).toEqual([COLUNAS - 1, 5]);
  });
  it('com paredes, sair da grade acaba a partida', () => {
    const a = criarAleatorio('cp');
    const e = novaCobrinha(a);
    e.corpo = [[3, 0], [3, 1], [3, 2]];
    e.comida = [10, 10];
    expect(passo(e, a)).toBe('bateu');
  });
});
