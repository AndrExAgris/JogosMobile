import { describe, expect, it } from 'vitest';
import { LIVRE, analisar, contarSolucoesAkari, gerarAkari } from './akari/index.ts';
import { analisarTendas, contarSolucoesTendas, gerarTendas } from './tendas/index.ts';
import { apagadas, gerarLuzes, resolverLuzes, tocarLuz } from './luzes/index.ts';
import { contarSolucoesPontes, gerarPontes, resolvido as pontesResolvido } from './pontes/index.ts';
import { analisarRainhas, bloqueadasPor, contarSolucoesRainhas, gerarRainhas, marcarRainhas, tocarRainhas } from './rainhas/index.ts';
import { gerarLigue, resolvidoLigue } from './ligue/index.ts';

describe('akari', () => {
  it('parede numerada: vermelha com lâmpadas demais ou lugares de menos, verde quando certa', () => {
    // 3 × 3 com um 3 no meio; vizinhas 1, 3, 5 e 7.
    const L = LIVRE;
    const q = { largura: 3, altura: 3, casas: [L, L, L, L, 3, L, L, L, L] };
    const tres = (l: number[], m: number[] = []) => analisar(q, new Set(l), new Set(m));
    expect(tres([]).paredesErradas.has(4)).toBe(false);
    // A lâmpada do canto acende as vizinhas 1 e 3: sobram 5 e 7 para 3 lâmpadas.
    expect(tres([0]).paredesErradas.has(4)).toBe(true);
    // Casas marcadas sem lâmpada também não contam.
    expect(tres([], [1]).paredesErradas.has(4)).toBe(false);
    expect(tres([], [1, 7]).paredesErradas.has(4)).toBe(true);
    // Exatamente 3: certa, não errada.
    expect(tres([1, 3, 5]).paredesCertas.has(4)).toBe(true);
    expect(tres([1, 3, 5]).paredesErradas.has(4)).toBe(false);
    expect(tres([1, 3]).paredesCertas.has(4)).toBe(false);
    // Lâmpadas demais.
    const um = { largura: 3, altura: 3, casas: [L, L, L, L, 1, L, L, L, L] };
    expect(analisar(um, new Set([1, 3])).paredesErradas.has(4)).toBe(true);
    // Na borda: um 2 no canto só tem duas vizinhas; marcando uma, fica impossível.
    const canto = { largura: 3, altura: 3, casas: [2, L, L, L, L, L, L, L, L] };
    expect(analisar(canto, new Set(), new Set([1])).paredesErradas.has(0)).toBe(true);
  });
  it('gera com solução única que passa na análise', () => {
    for (const s of ['a', 'b', 'c']) {
      const q = gerarAkari(7, 7, s);
      expect(analisar(q, new Set(q.solucao)).resolvido).toBe(true);
      expect(contarSolucoesAkari(q)).toBe(1);
    }
  }, 30000);
  it('conta soluções: várias, nenhuma e única', () => {
    const L = LIVRE;
    // Uma casa de lado: acende sozinha. 2 × 2 livre: qualquer diagonal serve.
    expect(contarSolucoesAkari({ largura: 1, altura: 1, casas: [L] })).toBe(1);
    expect(contarSolucoesAkari({ largura: 2, altura: 2, casas: [L, L, L, L] }, 10)).toBe(2);
    expect(contarSolucoesAkari({ largura: 2, altura: 2, casas: [4, L, L, L] })).toBe(0);
  });
  it('14×14 sai com solução única', () => {
    for (const s of ['a', 'b', 'c', 'd']) expect(contarSolucoesAkari(gerarAkari(14, 14, s))).toBe(1);
  }, 30000);
  it('10×10 também', () => {
    const q = gerarAkari(10, 10, 'grande');
    expect(analisar(q, new Set(q.solucao)).resolvido).toBe(true);
  }, 30000);
});

describe('tendas', () => {
  it('gera e a solução confere', () => {
    for (const s of ['a', 'b']) {
      const q = gerarTendas(8, 8, s);
      expect(analisarTendas(q, new Set(q.solucao)).resolvido).toBe(true);
      expect(contarSolucoesTendas(q)).toBeGreaterThanOrEqual(1);
      expect(analisarTendas(q, new Set()).resolvido).toBe(false);
    }
  });
  it('tem solução única e acusa tenda sem árvore ', () => {
    for (const s of ['c', 'd', 'e']) expect(contarSolucoesTendas(gerarTendas(8, 8, s), 2, Date.now() + 10000)).toBe(1);
    // 3×1: árvore no meio, tendas nas pontas = duas tendas para uma árvore só.
    const q = { largura: 3, altura: 1, arvores: [1], linhas: [1], colunas: [1, 0, 0] };
    expect(analisarTendas(q, new Set([0])).resolvido).toBe(true);
    const longe = { largura: 4, altura: 1, arvores: [0], linhas: [1], colunas: [0, 0, 0, 1] };
    expect([...analisarTendas(longe, new Set([3])).semArvore]).toEqual([3]);
  });
});

