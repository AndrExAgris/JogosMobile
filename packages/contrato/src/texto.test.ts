import { describe, expect, it } from 'vitest';
import { quebrarLinhas, type PedacoTexto } from './texto.ts';

/** Monta as linhas como texto, com o hífen da palavra partida, para conferir fácil. */
function montar(frase: string, largura: number): string[] {
  const palavras = frase.split(' ');
  return quebrarLinhas(palavras.map((p) => p.length), largura).map((l: PedacoTexto[]) =>
    l.map((x) => palavras[x.palavra].slice(x.inicio, x.fim) + (x.continua ? '-' : '')).join(' '));
}

describe('quebrarLinhas', () => {
  it('quebra entre palavras, sem passar da largura', () => {
    expect(montar('O RATO ROEU A ROUPA DO REI', 10)).toEqual(['O RATO', 'ROEU A', 'ROUPA DO', 'REI']);
    expect(montar('CURTO', 10)).toEqual(['CURTO']);
  });

  it('palavra exatamente do tamanho da linha fica inteira', () => {
    expect(montar('AB ABCDEFGHIJ CD', 10)).toEqual(['AB', 'ABCDEFGHIJ', 'CD']);
  });

  it('palavra maior que a linha é partida com hífen, e o resto segue na mesma linha da próxima', () => {
    expect(montar('A INCONSTITUCIONALISSIMAMENTE E', 10)).toEqual(['A', 'INCONSTIT-', 'UCIONALIS-', 'SIMAMENTE', 'E']);
    expect(montar('INCONSTITUCIONAL DE', 10)).toEqual(['INCONSTIT-', 'UCIONAL DE']);
  });

  it('palavra partida não deixa uma ou duas letras sozinhas', () => {
    expect(montar('ABCDEFGHIJK', 10)).toEqual(['ABCDEFGH-', 'IJK']);
  });

  it('nenhuma linha passa da largura e nenhuma letra se perde', () => {
    const frase = 'PARALELEPIPEDO OTORRINOLARINGOLOGISTA E UM A DE PNEUMOULTRAMICROSCOPICOSSILICOVULCANOCONIOTICO FIM';
    for (const largura of [2, 3, 5, 8, 12, 20, 60]) {
      const linhas = montar(frase, largura);
      for (const l of linhas) expect(l.length).toBeLessThanOrEqual(largura);
      expect(linhas.join(' ').replace(/- /g, '').replace(/-$/, '')).toBe(frase);
    }
  });

  it('espaço entre palavras configurável', () => {
    expect(montar('AB CD EF', 5)).toEqual(['AB CD', 'EF']);
    const palavras = ['AB', 'CD', 'EF'];
    const l = quebrarLinhas(palavras.map((p) => p.length), 5, 2);
    expect(l.length).toBe(3);
  });

  it('texto vazio não tem linha', () => {
    expect(quebrarLinhas([], 10)).toEqual([]);
  });
});
