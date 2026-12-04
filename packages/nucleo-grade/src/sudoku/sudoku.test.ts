import { describe, expect, it } from 'vitest';
import { candidatos, conflitos, contarSolucoes, gerarSudoku, type Regra } from './index.ts';

function valida(regras: Regra[], q: ReturnType<typeof gerarSudoku>) {
  expect(conflitos(regras, q.solucao, q).size).toBe(0);
  for (let i = 0; i < 81; i++) if (q.dadas[i]) expect(q.dadas[i]).toBe(q.solucao[i]);
  expect(contarSolucoes(regras, q.dadas, q)).toBe(1);
}

describe('sudoku', () => {
  it('gera clássico fácil, médio e difícil com solução única', () => {
    for (const d of ['facil', 'medio', 'dificil'] as const) {
      const q = gerarSudoku({ regras: [], dificuldade: d, semente: `c-${d}`, prazo: 3000 });
      valida([], q);
    }
  });
  it('gera com regras globais', () => {
    for (const regras of [['diagonais'], ['anti-rei'], ['anti-cavalo'], ['nao-consecutivo'], ['diagonais', 'anti-rei']] as Regra[][]) {
      const q = gerarSudoku({ regras, dificuldade: 'medio', semente: regras.join('+'), prazo: 3000 });
      valida(regras, q);
    }
  }, 30000);
  it('gera killer com gaiolas que somam certo', () => {
    const q = gerarSudoku({ regras: ['killer'], dificuldade: 'medio', semente: 'k', prazo: 4000 });
    expect(q.gaiolas.length).toBeGreaterThan(15);
    for (const g of q.gaiolas) expect(g.casas.reduce((s, c) => s + q.solucao[c], 0)).toBe(g.soma);
    valida(['killer'], q);
  }, 30000);
  it('gera com pistas de Kropki, XV, par e ímpar e termômetro, e tudo junto', () => {
    for (const regras of [['kropki'], ['xv'], ['par-impar'], ['termometro'], ['killer', 'kropki', 'xv', 'par-impar', 'termometro', 'diagonais', 'anti-rei']] as Regra[][]) {
      const t = Date.now();
      const q = gerarSudoku({ regras, dificuldade: 'dificil', semente: regras.join('+'), prazo: 4000 });
      valida(regras, q);
      if (regras.includes('termometro')) for (const th of q.termometros!) for (let k = 1; k < th.length; k++) expect(q.solucao[th[k]]).toBeGreaterThan(q.solucao[th[k - 1]]);
      console.log(regras.join('+'), Date.now() - t, 'ms', q.dadas.filter(Boolean).length, 'dadas');
    }
  }, 60000);
  it('avisa quando a combinação é impossível', () => {
    expect(() => gerarSudoku({ regras: ['diagonais', 'anti-rei', 'anti-cavalo', 'nao-consecutivo'], dificuldade: 'facil', semente: 'x', prazo: 2000 })).toThrow(/Não foi possível/);
  }, 30000);
  it('acusa conflitos', () => {
    const g = new Array(81).fill(0);
    g[0] = 5; g[1] = 5;
    expect(conflitos([], g)).toEqual(new Set([0, 1]));
    const h = new Array(81).fill(0);
    h[0] = 4; h[1] = 5;
    expect(conflitos(['nao-consecutivo'], h).size).toBe(2);
  });
  it('candidatos respeitam o termômetro, o killer e o Kropki', () => {
    const vazia = new Array(81).fill(0);
    const dig = (m: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => m & (1 << d));
    // Termômetro de 4 casas na primeira linha: k-ésima casa entre k e 5 + k.
    const t = candidatos(['termometro'], vazia, { termometros: [[0, 1, 2, 3]] });
    expect(dig(t[0])).toEqual([1, 2, 3, 4, 5, 6]);
    expect(dig(t[3])).toEqual([4, 5, 6, 7, 8, 9]);
    // Gaiola de 2 casas somando 3: só 1 e 2.
    const k = candidatos(['killer'], vazia, { gaiolas: [{ casas: [0, 1], soma: 3 }] });
    expect(dig(k[0])).toEqual([1, 2]);
    // Bolinha preta: sem 5, 7 e 9.
    const p = candidatos(['kropki'], vazia, { pontos: [{ a: 0, b: 1, tipo: 'preto' }] });
    expect(dig(p[0])).toEqual([1, 2, 3, 4, 6, 8]);
    // Com dígito colocado, o termômetro corta pelos dois lados.
    const g = vazia.slice(); g[1] = 5;
    expect(dig(candidatos(['termometro'], g, { termometros: [[0, 1, 2]] })[2])).toEqual([6, 7, 8, 9]);
  });
});

import { dicaSudoku, gerarSudoku as gerarParaDica } from './index.ts';
describe('dica do Sudoku', () => {
  it('cada dica é o número certo da solução; seguindo as dicas, a grade fecha', () => {
    for (const [regras, sem] of [[[], 'd1'], [['killer'], 'd2'], [['diagonais', 'anti-rei'], 'd3']] as const) {
      const q = gerarParaDica({ regras: [...regras], dificuldade: 'dificil', semente: sem, prazo: 5000 });
      const grade = q.dadas.slice();
      let diretas = 0;
      for (let k = 0; k < 81 && grade.some((v) => !v); k++) {
        const d = dicaSudoku([...regras], grade, q, q.solucao)!;
        expect(grade[d.casa]).toBe(0);
        expect(d.digito).toBe(q.solucao[d.casa]);
        expect(d.explicacao.length).toBeGreaterThan(20);
        // O número da dica está entre as notas certas, e nenhuma nota eliminada é da solução.
        expect(d.candidatos[d.casa] & (1 << d.digito)).toBeTruthy();
        for (const [c, dig] of d.eliminadas) expect(q.solucao[c]).not.toBe(dig);
        if (d.tecnica === 'Dica direta') diretas++;
        grade[d.casa] = d.digito;
      }
      expect(grade).toEqual(q.solucao);
      expect(diretas).toBeLessThan(10);
    }
  });
});
