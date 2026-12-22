import { describe, expect, it } from 'vitest';
import { CATEGORIAS_QUEM, baralhoQuem } from './quem/index.ts';
import { COLUNAS, LINHAS, casaValida, nomeCasa, pontosDador, pontosMarca, sortearCasa } from './cores/index.ts';
import { criarAleatorio } from '@ja/contrato';

describe('Quem Sou Eu', () => {
  it('categorias com nome, ícone e cartas sem repetir', () => {
    expect(CATEGORIAS_QUEM.length).toBeGreaterThan(3);
    for (const c of CATEGORIAS_QUEM) {
      expect(c.nome && c.icone).toBeTruthy();
      expect(c.itens.length).toBeGreaterThan(20);
      expect(new Set(c.itens.map((i) => i.n)).size).toBe(c.itens.length);
    }
  });

  it('baralho embaralha sem perder cartas e repete com a mesma semente', () => {
    const cat = CATEGORIAS_QUEM[0];
    const b = baralhoQuem(cat.id, 's1');
    expect(b.map((x) => x.n).sort()).toEqual(cat.itens.map((x) => x.n).sort());
    expect(baralhoQuem(cat.id, 's1')).toEqual(b);
    expect(baralhoQuem(cat.id, 's2')).not.toEqual(b);
    // A ordem original da categoria não é alterada.
    expect(cat.itens).not.toBe(b);
  });

  it('"todas" junta as categorias; categoria inexistente dá baralho vazio', () => {
    const total = CATEGORIAS_QUEM.reduce((s, c) => s + c.itens.length, 0);
    expect(baralhoQuem('todas', 'x')).toHaveLength(total);
    expect(baralhoQuem('nao-existe', 'x')).toEqual([]);
  });
});

describe('Pistas de Cor: pontuação', () => {
  it('3 na casa exata, 1 nas 8 em volta, 0 mais longe', () => {
    const alvo = 5 * COLUNAS + 5;
    expect(pontosMarca(alvo, alvo)).toBe(3);
    expect(pontosMarca(alvo, alvo + COLUNAS + 1)).toBe(1); // diagonal
    expect(pontosMarca(alvo, alvo + 2)).toBe(0);
  });

  it('quem dá a dica ganha 1 por marca a até uma casa', () => {
    const alvo = 3 * COLUNAS + 3;
    expect(pontosDador(alvo, [alvo, alvo - 1, alvo + 2 * COLUNAS])).toBe(2);
  });

  it('nome da casa e sorteio fora das colunas das pontas', () => {
    expect(nomeCasa(0)).toBe('A1');
    expect(nomeCasa(COLUNAS + 6)).toBe('B7');
    const a = criarAleatorio('cores');
    for (let i = 0; i < 300; i++) {
      const c = sortearCasa(a);
      expect(casaValida(c)).toBe(true);
      expect(c % COLUNAS).not.toBe(0);
      expect(c % COLUNAS).not.toBe(COLUNAS - 1);
    }
    expect(casaValida(LINHAS * COLUNAS)).toBe(false);
    expect(casaValida(-1)).toBe(false);
    expect(casaValida(1.5)).toBe(false);
  });
});
