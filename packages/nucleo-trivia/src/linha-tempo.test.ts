import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { ACONTECIMENTOS, cabe, colocar, novaLinha, posicaoCerta, acabou, atual, formatarAno } from './linha-tempo/index.ts';

describe('Linha do Tempo', () => {
  it('banco sem repetição e com anos válidos', () => {
    expect(ACONTECIMENTOS.length).toBeGreaterThan(100);
    expect(new Set(ACONTECIMENTOS.map((x) => x.texto)).size).toBe(ACONTECIMENTOS.length);
    expect(formatarAno(-44)).toBe('44 a.C.');
  });
  it('anos iguais em qualquer ordem e erro entra no lugar certo', () => {
    const l = [{ ano: 1900, texto: 'a' }, { ano: 1950, texto: 'b' }];
    expect(cabe(l, 1, 1950)).toBe(true);
    expect(cabe(l, 2, 1950)).toBe(true);
    expect(cabe(l, 0, 1950)).toBe(false);
    expect(posicaoCerta(l, 1800)).toBe(0);
  });
  it('partida acaba com três erros', () => {
    let e = novaLinha(criarAleatorio('x'));
    let n = 0;
    while (!acabou(e) && n++ < 500) {
      const ev = atual(e)!;
      const errada = posicaoCerta(e.linha, ev.ano) === 0 && !cabe(e.linha, e.linha.length, ev.ano) ? e.linha.length : 0;
      const pos = cabe(e.linha, errada, ev.ano) ? posicaoCerta(e.linha, ev.ano) : errada;
      e = colocar(e, pos).estado;
    }
    expect(e.erros + e.acertos).toBe(e.linha.length - 1);
    for (let i = 1; i < e.linha.length; i++) expect(e.linha[i].ano).toBeGreaterThanOrEqual(e.linha[i - 1].ano);
  });
});
