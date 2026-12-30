import { describe, expect, it } from 'vitest';
import { PAISES, acharPais, caixa, caminhoFronteiras, distanciaBordas, distanciaCapitais, enquadrarViagem, rumo, sortearViagem, sugerir } from './paises/index.ts';

describe('base de países', () => {
  it('tem os países com nome em português do Brasil', () => {
    expect(PAISES.length).toBeGreaterThan(190);
    expect(acharPais('quenia')?.id).toBe('KEN');
    expect(acharPais('Holanda')?.id).toBe('NLD');
    expect(sugerir('bra')[0].nome).toBe('Brasil');
  });
  it('distâncias e direção', () => {
    expect(distanciaBordas('BRA', 'ARG')).toBe(0);
    expect(distanciaBordas('BRA', 'PRT')).toBeGreaterThan(4000);
    const d = distanciaCapitais('BRA', 'ARG');
    expect(d).toBeGreaterThan(2000);
    expect(d).toBeLessThan(2500);
    const r = rumo([0, 0], [10, 0]);
    expect(r).toBeCloseTo(0, 0);
  });
  it('caminho pelas fronteiras', () => {
    const c = caminhoFronteiras('PRT', 'DEU')!;
    expect(c[0]).toBe('PRT');
    expect(c[c.length - 1]).toBe('DEU');
    expect(c.length).toBe(4);
    const v = sortearViagem('x');
    expect(v.caminho.length).toBeGreaterThanOrEqual(4);
  });
});

describe('mapa da viagem', () => {
  it('país enorme no meio não abre o mapa, e as capitais das pontas ficam à vista', () => {
    const id = (n: string) => acharPais(n)!.id;
    const v = enquadrarViagem(['Finlândia', 'Rússia', 'Geórgia'].map(id));
    expect(v[2]).toBeLessThan(80);
    expect(caixa(id('Rússia'))[2]).toBeGreaterThan(100);
    for (let k = 0; k < 40; k++) {
      const { caminho } = sortearViagem(`mapa-${k}`, 2, 6);
      const [x, y, w, h] = enquadrarViagem(caminho);
      for (const p of [caminho[0], caminho[caminho.length - 1]]) {
        const [la, lo] = PAISES.find((q) => q.id === p)!.latlon;
        expect(lo).toBeGreaterThan(x); expect(lo).toBeLessThan(x + w);
        expect(-la).toBeGreaterThan(y); expect(-la).toBeLessThan(y + h);
      }
    }
  });
});