describe('luzes', () => {
  it('seguir a solução apaga tudo, sem gastar mais que os toques do sorteio', () => {
    for (const n of [3, 4, 5, 7]) {
      const q = gerarLuzes(n, `l${n}`);
      const r = resolverLuzes(q.acesas, n)!;
      expect(r.length).toBeLessThanOrEqual(q.toques);
      expect(r.reduce((a, i) => tocarLuz(a, n, i), q.acesas).some(Boolean)).toBe(false);
    }
  });
});

describe('pontes', () => {
  it('conta as soluções e gera grades com uma só', () => {
    // Quadrado com 3 em cada canto: dá para dobrar os lados deitados ou os em pé.
    const quadrado = { largura: 3, altura: 3, ilhas: [[0, 0], [2, 0], [0, 2], [2, 2]].map(([x, y]) => ({ x, y, n: 3 })) };
    expect(contarSolucoesPontes(quadrado)).toBe(2);
    for (const s of ['u1', 'u2', 'u3']) expect(contarSolucoesPontes(gerarPontes(9, 11, 18, s))).toBe(1);
  });
  it('gera e a solução confere', () => {
    for (const s of ['a', 'b', 'c']) {
      const q = gerarPontes(8, 10, 14, s);
      expect(pontesResolvido(q, q.solucao)).toBe(true);
      expect(pontesResolvido(q, {})).toBe(false);
    }
  });
});

describe('controles das Rainhas', () => {
  // 5 × 5 com cada linha sendo uma região.
  const q = { n: 5, regioes: Array.from({ length: 25 }, (_, i) => Math.floor(i / 5)) };
  const zero = { coroas: [], marcas: [] };
  const ord = (l?: number[]) => [...(l ?? [])].sort((a, b) => a - b);

  it('tocar: coroa, X e vazia de novo; sem a ajuda nada mais muda', () => {
    const a = tocarRainhas(q, zero, 12, false);
    expect(a).toMatchObject({ coroas: [12], marcas: [] });
    const b = tocarRainhas(q, a, 12, false);
    expect(b).toMatchObject({ coroas: [], marcas: [12] });
    expect(tocarRainhas(q, b, 12, false)).toMatchObject({ coroas: [], marcas: [] });
  });
  it('segurar e arrastar marcam e limpam, sem tocar nas coroas', () => {
    const e = { coroas: [0], marcas: [1] };
    expect(marcarRainhas(e, 0, 'marcar')).toBe(e);
    expect(marcarRainhas(e, 1, 'marcar')).toBe(e);
    expect(marcarRainhas(e, 2, 'marcar').marcas).toEqual([1, 2]);
    expect(marcarRainhas(e, 1, 'limpar').marcas).toEqual([]);
  });
  it('a ajuda marca linha, coluna, região e vizinhas', () => {
    const casas = bloqueadasPor(q, 12);
    expect(ord(casas)).toEqual([2, 6, 7, 8, 10, 11, 13, 14, 16, 17, 18, 22]);
    expect(ord(tocarRainhas(q, zero, 12, true).marcas)).toEqual(ord(casas));
    const colunas = { n: 5, regioes: Array.from({ length: 25 }, (_, i) => (i === 24 ? 2 : i % 5)) };
    expect(bloqueadasPor(colunas, 12)).toContain(24); // mesma região, longe
  });
  it('tirar a coroa leva só as marcas dela: ficam as feitas à mão e as de outra coroa', () => {
    let e = tocarRainhas(q, { coroas: [], marcas: [2, 24] }, 12, true);
    e = tocarRainhas(q, e, 0, true);
    e = tocarRainhas(q, e, 12, true);
    expect(e.coroas).toEqual([0]);
    expect(ord(e.marcas)).toEqual(ord([...new Set([...bloqueadasPor(q, 0), 2, 24, 12])]));
  });
  it('partida guardada sem o campo da ajuda continua valendo', () => {
    expect(tocarRainhas(q, { coroas: [12], marcas: [3] }, 12, true)).toMatchObject({ coroas: [], marcas: [3, 12] });
  });
});

