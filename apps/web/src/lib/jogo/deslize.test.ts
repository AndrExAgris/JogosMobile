import { describe, expect, it } from 'vitest';
import { movimentos } from './deslize.svelte.ts';

const lado = (p: string) => p === p.toUpperCase();
const t = (s: string) => [...s].map((c) => (c === '.' ? '' : c));

describe('peças que deslizam', () => {
  it('lance simples, captura e desfazer', () => {
    expect(movimentos(t('P...'), t('.P..'), lado)).toEqual([{ de: 0, para: 1 }]);
    expect(movimentos(t('P..p'), t('...P'), lado)).toEqual([{ de: 0, para: 3 }]);
    expect(movimentos(t('...P'), t('P..p'), lado)).toEqual([{ de: 3, para: 0 }]);
  });
  it('roque leva o rei e a torre; promoção liga o peão à dama', () => {
    expect(movimentos(t('K..R'), t('.RK.'), lado).sort((a, b) => a.de - b.de)).toEqual([{ de: 0, para: 2 }, { de: 3, para: 1 }]);
    expect(movimentos(t('P.r'), t('.Qr'), lado)).toEqual([{ de: 0, para: 1 }]);
  });
  it('peça colocada ou virada no lugar não desliza', () => {
    expect(movimentos(t('...'), t('.P.'), lado)).toEqual([]);
    expect(movimentos(t('p..'), t('P..'), lado)).toEqual([]);
  });
});
