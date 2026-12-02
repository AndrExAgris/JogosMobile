import { describe, expect, it } from 'vitest';
import { aplicarPoquer, comparar, FICHAS_INICIAIS, jogadaPoquer, jogadasPoquer, melhorMao, nomeMao, novoPoquer, pote, retirarPoquer, type CartaPoquer, type EstadoPoquer, type NivelPoquer } from './poquer/index.ts';

const c = (t: string): CartaPoquer[] => t.split(' ').map((x) => ({ v: '23456789TJQKA'.indexOf(x[0]) + 2, n: 'shdc'.indexOf(x[1]) }));
const aplicar = (e: EstadoPoquer, a: Parameters<typeof aplicarPoquer>[2]) => {
  const r = aplicarPoquer(e, e.vez, a);
  if (typeof r === 'string') throw new Error(r);
  return r;
};
const soma = (e: EstadoPoquer) => e.fichas.reduce((a, b) => a + b, 0) + pote(e);

describe('pôquer', () => {
  it('nomes e ordem das mãos', () => {
    expect(nomeMao(melhorMao(c('As Ks Qs Js Ts 2d 3c')))).toBe('Royal flush');
    expect(nomeMao(melhorMao(c('Ah 2d 3c 4s 5h 9d Kc')))).toBe('Sequência');
    expect(nomeMao(melhorMao(c('Ah Ad Ac Ks Kh 2d 3c')))).toBe('Full house');
    expect(nomeMao(melhorMao(c('2h 7h 9h Jh Kh Ad Ac')))).toBe('Flush');
    expect(nomeMao(melhorMao(c('2h 2d 9c 9s Kh 5d 3c')))).toBe('Dois pares');
    expect(comparar(melhorMao(c('Ah Ad Kc Qs 2h 3d 7c')), melhorMao(c('Ah Ad Kc Js 2h 3d 7c')))).toBeGreaterThan(0);
    // A roda (A-2-3-4-5) perde para 2-3-4-5-6.
    expect(comparar(melhorMao(c('Ah 2d 3c 4s 5h')), melhorMao(c('2d 3c 4s 5h 6h')))).toBeLessThan(0);
    expect(nomeMao(melhorMao(c('Kd 2c 3c 4s 5h 6h')))).toBe('Sequência');
  });

  it('blinds, e com dois o botão é o pequeno e fala primeiro', () => {
    const e = novoPoquer(2, 'hu');
    expect(e.apostas[0]).toBe(10);
    expect(e.apostas[1]).toBe(20);
    expect(e.vez).toBe(0);
    const t = novoPoquer(4, 'quatro');
    expect([t.apostas[1], t.apostas[2]]).toEqual([10, 20]);
    expect(t.vez).toBe(3);
  });

  it('largar dá o pote ao outro; as fichas se conservam', () => {
    let e = novoPoquer(2, 'largar');
    e = aplicar(e, { tipo: 'largar' });
    expect(e.fichas[1]).toBe(FICHAS_INICIAIS + 10 - 10); // ganhou 10 do pequeno, já pôs o grande da mão nova
    expect(soma(e)).toBe(2 * FICHAS_INICIAIS);
  });

  it('aposta mínima e all-in', () => {
    let e = novoPoquer(3, 'aposta');
    expect(aplicarPoquer(e, e.vez, { tipo: 'apostar', ate: 30 })).toMatch(/mínima é 40/);
    e = aplicar(e, { tipo: 'apostar', ate: 1000 });
    expect(e.fichas[0]).toBe(0);
  });

  it('partidas inteiras com jogadas sorteadas: as fichas se conservam e um fica com todas', () => {
    let r = 0.123;
    const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    for (const n of [2, 3, 5, 8]) {
      let e = novoPoquer(n, `sorte-${n}`);
      let passos = 0;
      while (e.vencedor === null && passos < 50000) {
        const j = jogadasPoquer(e, e.vez);
        // Mais pagar e aumentar que largar, para a partida andar.
        const a = rnd() < 0.15 ? j[j.length - 1] : j[Math.floor(rnd() * j.length)];
        e = aplicar(e, a);
        expect(soma(e)).toBe(n * FICHAS_INICIAIS);
        passos++;
      }
      expect(e.vencedor).not.toBeNull();
      expect(e.fichas[e.vencedor!]).toBe(n * FICHAS_INICIAIS);
    }
  });

  it('o computador decide rápido e sempre com uma jogada válida', () => {
    let r = 0.5;
    const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
    let e = novoPoquer(4, 'ia');
    const inicio = Date.now();
    for (let k = 0; k < 40 && e.vencedor === null; k++) {
      const nivel = (['facil', 'medio', 'dificil'] as NivelPoquer[])[k % 3];
      e = aplicar(e, jogadaPoquer(e, e.vez, nivel, rnd));
    }
    expect((Date.now() - inicio) / 40).toBeLessThan(150);
  });

  it('quem sai fica fora e a mão segue', () => {
    let e = novoPoquer(3, 'sai');
    e = retirarPoquer(e, e.vez);
    expect(e.fora.filter(Boolean)).toHaveLength(1);
    expect(e.vencedor).toBeNull();
  });
});
