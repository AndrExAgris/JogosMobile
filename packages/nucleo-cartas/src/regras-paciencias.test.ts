import { describe, expect, it } from 'vitest';
import type { Carta } from './baralho/index.ts';
import { aplicarPassoFC, resolverFC } from './freecell-dica/index.ts';
import { destinoFC, maxMovel, moverFC, novoFreecell, passoFinalFC, podeTerminarFC, venceuFC, type EstadoFreecell } from './freecell/index.ts';
import { destinoSpider, dicaSpider, distribuir, moverSpider, novoSpider, podeDistribuir, venceuSpider, type EstadoSpider } from './spider/index.ts';
import { comprar, destinoAutomatico, dicaPaciencia, mover, novaPaciencia, passoFinal, podeTerminarSozinho, venceu, type EstadoPaciencia } from './paciencia/index.ts';
import { apostar, dobrar, novoVinte, parar, pedir, pontos, type EstadoVinte } from './vinte-e-um/index.ts';

/** Carta aberta: naipe 0 ♠, 1 ♥, 2 ♦, 3 ♣. */
const c = (v: number, n = 0, aberta = true): Carta => ({ n, v, aberta });
const fundacaoCompleta = (n: number) => Array.from({ length: 13 }, (_, i) => c(i + 1, n));