describe('rainhas', () => {
  it('gera com solução única', () => {
    for (const n of [5, 7, 8]) {
      const q = gerarRainhas(n, `r${n}`);
      expect(new Set(q.regioes).size).toBe(n);
      expect(analisarRainhas(q, new Set(q.solucao)).resolvido).toBe(true);
      expect(contarSolucoesRainhas(q)).toBe(1);
    }
  });
});

describe('ligue', () => {
  it('gera caminhos que resolvem', () => {
    for (const n of [5, 7, 9]) {
      const q = gerarLigue(n, `l${n}`);
      const mapa: Record<number, number[]> = {};
      q.caminhos.forEach((c, k) => (mapa[k + 1] = c));
      expect(resolvidoLigue(q, mapa)).toBe(true);
      expect(resolvidoLigue(q, {})).toBe(false);
    }
  });
});

describe('Sumplete', async () => {
  const { gerarSumplete, contarSolucoes, resolvido } = await import('./sumplete/index.ts');
  it('gera grades com solução única e rápida', () => {
    for (const n of [3, 4, 5, 6, 7, 8]) {
      const t = performance.now();
      const q = gerarSumplete(n, `s${n}`);
      expect(contarSolucoes(n, q.numeros, q.alvoLinhas, q.alvoColunas)).toBe(1);
      expect(resolvido(q, q.solucao.map((v) => (v ? 0 : 1)))).toBe(true);
      expect(performance.now() - t).toBeLessThan(3000);
    }
  });
});

import { gerarNonograma, pistas, resolverLinha, resolverPorLinhas } from './nonograma/index.ts';
describe('luzes e nonograma', () => {
  it('luzes: tocar duas vezes desfaz; gerado tem luz acesa', () => {
    const q = gerarLuzes(5, 'l');
    expect(apagadas(q.acesas)).toBe(false);
    expect(tocarLuz(tocarLuz(q.acesas, 5, 7), 5, 7)).toEqual(q.acesas);
  });
  it('nonograma: linha e geração com solução por dedução', () => {
    expect(pistas([true, true, false, true])).toEqual([2, 1]);
    expect(resolverLinha([3], [-1, -1, -1, -1])).toEqual([-1, 1, 1, -1]);
    expect(resolverLinha([2, 1], [-1, -1, -1, -1])).toEqual([1, 1, 0, 1]);
    for (const [w, h] of [[5, 5], [10, 10], [15, 15]]) {
      const t = Date.now();
      const q = gerarNonograma(w, h, `n${w}`);
      const r = resolverPorLinhas(w, h, q.linhas, q.colunas)!;
      expect(r.map((v) => v === 1)).toEqual(q.solucao);
      console.log('nonograma', w, Date.now() - t, 'ms');
    }
  }, 30000);
});

