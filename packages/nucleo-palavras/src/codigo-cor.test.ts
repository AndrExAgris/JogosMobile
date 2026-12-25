import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { canais, codigoValido, marcar, melhoresMarcas, resultado, sortearCodigo } from './codigo-cor/index.ts';

describe('código da cor', () => {
  it('sorteia seis dígitos hexadecimais, com zeros à esquerda', () => {
    const rnd = criarAleatorio('cor');
    const vistos = new Set<string>();
    let comZero = 0;
    for (let k = 0; k < 2000; k++) {
      const c = sortearCodigo(rnd);
      expect(codigoValido(c)).toBe(true);
      if (c[0] === '0') comZero++;
      vistos.add(c);
    }
    expect(vistos.size).toBeGreaterThan(1990);
    expect(comZero).toBeGreaterThan(80);
    expect(canais('ff8000')).toEqual([255, 128, 0]);
  });

  it('marca por posição, com dígitos repetidos contados certo', () => {
    expect(marcar('ff0000', '0000ff')).toEqual(['lugar', 'lugar', 'certa', 'certa', 'lugar', 'lugar']);
    expect(marcar('aaaaaa', 'a0b1c2')).toEqual(['certa', 'nao', 'nao', 'nao', 'nao', 'nao']);
    expect(marcar('12ab12', '21ba00')).toEqual(['lugar', 'lugar', 'lugar', 'lugar', 'nao', 'nao']);
    expect(melhoresMarcas(['aaaaaa', '0b0000'], 'a0b1c2')).toEqual({ a: 'certa', 0: 'lugar', b: 'lugar' });
  });

  it('acaba no acerto ou no sexto palpite', () => {
    expect(resultado(['112233'], '112233')).toBe('vitoria');
    expect(resultado(['112233', '445566'], '000000')).toBeNull();
    expect(resultado(Array(6).fill('112233'), '000000')).toBe('derrota');
  });
});
