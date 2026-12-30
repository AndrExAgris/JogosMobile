import { describe, expect, it } from 'vitest';
import { FAIXAS_SUDOKU, candidatos, conflitos, contarSolucoes, efeitoDoNumero, gerarSudoku, medirSudoku, nivelDaMedida, type Regra } from './index.ts';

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
  it('cada nível cai na faixa de dificuldade dele, e os níveis sobem', () => {
    const media: Record<string, number> = {};
    for (const d of ['facil', 'medio', 'dificil'] as const) {
      let soma = 0;
      for (let k = 0; k < 4; k++) {
        const q = gerarSudoku({ regras: [], dificuldade: d, semente: `faixa-${d}-${k}`, prazo: 6000 });
        valida([], q);
        const m = medirSudoku([], q.dadas, q, q.solucao);
        const f = FAIXAS_SUDOKU[d];
        expect(m.travou).toBe(false);
        expect(m.pontos).toBeGreaterThanOrEqual(f.min);
        expect(m.pontos).toBeLessThanOrEqual(f.max);
        expect(m.suposicoes).toBeGreaterThanOrEqual(f.supMin);
        expect(m.suposicoes).toBeLessThanOrEqual(f.supMax);
        expect(q.dificuldade).toBe(d);
        soma += m.pontos;
      }
      media[d] = soma / 4;
    }
    expect(media.medio).toBeGreaterThan(media.facil + 5);
    expect(media.dificil).toBeGreaterThan(media.medio + 5);
  }, 120000);
  it('medida: grade quase cheia é fácil e nível pela medida', () => {
    const q = gerarSudoku({ regras: [], dificuldade: 'facil', semente: 'medida', prazo: 3000 });
    const quase = q.solucao.map((v, i) => (i % 10 === 0 ? 0 : v));
    expect(medirSudoku([], quase, [], q.solucao)).toEqual({ tecnicas: 0, suposicoes: 0, pontos: 0, travou: false });
    expect(nivelDaMedida({ tecnicas: 2, suposicoes: 0, pontos: 2, travou: false })).toBe('facil');
    expect(nivelDaMedida({ tecnicas: 2, suposicoes: 2, pontos: 10, travou: false })).toBe('medio');
    expect(nivelDaMedida({ tecnicas: 2, suposicoes: 4, pontos: 18, travou: false })).toBe('dificil');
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
    for (const regras of [['kropki'], ['xv'], ['par-impar'], ['termometro'], ['palindromo'], ['killer', 'kropki', 'xv', 'par-impar', 'termometro', 'palindromo', 'diagonais', 'anti-rei']] as Regra[][]) {
      const t = Date.now();
      const q = gerarSudoku({ regras, dificuldade: 'dificil', semente: regras.join('+'), prazo: 4000 });
      valida(regras, q);
      if (regras.includes('termometro')) for (const th of q.termometros!) for (let k = 1; k < th.length; k++) expect(q.solucao[th[k]]).toBeGreaterThan(q.solucao[th[k - 1]]);
      if (regras.includes('palindromo')) {
        expect(q.palindromos!.length).toBeGreaterThan(0);
        for (const l of q.palindromos!) expect(l.map((c) => q.solucao[c])).toEqual(l.map((c) => q.solucao[c]).reverse());
      }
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
  it('toda dica explica a técnica, é o número certo e, seguindo as dicas, a grade fecha', () => {
    const casos: [Regra[], string][] = [
      [[], 'd1'], [[], 'd4'], [['killer'], 'd2'], [['diagonais', 'anti-rei'], 'd3'], [['kropki'], 'd5'], [['termometro', 'xv'], 'd6'], [['nao-consecutivo'], 'd7'],
    ];
    for (const [regras, sem] of casos) {
      const q = gerarParaDica({ regras: [...regras], dificuldade: 'dificil', semente: sem, prazo: 5000 });
      const grade = q.dadas.slice();
      for (let k = 0; k < 81 && grade.some((v) => !v); k++) {
        const d = dicaSudoku([...regras], grade, q, q.solucao)!;
        expect(grade[d.casa]).toBe(0);
        expect(d.digito).toBe(q.solucao[d.casa]);
        // Nunca só "o número vai aqui": cada passo tem técnica, resumo de como ela funciona e frase.
        expect(d.tecnica).not.toBe('Tentativa');
        // Com os níveis mais difíceis (22/12/2026), uma dica pode encadear várias eliminações antes do número.
        expect(d.passos.length).toBeLessThanOrEqual(12);
        for (const p of d.passos) {
          expect(p.resumo.length).toBeGreaterThan(30);
          expect(p.frase.length).toBeGreaterThan(20);
          expect(p.frase).not.toMatch(/avançad/);
          expect(p.tecnica).not.toBe('Tentativa');
        }
        // O número da dica está entre as notas certas, e nenhuma nota eliminada é da solução.
        expect(d.candidatos[d.casa] & (1 << d.digito)).toBeTruthy();
        for (const [c, dig] of d.eliminadas) expect(q.solucao[c]).not.toBe(dig);
        grade[d.casa] = d.digito;
      }
      expect(grade).toEqual(q.solucao);
    }
  }, 120000);

  it('contradição: supõe o número, mostra a cadeia e o impossível em passos separados', () => {
    // Killer e Kropki difíceis, quase sem números dados, pedem contradição logo no começo.
    let viu = false;
    for (const [regras, sem] of [[['killer'], 'c5'], [['kropki'], 'c2'], [['killer'], 'c3'], [['kropki'], 'c4']] as [Regra[], string][]) {
      const q = gerarParaDica({ regras, dificuldade: 'dificil', semente: sem, prazo: 5000 });
      const grade = q.dadas.slice();
      for (let k = 0; k < 81 && grade.some((v) => !v) && !viu; k++) {
        const d = dicaSudoku(regras, grade, q, q.solucao)!;
        const i = d.passos.findIndex((p) => p.tecnica === 'Contradição' && p.eliminadas.length === 0);
        if (i >= 0) {
          viu = true;
          const suposicao = d.passos[i], conclusao = d.passos[i + 1];
          expect(suposicao.frase).toMatch(/^Suponha o \d nesta casa/);
          expect(suposicao.marcados.length).toBeGreaterThan(1);
          expect(conclusao.tecnica).toBe('Contradição');
          expect(conclusao.eliminadas).toHaveLength(1);
          expect(conclusao.frase).toMatch(/não pode ficar onde foi suposto/);
        }
        grade[d.casa] = d.digito;
      }
      if (viu) break;
    }
    expect(viu).toBe(true);
  }, 60000);

});

describe('Sudoku: geração dentro do prazo', () => {
  it('Não consecutivo no Difícil não passa muito do prazo', () => {
    for (const semente of ['nc1', 'nc2', 'nc3']) {
      const inicio = Date.now();
      gerarParaDica({ regras: ['nao-consecutivo'], dificuldade: 'dificil', semente, prazo: 5000 });
      // Antes passava 2 s do prazo em cada conferência de unicidade que estourava (até 7 s no total).
      expect(Date.now() - inicio).toBeLessThan(5000 + 1500);
    }
  });

  it('Não consecutivo no Difícil sai no Difícil quando há tempo', () => {
    // Prazo folgado: com o computador carregado (testes de todos os pacotes ao mesmo tempo), 5 s
    // podem estourar e a geração cai para o Médio, que é o comportamento esperado no prazo.
    for (const semente of ['nc1', 'nc2', 'nc3']) {
      const q = gerarParaDica({ regras: ['nao-consecutivo'], dificuldade: 'dificil', semente, prazo: 30000 });
      expect(q.dificuldade).toBe('dificil');
    }
  });
});

describe('Sudoku: nunca escreve por cima de um número', () => {
  const grade = [5, 0, 7, 0, 5], dadas = [0, 0, 0, 9, 0];
  it('casa vazia recebe; o mesmo número sai; outro número barra', () => {
    expect(efeitoDoNumero(grade, dadas, [1], 5)).toEqual({ acao: 'escrever', casas: [1], barradas: [] });
    expect(efeitoDoNumero(grade, dadas, [0], 5)).toEqual({ acao: 'apagar', casas: [0], barradas: [] });
    expect(efeitoDoNumero(grade, dadas, [2], 5)).toEqual({ acao: 'nada', casas: [], barradas: [2] });
  });
  it('várias casas: entra só nas vazias e apaga só quando todas têm o número', () => {
    expect(efeitoDoNumero(grade, dadas, [0, 1, 2], 5)).toEqual({ acao: 'escrever', casas: [1], barradas: [2] });
    expect(efeitoDoNumero(grade, dadas, [0, 4], 5).acao).toBe('apagar');
    expect(efeitoDoNumero(grade, dadas, [0, 2], 5)).toEqual({ acao: 'nada', casas: [], barradas: [2] });
    expect(efeitoDoNumero(grade, dadas, [3], 5).acao).toBe('nada'); // casa dada
  });
});