describe('FreeCell', () => {
  const vazio = (): EstadoFreecell => ({ colunas: Array.from({ length: 8 }, () => []), celulas: [null, null, null, null], fundacoes: [[], [], [], []] });

  it('distribui as 52 cartas abertas em 8 colunas', () => {
    const e = novoFreecell('fc');
    expect(e.colunas.flat()).toHaveLength(52);
    expect(e.colunas.map((x) => x.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(e.colunas.flat().every((x) => x.aberta)).toBe(true);
  });

  it('coluna aceita só a carta um abaixo e de outra cor', () => {
    const e = vazio();
    e.colunas[0] = [c(8, 0)]; // 8♠
    e.colunas[1] = [c(7, 1)]; // 7♥
    e.colunas[2] = [c(7, 3)]; // 7♣
    expect(moverFC(e, { tipo: 'coluna', i: 1, k: 0 }, { tipo: 'coluna', i: 0 })?.colunas[0]).toHaveLength(2);
    expect(moverFC(e, { tipo: 'coluna', i: 2, k: 0 }, { tipo: 'coluna', i: 0 })).toBeNull();
  });

  it('fundação começa no Ás e sobe no mesmo naipe', () => {
    const e = vazio();
    e.colunas[0] = [c(2, 1)];
    e.colunas[1] = [c(1, 1)];
    expect(moverFC(e, { tipo: 'coluna', i: 0, k: 0 }, { tipo: 'fundacao', i: 0 })).toBeNull();
    const n = moverFC(e, { tipo: 'coluna', i: 1, k: 0 }, { tipo: 'fundacao', i: 0 })!;
    expect(moverFC(n, { tipo: 'coluna', i: 0, k: 0 }, { tipo: 'fundacao', i: 0 })?.fundacoes[0]).toHaveLength(2);
  });

  it('célula guarda uma carta só', () => {
    const e = vazio();
    e.colunas[0] = [c(5), c(4, 1)];
    e.celulas[0] = c(9, 2);
    expect(moverFC(e, { tipo: 'coluna', i: 0, k: 1 }, { tipo: 'celula', i: 0 })).toBeNull();
    expect(moverFC(e, { tipo: 'coluna', i: 0, k: 1 }, { tipo: 'celula', i: 1 })?.celulas[1]).toEqual(c(4, 1));
    // Duas cartas não vão para uma célula.
    expect(moverFC(e, { tipo: 'coluna', i: 0, k: 0 }, { tipo: 'celula', i: 1 })).toBeNull();
  });

  it('sequência maior que o espaço livre não anda', () => {
    const e = vazio();
    e.celulas = [c(1, 0), c(1, 1), c(1, 2), c(1, 3)]; // nenhuma célula livre
    e.colunas = [[c(9, 0)], [c(8, 1), c(7, 0)], [c(2)], [c(2)], [c(2)], [c(2)], [c(2)], [c(2)]];
    expect(maxMovel(e, false)).toBe(1);
    expect(moverFC(e, { tipo: 'coluna', i: 1, k: 0 }, { tipo: 'coluna', i: 0 })).toBeNull();
    e.celulas[3] = null;
    expect(moverFC(e, { tipo: 'coluna', i: 1, k: 0 }, { tipo: 'coluna', i: 0 })?.colunas[0]).toHaveLength(3);
  });

  it('toque manda para a fundação antes da coluna e da célula', () => {
    const e = vazio();
    e.colunas[0] = [c(1, 2)];
    e.colunas[1] = [c(2, 0)];
    expect(destinoFC(e, { tipo: 'coluna', i: 0, k: 0 })?.fundacoes.some((f) => f.length === 1)).toBe(true);
  });

  it('termina sozinho quando nenhuma carta segura outra menor', () => {
    let e = vazio();
    for (let n = 0; n < 4; n++) e.colunas[n] = fundacaoCompleta(n).reverse();
    expect(podeTerminarFC(e)).toBe(true);
    for (let n: EstadoFreecell | null = e; n; n = passoFinalFC(n)) e = n;
    expect(venceuFC(e)).toBe(true);
    const presa = vazio();
    presa.colunas[0] = [c(1), c(5)];
    expect(podeTerminarFC(presa)).toBe(false);
  });

  it('vence com as quatro fundações completas', () => {
    const e = vazio();
    expect(venceuFC(e)).toBe(false);
    e.fundacoes = [0, 1, 2, 3].map(fundacaoCompleta);
    expect(venceuFC(e)).toBe(true);
  });
});

describe('Spider', () => {
  it('distribui uma carta por coluna, mas não com coluna vazia', () => {
    const e = novoSpider('sp', 1);
    expect(podeDistribuir(e)).toBe(true);
    const n = distribuir(e)!;
    expect(n.estoque).toHaveLength(40);
    expect(n.colunas.every((col, i) => col.length === e.colunas[i].length + 1 && col[col.length - 1].aberta)).toBe(true);
    const comVazia: EstadoSpider = { ...e, colunas: e.colunas.map((col, i) => (i === 3 ? [] : col)) };
    expect(podeDistribuir(comVazia)).toBe(false);
    expect(distribuir(comVazia)).toBeNull();
  });

  it('sequência do Rei ao Ás do mesmo naipe sai e abre a carta de baixo', () => {
    const seq = Array.from({ length: 12 }, (_, i) => c(13 - i, 0)); // Rei ao 2
    const e: EstadoSpider = {
      colunas: [[c(5, 1, false), ...seq], [c(1, 0)], ...Array.from({ length: 8 }, () => [c(9)])],
      estoque: [],
      completas: 7,
    };
    const n = moverSpider(e, 1, 0, 0)!;
    expect(n.completas).toBe(8);
    expect(n.colunas[0]).toEqual([c(5, 1, true)]);
    expect(venceuSpider(n)).toBe(true);
  });

  it('a dica é sempre uma jogada válida e termina', () => {
    let e = novoSpider('dica', 2), jogadas = 0;
    for (; jogadas < 500; jogadas++) {
      const d = dicaSpider(e);
      const n = d === 'monte' ? distribuir(e) : d && moverSpider(e, d.de, d.k, d.para);
      if (d && d !== 'monte') expect(n).not.toBeNull();
      if (!n) break;
      e = n;
    }
    expect(jogadas).toBeLessThan(500);
  });

  it('prefere a coluna com o mesmo naipe', () => {
    const e: EstadoSpider = {
      colunas: [[c(4, 0)], [c(5, 1)], [c(5, 0)], ...Array.from({ length: 7 }, () => [c(9)])],
      estoque: [],
      completas: 0,
    };
    expect(destinoSpider(e, 0, 0)!.colunas[2]).toHaveLength(2);
  });
});

describe('Paciência', () => {
  const base = (): EstadoPaciencia => ({ estoque: [], descarte: [], fundacoes: [[], [], [], []], colunas: Array.from({ length: 7 }, () => []), virar: 1, passadas: 0 });

  it('só o Rei vai para a coluna vazia', () => {
    const e = base();
    e.descarte = [c(12, 1)];
    expect(mover(e, { tipo: 'descarte' }, { tipo: 'coluna', i: 0 })).toBeNull();
    e.descarte = [c(13, 1)];
    expect(mover(e, { tipo: 'descarte' }, { tipo: 'coluna', i: 0 })?.colunas[0]).toEqual([c(13, 1)]);
  });

  it('mover a sequência abre a carta virada que fica', () => {
    const e = base();
    e.colunas[0] = [c(3, 2, false), c(9, 0), c(8, 1)];
    e.colunas[1] = [c(10, 2)];
    const n = mover(e, { tipo: 'coluna', i: 0, k: 1 }, { tipo: 'coluna', i: 1 })!;
    expect(n.colunas[1].map((x) => x.v)).toEqual([10, 9, 8]);
    expect(n.colunas[0]).toEqual([c(3, 2, true)]);
    // Carta virada não se move.
    expect(mover(e, { tipo: 'coluna', i: 0, k: 0 }, { tipo: 'coluna', i: 1 })).toBeNull();
  });

  it('termina sozinho quando tudo está aberto', () => {
    const e = base();
    // Cada coluna com um naipe, do Rei (fundo) ao Ás (topo): a fundação pega tudo.
    for (let n = 0; n < 4; n++) e.colunas[n] = Array.from({ length: 13 }, (_, i) => c(13 - i, n));
    expect(podeTerminarSozinho(e)).toBe(true);
    const ate = (x: EstadoPaciencia) => { for (let n: EstadoPaciencia | null = x; n; n = passoFinal(n)) x = n; return x; };
    expect(venceu(ate(e))).toBe(true);
    // Virando 1, o que falta pode estar no monte ou no descarte; virando 3, não.
    const comMonte = { ...e, colunas: e.colunas.map((col, i) => (i === 0 ? [] : col)), estoque: e.colunas[0].slice(0, 7).map((x) => ({ ...x, aberta: false })), descarte: e.colunas[0].slice(7) };
    expect(podeTerminarSozinho(comMonte)).toBe(true);
    expect(venceu(ate(comMonte))).toBe(true);
    expect(podeTerminarSozinho({ ...comMonte, virar: 3 })).toBe(false);
  });

  it('o toque não troca um Rei de uma coluna para outra vazia', () => {
    const e = base();
    e.colunas[0] = [c(13, 1)];
    expect(destinoAutomatico(e, { tipo: 'coluna', i: 0, k: 0 })).toBeNull();
  });

  it('seguir as dicas nunca trava numa jogada inválida nem repete para sempre as mesmas colunas', () => {
    for (const s of ['a', 'b', 'c', 'd']) {
      let e = novaPaciencia(s, 1), viradas = 0;
      for (let k = 0; k < 400 && viradas < 60; k++) {
        const d = dicaPaciencia(e);
        if (!d) break;
        if (d === 'monte') { e = comprar(e); viradas++; continue; }
        viradas = 0;
        const n = mover(e, d.de, d.para);
        expect(n).not.toBeNull();
        e = n!;
        expect(k).toBeLessThan(399);
      }
    }
  });
});

describe('Vinte e Um', () => {
  /** Estado no meio da mão, com o sapato tirando de trás para a frente. */
  const mao = (jogador: Carta[], banca: Carta[], sapato: Carta[], aposta = 10): EstadoVinte =>
    ({ sapato, jogador, banca, fichas: 90, aposta, fase: 'jogando', resultado: '', rodada: 1 });

  it('estourar ao pedir perde a aposta', () => {
    const n = pedir(mao([c(10), c(6)], [c(9), c(7, 0, false)], [c(10)]));
    expect(pontos(n.jogador)).toBe(26);
    expect(n.fase).toBe('fim');
    expect(n.resultado).toBe('derrota');
    expect(n.fichas).toBe(90);
  });

  it('dobrar compra uma carta só e paga em dobro', () => {
    // O sapato tira do fim: o jogador recebe o 10 e a banca fica em 17 (9 + 8).
    const n = dobrar(mao([c(5), c(6)], [c(9), c(8, 0, false)], [c(2), c(10)]));
    expect(n.jogador).toHaveLength(3);
    expect(n.aposta).toBe(20);
    expect(n.resultado).toBe('vitoria');
    expect(n.fichas).toBe(90 - 10 + 40);
    // Só com as duas primeiras cartas.
    const tres = mao([c(2), c(3), c(4)], [c(9), c(8)], [c(10)]);
    expect(dobrar(tres)).toBe(tres);
  });

  it('banca compra até 17 e empate devolve a aposta', () => {
    const n = parar(mao([c(10), c(8)], [c(10), c(5, 0, false)], [c(3)]));
    expect(pontos(n.banca)).toBe(18);
    expect(n.resultado).toBe('empate');
    expect(n.fichas).toBe(100);
  });

  it('vinte e um de saída paga 3 para 2', () => {
    let e = novoVinte('bj');
    for (let i = 0; i < 200 && e.resultado !== 'blackjack'; i++) {
      e = apostar({ ...e, fase: 'apostando', fichas: 100 }, 10, `bj${i}`);
      if (e.resultado !== 'blackjack') e = { ...e, fase: 'fim' };
    }
    expect(e.resultado).toBe('blackjack');
    expect(e.fichas).toBe(90 + 25);
  });
});

describe('freecell: resolvedor da dica', () => {
  it('o caminho só usa jogadas válidas e termina a partida', () => {
    for (const semente of ['m0', 'm1', 'm2', 'm3']) {
      let e = novoFreecell(semente);
      const passos = resolverFC(e)!;
      expect(passos).not.toBeNull();
      for (const p of passos) { const r = aplicarPassoFC(e, p); expect(r).not.toBeNull(); e = r!.estado; }
      expect(venceuFC(e)).toBe(true);
    }
  });
});
