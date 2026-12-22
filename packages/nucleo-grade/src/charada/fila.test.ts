import { describe, expect, it } from 'vitest';
import { dicaVisivel, passarDicaFila, tamanhoFila } from './index.ts';

describe('fila de dicas da charada', () => {
  const de = (s: number[]) => (i: number) => s.includes(i);

  it('a dica à vista cumprida fica na tela até passar', () => {
    // Vendo a 2, que acabou de ser cumprida: continua a 2.
    expect(dicaVisivel(6, de([2]), 2)).toBe(2);
    expect(tamanhoFila(6, de([2]), 2)).toBe(6);
    // Passar vai para a 3; voltar da 3 vai para a 1 (a 2 saiu).
    const prox = passarDicaFila(6, de([2]), 2, 1);
    expect(prox).toBe(3);
    expect(passarDicaFila(6, de([2]), prox, -1)).toBe(1);
    expect(tamanhoFila(6, de([2]), prox)).toBe(5);
  });

  it('voltar a partir da cumprida vai para a anterior a ela', () => {
    expect(passarDicaFila(6, de([2]), 2, -1)).toBe(1);
  });

  it('cumprir outra dica não muda a que está à vista', () => {
    expect(dicaVisivel(6, de([1]), 3)).toBe(3);
    expect(passarDicaFila(6, de([1]), 3, -1)).toBe(2);
    expect(passarDicaFila(6, de([1]), 2, -1)).toBe(0);
    expect(passarDicaFila(6, de([4]), 3, 1)).toBe(5);
  });

  it('dá a volta e termina sem dicas', () => {
    expect(passarDicaFila(4, de([0, 1]), 3, 1)).toBe(2);
    expect(passarDicaFila(3, de([0, 1, 2]), 2, 1)).toBe(-1);
    expect(dicaVisivel(3, de([0, 1, 2]), -1)).toBe(-1);
    expect(dicaVisivel(3, de([0]), -1)).toBe(1);
    // Só a à vista falta: passar fica nela.
    expect(passarDicaFila(3, de([0, 1]), 2, 1)).toBe(2);
  });
});