import { FAIXAS, contarSolucoes as contarCharada, contarSolucoesBruto, gerarCharada, medirDificuldade, textoDica, type Dica } from './charada/index.ts';
describe('charada', () => {
  it('gera com solução única em 3, 4 e 5 casas', () => {
    for (const [n, c] of [[3, 3], [4, 4], [5, 5]]) {
      const t = Date.now();
      const q = gerarCharada(n, c, `ch${n}`);
      expect(contarCharada(n, c, q.dicas)).toBe(1);
      console.log('charada', n, Date.now() - t, 'ms', q.dicas.length, 'dicas;', textoDica(q, q.dicas[0]));
    }
  }, 60000);

  it('o contador novo dá o mesmo que a força bruta', () => {
    let s = 7;
    const r = (m: number) => ((s = (s * 1103515245 + 12345) % 2147483648) % m);
    const tipos = ['igual', 'diferente', 'posicao', 'esquerda', 'vizinho', 'antes', 'ponta'] as const;
    for (let caso = 0; caso < 300; caso++) {
      const n = 3 + r(2), c = 2 + r(3);
      const it = (): [number, number] => [r(c), r(n)];
      const dicas: Dica[] = Array.from({ length: r(9) }, () => {
        const t = tipos[r(tipos.length)];
        if (t === 'posicao') return { tipo: t, a: it(), casa: r(n) };
        if (t === 'ponta') return { tipo: t, a: it() };
        return { tipo: t, a: it(), b: it() };
      });
      for (const limite of [2, 1000]) expect(contarCharada(n, c, dicas, limite)).toBe(contarSolucoesBruto(n, c, dicas, limite));
    }
  });

  it('cada nível fica na sua faixa de raciocínio, com solução única', () => {
    for (const [n, nivel] of [[4, 'facil'], [5, 'medio'], [6, 'dificil']] as const) {
      for (let k = 0; k < 4; k++) {
        const q = gerarCharada(n, n, `faixa-${k}`, nivel);
        const m = medirDificuldade(n, n, q.dicas);
        expect(m.resolve).toBe(true);
        expect(contarCharada(n, n, q.dicas)).toBe(1);
        expect(m.pontos).toBeGreaterThanOrEqual(FAIXAS[nivel][0]);
        expect(m.pontos).toBeLessThanOrEqual(FAIXAS[nivel][1]);
      }
    }
  }, 60000);

  it('categorias, valores e dicas em ordem fixa, sem dica repetida', () => {
    const tipoPos = ['posicao', 'ponta', 'esquerda', 'antes', 'vizinho'];
    for (let k = 0; k < 6; k++) {
      const q = gerarCharada(6, 6, `ordem-${k}`, 'dificil');
      const nomes = q.categorias.map((c) => c.nome);
      expect(nomes[0]).toBe('Nome');
      expect(nomes.at(-1)).toBe('Cor da casa');
      const meio = nomes.slice(1, -1);
      expect(meio).toEqual([...meio].sort((x, y) => x.localeCompare(y, 'pt-BR')));
      for (const c of q.categorias) expect(c.valores).toEqual([...c.valores].sort((x, y) => x.localeCompare(y, 'pt-BR', { sensitivity: 'base' })));
      const textos = q.dicas.map((d) => textoDica(q, d));
      expect(new Set(textos).size).toBe(textos.length);
      // Posição primeiro; depois os pares de categorias em ordem crescente.
      const primeiraRel = q.dicas.findIndex((d) => !tipoPos.includes(d.tipo));
      expect(q.dicas.slice(primeiraRel).every((d) => !tipoPos.includes(d.tipo))).toBe(true);
      const pares = q.dicas.slice(primeiraRel).map((d) => { const b = (d as { b: [number, number] }).b; return d.a[0] * 10 + b[0]; });
      expect(pares).toEqual([...pares].sort((x, y) => x - y));
    }
  });

  it('6 × 6 gera rápido (o antigo levava minutos)', () => {
    for (let k = 0; k < 5; k++) {
      const t = Date.now();
      const q = gerarCharada(6, 6, `estresse-${k}`);
      expect(contarCharada(6, 6, q.dicas)).toBe(1);
      expect(Date.now() - t).toBeLessThan(3000);
    }
  }, 60000);
});

import { LADO, VARIANTES, acabou, colocarBloco, novoBlocos, type EstadoBlocos } from './blocos/index.ts';
describe('blocos', () => {
  it('formas com rotações sem repetir', () => {
    expect(VARIANTES[0].length).toBe(1);
    expect(VARIANTES[1].length).toBe(2);
    expect(VARIANTES[8].length).toBe(1); // quadrado 2 × 2
  });
  it('limpa linha e quadrado e dá pontos; mão nova quando acaba', () => {
    const e = novoBlocos('t');
    const grade = new Array(LADO * LADO).fill(0);
    for (let x = 1; x < LADO; x++) grade[x] = 2; // falta a casa 0 da primeira linha
    grade[LADO] = 2; grade[LADO + 1] = 2; grade[LADO + 2] = 2; grade[2 * LADO] = 2; grade[2 * LADO + 1] = 2; grade[2 * LADO + 2] = 2;
    const est: EstadoBlocos = { ...e, grade, mao: [{ forma: [[0, 0]], cor: 3 }, null, null] };
    const r = colocarBloco(est, 0, 0, 0)!;
    expect(r.grupos).toBe(2); // a linha e o quadrado de cima à esquerda
    expect(r.estado.grade.filter(Boolean).length).toBe(0);
    expect(r.ganho).toBe(1 + 36 + 18);
    expect(r.estado.mao.every(Boolean)).toBe(true);
  });
  it('não coloca fora nem por cima', () => {
    const e = novoBlocos('t');
    const est: EstadoBlocos = { ...e, mao: [{ forma: [[0, 0], [1, 0]], cor: 1 }, null, null] };
    expect(colocarBloco(est, 0, 8, 0)).toBeNull();
    expect(acabou({ ...est, grade: new Array(81).fill(1) })).toBe(true);
  });
});
