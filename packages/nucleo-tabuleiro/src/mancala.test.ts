import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { jogarIA } from './ia/index.ts';
import { jogarMancala, lancesMancala, novaMancala, passosMancala, placarMancala, vencedorMancala, type EstadoMancala } from './mancala/index.ts';

const com = (casas: number[], vez: 0 | 1 = 0): EstadoMancala => ({ casas, vez, fim: false, ultimo: null });
const total = (e: EstadoMancala) => e.casas.reduce((a, b) => a + b, 0);

describe('mancala', () => {
  it('última semente no próprio depósito dá outra jogada', () => {
    const e = jogarMancala(novaMancala(), 2);
    expect(e.casas).toEqual([4, 4, 0, 5, 5, 5, 1, 4, 4, 4, 4, 4, 4, 0]);
    expect(e.vez).toBe(0);
    expect(jogarMancala(e, 5).vez).toBe(1);
  });

  it('pula o depósito do outro numa volta longa', () => {
    const e = jogarMancala(com([0, 1, 0, 0, 0, 9, 0, 1, 1, 1, 1, 1, 1, 0]), 5);
    expect(e.casas).toEqual([1, 2, 0, 0, 0, 0, 1, 2, 2, 2, 2, 2, 2, 0]);
  });

  it('captura ao cair numa casa própria vazia com sementes em frente, e só nesse caso', () => {
    const captura = jogarMancala(com([1, 0, 0, 0, 0, 3, 2, 0, 0, 0, 0, 5, 1, 0]), 0);
    expect(captura.casas).toEqual([0, 0, 0, 0, 0, 3, 8, 0, 0, 0, 0, 0, 1, 0]);
    // Em frente vazia: a semente fica.
    const semNada = jogarMancala(com([1, 0, 0, 0, 0, 3, 2, 0, 0, 0, 0, 0, 1, 0]), 0);
    expect(semNada.casas[1]).toBe(1);
    // Casa vazia do outro lado não captura.
    const doOutro = jogarMancala(com([0, 0, 3, 0, 0, 2, 0, 0, 4, 0, 0, 0, 0, 0]), 5);
    expect(doOutro.casas).toEqual([0, 0, 3, 0, 0, 0, 1, 1, 4, 0, 0, 0, 0, 0]);
  });

  it('acaba quando um lado esvazia, e o outro recolhe o que sobrou', () => {
    const e = jogarMancala(com([0, 0, 0, 0, 0, 1, 20, 3, 0, 0, 0, 0, 2, 22]), 5);
    expect(e.fim).toBe(true);
    expect(placarMancala(e)).toEqual([21, 27]);
    expect(vencedorMancala(e)).toBe(1);
    expect(lancesMancala(e)).toEqual([]);
  });

  it('partidas ao acaso: 48 sementes sempre, e o último quadro é o estado novo', () => {
    const rnd = criarAleatorio('mancala');
    for (let k = 0; k < 300; k++) {
      let e = novaMancala();
      for (let n = 0; !e.fim; n++) {
        expect(n).toBeLessThan(300);
        const l = lancesMancala(e);
        expect(l.length).toBeGreaterThan(0);
        const casa = l[rnd.inteiro(l.length)];
        const p = passosMancala(e, casa)!;
        e = jogarMancala(e, casa);
        expect(p.quadros.at(-1)).toEqual(e.casas);
        expect(total(e)).toBe(48);
      }
      expect(e.casas[6] + e.casas[13]).toBe(48);
    }
  });

  it('computador: o difícil ganha quase sempre de quem joga ao acaso, e o médio ganha do fácil', () => {
    const jogar = (a: (e: EstadoMancala) => number, b: (e: EstadoMancala) => number) => {
      let e = novaMancala();
      while (!e.fim) e = jogarMancala(e, e.vez === 0 ? a(e) : b(e));
      return vencedorMancala(e);
    };
    const rnd = criarAleatorio('acaso');
    const acaso = (e: EstadoMancala) => { const l = lancesMancala(e); return l[rnd.inteiro(l.length)]; };
    const pc = (nivel: 'facil' | 'medio' | 'dificil') => (e: EstadoMancala) => jogarIA('mancala', e, nivel) as number;
    let v = 0;
    for (let k = 0; k < 6; k++) if (jogar(acaso, pc('dificil')) === 1) v++;
    expect(v).toBeGreaterThanOrEqual(5);
    let m = 0;
    for (let k = 0; k < 10; k++) if (jogar(pc('facil'), pc('medio')) === 1) m++;
    expect(m).toBeGreaterThanOrEqual(7);
  }, 60_000);
});
