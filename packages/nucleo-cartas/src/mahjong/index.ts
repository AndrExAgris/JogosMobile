/*
 * Mahjong (regra de Hong Kong simplificada), 4 lugares e 144 peças. Cada um tem 13 peças; na vez,
 * compra uma (flores e estações vão para o lado e compram outra) e descarta. Vence a mão quem
 * fechar 4 grupos (trinca igual, o pung, ou sequência do mesmo naipe, o chow) e um par.
 * Peça descartada: qualquer um pode pegá-la para fechar o Mahjong ou para um pung; só o próximo
 * pode pegá-la para um chow. Prioridade: Mahjong, depois pung, depois chow. Sem kong nesta versão.
 * Partida de 4 mãos (cada um é o leste uma vez); vence quem somar mais pontos.
 *
 * Tipos das peças (iguais aos da Paciência): 0-2 dragões, 3-6 ventos (leste, sul, oeste, norte),
 * 7-15 caracteres, 16-24 círculos, 25-33 bambus, 34-37 estações, 38-41 flores.
 */
import { criarAleatorio } from '@ja/contrato';

export const MAOS_MAHJONG = 4;
export type Grupo = { tipo: 'pung' | 'chow'; pecas: number[] };
export type Fase = 'descartar' | 'reivindicar';
export type Pedido = 'mahjong' | 'pung' | 'chow' | 'passar';

export interface FimMaoMahjong {
  vencedor: number | null;
  /** Quem descartou a peça do Mahjong (null: comprou a própria peça ou empate). */
  de: number | null;
  pontos: number;
  /** Itens da pontuação ("Mahjong 1", "Só pungs 3"...). */
  itens: string[];
  maos: number[][];
  expostos: Grupo[][];
}

export interface EstadoMahjong {
  semente: string;
  numero: number;
  /** Lugar do leste (quem começa a mão). */
  leste: number;
  maos: number[][];
  expostos: Grupo[][];
  flores: number[][];
  descartes: number[][];
  muro: number[];
  vez: number;
  fase: Fase;
  /** Última peça descartada, esperando quem queira pegar. */
  descarte: { peca: number; de: number } | null;
  /** Fase de reivindicar: quem ainda precisa responder, e o que cada um respondeu. */
  pendentes: number[];
  respostas: Record<number, { pedido: Pedido; com?: [number, number] }>;
  /** Peça que acabou de comprar (para destacar). */
  comprada: number | null;
  pontos: number[];
  ultimaMao: FimMaoMahjong | null;
  /** Vencedores da partida (empate: mais de um). */
  vencedores: number[] | null;
  /** Multiplayer: lugares jogados pelo computador. */
  robos?: number[];
}

export type AcaoMahjong =
  | { tipo: 'descartar'; peca: number; assento?: number }
  | { tipo: 'mahjong'; assento?: number }
  | { tipo: 'pung'; assento?: number }
  | { tipo: 'chow'; com: [number, number]; assento?: number }
  | { tipo: 'passar'; assento?: number };

const naipe = (t: number) => (t >= 7 && t < 34 ? Math.floor((t - 7) / 9) : -1);
const ehBonus = (t: number) => t >= 34;
const ordenar = (m: number[]) => [...m].sort((a, b) => a - b);

/** Quantas peças faltam para fechar (−1: já fechou). Grupos expostos contam como prontos. */
export function shanten(mao: number[], expostos = 0): number {
  const c = new Array(34).fill(0);
  for (const t of mao) c[t]++;
  let melhor = 8;
  const rec = (i: number, grupos: number, parciais: number, par: number) => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) {
      const g = grupos + expostos;
      const v = 8 - 2 * g - Math.min(parciais, 4 - g) - par;
      if (v < melhor) melhor = v;
      return;
    }
    const sq = naipe(i) >= 0 && (i - 7) % 9 <= 6;
    if (c[i] >= 3) { c[i] -= 3; rec(i, grupos + 1, parciais, par); c[i] += 3; }
    if (sq && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, grupos + 1, parciais, par); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) {
      c[i] -= 2;
      if (!par) rec(i, grupos, parciais, 1);
      rec(i, grupos, parciais + 1, par);
      c[i] += 2;
    }
    if (naipe(i) >= 0) {
      const pos = (i - 7) % 9;
      if (pos <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; rec(i, grupos, parciais + 1, par); c[i]++; c[i + 1]++; }
      if (pos <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; rec(i, grupos, parciais + 1, par); c[i]++; c[i + 2]++; }
    }
    c[i]--; rec(i, grupos, parciais, par); c[i]++;
  };
  rec(0, 0, 0, 0);
  return melhor;
}

export const fechou = (mao: number[], expostos: number) => mao.length % 3 === 2 && shanten(mao, expostos) === -1;

/** Uma decomposição da mão fechada em grupos e par (para a pontuação). */
function decompor(mao: number[]): { grupos: Grupo[]; par: number } | null {
  const c = new Array(34).fill(0);
  for (const t of mao) c[t]++;
  const grupos: Grupo[] = [];
  const rec = (i: number): boolean => {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) return true;
    if (c[i] >= 3) { c[i] -= 3; grupos.push({ tipo: 'pung', pecas: [i, i, i] }); if (rec(i)) return true; grupos.pop(); c[i] += 3; }
    if (naipe(i) >= 0 && (i - 7) % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; grupos.push({ tipo: 'chow', pecas: [i, i + 1, i + 2] });
      if (rec(i)) return true;
      grupos.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
    return false;
  };
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2;
    if (rec(0)) return { grupos, par: p };
    c[p] += 2;
    grupos.length = 0;
  }
  return null;
}

/** Vento do lugar (0 leste ... 3 norte), conforme quem é o leste da mão. */
export const ventoDe = (e: Pick<EstadoMahjong, 'leste'>, j: number) => (j - e.leste + 4) % 4;
export const NOMES_VENTO = ['Leste', 'Sul', 'Oeste', 'Norte'];

export function pontuar(e: EstadoMahjong, j: number, mao: number[], propria: boolean): { pontos: number; itens: string[] } {
  const d = decompor(mao)!;
  const grupos = [...e.expostos[j], ...d.grupos];
  const itens: [string, number][] = [['Mahjong', 1]];
  if (!e.expostos[j].length) itens.push(['Mão fechada', 1]);
  if (propria) itens.push(['Comprou a peça', 1]);
  if (grupos.every((g) => g.tipo === 'pung')) itens.push(['Só pungs', 3]);
  if (grupos.every((g) => g.tipo === 'chow')) itens.push(['Só sequências', 1]);
  const todas = [...grupos.flatMap((g) => g.pecas), d.par];
  const naipes = new Set(todas.map(naipe).filter((n) => n >= 0));
  const honras = todas.some((t) => t < 7);
  if (naipes.size === 1 && !honras) itens.push(['Um naipe só', 6]);
  else if (naipes.size === 1 && honras) itens.push(['Um naipe e honras', 3]);
  else if (!naipes.size) itens.push(['Só honras', 8]);
  for (const g of grupos) {
    if (g.tipo !== 'pung') continue;
    if (g.pecas[0] < 3) itens.push(['Pung de dragão', 1]);
    if (g.pecas[0] === 3 + ventoDe(e, j)) itens.push(['Pung do seu vento', 1]);
    if (g.pecas[0] === 3) itens.push(['Pung do vento da rodada', 1]);
  }
  const minhas = e.flores[j].filter((t) => t === 34 + ventoDe(e, j) || t === 38 + ventoDe(e, j)).length;
  if (minhas) itens.push([`Flor ou estação sua`, minhas]);
  if (!e.flores[j].length) itens.push(['Sem flores', 1]);
  return { pontos: itens.reduce((s, [, p]) => s + p, 0), itens: itens.map(([n, p]) => `${n} ${p}`) };
}

function todasAsPecas(): number[] {
  const r: number[] = [];
  for (let t = 0; t < 34; t++) r.push(t, t, t, t);
  for (let t = 34; t < 42; t++) r.push(t);
  return r;
}

/** Compra para o jogador (flores e estações vão para o lado). Devolve false se o muro acabou. */
function comprarPara(e: EstadoMahjong, j: number): boolean {
  while (e.muro.length) {
    const t = e.muro.pop()!;
    if (ehBonus(t)) { e.flores[j].push(t); continue; }
    e.maos[j] = ordenar([...e.maos[j], t]);
    e.comprada = t;
    return true;
  }
  return false;
}

function darMao(base: Pick<EstadoMahjong, 'semente' | 'numero' | 'pontos' | 'ultimaMao' | 'robos'>): EstadoMahjong {
  const r = criarAleatorio(`${base.semente}-${base.numero}`);
  const leste = (base.numero - 1) % 4;
  const e: EstadoMahjong = {
    ...base, leste, maos: [[], [], [], []], expostos: [[], [], [], []], flores: [[], [], [], []], descartes: [[], [], [], []],
    muro: r.embaralhar(todasAsPecas()), vez: leste, fase: 'descartar', descarte: null, pendentes: [], respostas: {}, comprada: null, vencedores: null,
  };
  for (let k = 0; k < 13; k++) for (let j = 0; j < 4; j++) comprarPara(e, (leste + j) % 4);
  comprarPara(e, leste);
  return e;
}

export const novoMahjong = (semente: string, robos?: number[]): EstadoMahjong => darMao({ semente, numero: 1, pontos: [0, 0, 0, 0], ultimaMao: null, robos });

function fecharMao(e: EstadoMahjong, fim: FimMaoMahjong): EstadoMahjong {
  const pontos = e.pontos.slice();
  if (fim.vencedor !== null) pontos[fim.vencedor] += fim.pontos;
  if (e.numero >= MAOS_MAHJONG) {
    const max = Math.max(...pontos);
    return { ...e, pontos, ultimaMao: fim, vencedores: pontos.map((p, j) => (p === max ? j : -1)).filter((j) => j >= 0), pendentes: [], descarte: null };
  }
  return darMao({ semente: e.semente, numero: e.numero + 1, pontos, ultimaMao: fim, robos: e.robos });
}

/** O que o jogador pode pedir com a peça descartada. */
export function pedidosPossiveis(e: EstadoMahjong, j: number): { mahjong: boolean; pung: boolean; chows: [number, number][] } {
  const nada = { mahjong: false, pung: false, chows: [] as [number, number][] };
  if (!e.descarte || j === e.descarte.de) return nada;
  const t = e.descarte.peca, m = e.maos[j];
  const mahjong = fechou([...m, t], e.expostos[j].length);
  const pung = m.filter((x) => x === t).length >= 2;
  const chows: [number, number][] = [];
  if (j === (e.descarte.de + 1) % 4 && naipe(t) >= 0) {
    const pos = (t - 7) % 9;
    for (const [a, b] of [[-2, -1], [-1, 1], [1, 2]]) {
      const pa = pos + a, pb = pos + b;
      if (pa < 0 || pb > 8) continue;
      if (m.includes(t + a) && m.includes(t + b)) chows.push([t + a, t + b]);
    }
  }
  return { mahjong, pung, chows };
}

/** Lugares que precisam decidir agora. */
export function vezMahjong(e: EstadoMahjong): number[] {
  if (e.vencedores) return [];
  return e.fase === 'descartar' ? [e.vez] : e.pendentes;
}

function resolverPedidos(e: EstadoMahjong): EstadoMahjong {
  const d = e.descarte!;
  const ordem = [1, 2, 3].map((k) => (d.de + k) % 4);
  const r = e.respostas;
  const ganhador = ordem.find((j) => r[j]?.pedido === 'mahjong');
  const maos = e.maos.map((m) => m.slice()), expostos = e.expostos.map((g) => g.slice()), descartes = e.descartes.map((x) => x.slice());
  if (ganhador !== undefined) {
    const mao = ordenar([...maos[ganhador], d.peca]);
    const p = pontuar(e, ganhador, mao, false);
    maos[ganhador] = mao;
    descartes[d.de].pop();
    return fecharMao({ ...e, maos, descartes }, { vencedor: ganhador, de: d.de, pontos: p.pontos, itens: p.itens, maos, expostos });
  }
  const quemPung = ordem.find((j) => r[j]?.pedido === 'pung');
  const quemChow = ordem.find((j) => r[j]?.pedido === 'chow');
  const base = { ...e, respostas: {}, pendentes: [], descarte: null, comprada: null };
  if (quemPung !== undefined || quemChow !== undefined) {
    const j = (quemPung ?? quemChow)!;
    const usa = quemPung !== undefined ? [d.peca, d.peca] : r[j].com!;
    const mao = maos[j].slice();
    for (const u of usa) mao.splice(mao.indexOf(u), 1);
    maos[j] = mao;
    expostos[j] = [...expostos[j], { tipo: quemPung !== undefined ? 'pung' : 'chow', pecas: ordenar([...usa, d.peca]) }];
    descartes[d.de].pop();
    return { ...base, maos, expostos, descartes, vez: j, fase: 'descartar' };
  }
  // Ninguém quis: o próximo compra.
  const prox = (d.de + 1) % 4;
  const n: EstadoMahjong = { ...base, maos, expostos, descartes, flores: e.flores.map((f) => f.slice()), muro: e.muro.slice(), vez: prox, fase: 'descartar' };
  if (!comprarPara(n, prox)) return fecharMao(n, { vencedor: null, de: null, pontos: 0, itens: ['O muro acabou: ninguém fechou'], maos, expostos });
  return n;
}

export function aplicarMahjong(e: EstadoMahjong, jogador: number, a: AcaoMahjong): EstadoMahjong | string {
  if (e.vencedores) return 'A partida acabou.';
  // Ação do computador (host): vem com o lugar.
  const j = jogador < 0 ? a.assento ?? -1 : jogador;
  if (j < 0 || j > 3) return 'Lugar inválido.';
  if (e.fase === 'descartar') {
    if (j !== e.vez) return 'Não é a sua vez.';
    if (a.tipo === 'mahjong') {
      if (!fechou(e.maos[j], e.expostos[j].length)) return 'Sua mão ainda não fechou.';
      const p = pontuar(e, j, e.maos[j], true);
      return fecharMao(e, { vencedor: j, de: null, pontos: p.pontos, itens: p.itens, maos: e.maos, expostos: e.expostos });
    }
    if (a.tipo !== 'descartar') return 'Descarte uma peça.';
    const i = e.maos[j].indexOf(a.peca);
    if (i < 0) return 'Você não tem essa peça.';
    const maos = e.maos.map((m) => m.slice());
    maos[j].splice(i, 1);
    const descartes = e.descartes.map((x, k) => (k === j ? [...x, a.peca] : x));
    const n: EstadoMahjong = { ...e, maos, descartes, descarte: { peca: a.peca, de: j }, comprada: null, respostas: {}, fase: 'reivindicar', pendentes: [] };
    n.pendentes = [1, 2, 3].map((k) => (j + k) % 4).filter((x) => {
      const p = pedidosPossiveis(n, x);
      return p.mahjong || p.pung || p.chows.length > 0;
    });
    return n.pendentes.length ? n : resolverPedidos(n);
  }
  if (!e.pendentes.includes(j)) return 'Espere a sua vez.';
  const p = pedidosPossiveis(e, j);
  if (a.tipo === 'mahjong' && !p.mahjong) return 'Essa peça não fecha a sua mão.';
  if (a.tipo === 'pung' && !p.pung) return 'Você não tem duas dessas peças.';
  if (a.tipo === 'chow' && !p.chows.some(([x, y]) => x === a.com?.[0] && y === a.com?.[1])) return 'Essa sequência não vale.';
  if (a.tipo === 'descartar') return 'Responda ao descarte primeiro.';
  const respostas = { ...e.respostas, [j]: a.tipo === 'chow' ? { pedido: 'chow' as const, com: a.com } : { pedido: a.tipo } };
  const pendentes = e.pendentes.filter((x) => x !== j);
  const n = { ...e, respostas, pendentes };
  return pendentes.length ? n : resolverPedidos(n);
}

/** Visão de um lugar: só a própria mão; das outras, quantas peças. O muro, só quantas restam. */
export interface VisaoMahjong extends Omit<EstadoMahjong, 'maos' | 'muro' | 'semente' | 'respostas' | 'pendentes'> {
  maos: (number[] | number)[];
  muro: number;
  /** Se este lugar precisa responder ao descarte (e o que pode pedir). */
  meuPedido: ReturnType<typeof pedidosPossiveis> | null;
  esperando: boolean;
}
export function visaoMahjong(e: EstadoMahjong, j: number): VisaoMahjong {
  const { semente: _s, respostas: _r, pendentes, maos, muro, ...resto } = e;
  void _s; void _r;
  return {
    ...resto, muro: muro.length,
    maos: maos.map((m, k) => (k === j || e.vencedores ? m : m.length)),
    comprada: e.vez === j ? e.comprada : null,
    meuPedido: pendentes.includes(j) ? pedidosPossiveis(e, j) : null,
    esperando: pendentes.length > 0,
  };
}

export type NivelMahjong = 'facil' | 'medio' | 'dificil';

/** Peças que ainda podem aparecer (as que não estão à vista para esse lugar). */
function visiveis(e: EstadoMahjong, j: number): number[] {
  const c = new Array(34).fill(0);
  for (const t of e.maos[j]) c[t]++;
  for (const d of e.descartes) for (const t of d) c[t]++;
  for (const g of e.expostos) for (const x of g) for (const t of x.pecas) c[t]++;
  return c;
}

/** Melhor descarte: o que deixa a mão mais perto de fechar; empate pelas peças úteis que restam. */
function melhorDescarte(e: EstadoMahjong, j: number, nivel: NivelMahjong, rnd: () => number): number {
  const mao = e.maos[j], exp = e.expostos[j].length;
  const tipos = [...new Set(mao)];
  if (nivel === 'facil' && rnd() < 0.35) return mao[Math.floor(rnd() * mao.length)];
  const vis = nivel === 'dificil' ? visiveis(e, j) : null;
  const restos = new Map<number, { resto: number[]; s: number }>();
  for (const t of tipos) {
    const resto = mao.slice();
    resto.splice(resto.indexOf(t), 1);
    restos.set(t, { resto, s: shanten(resto, exp) });
  }
  const minimo = Math.min(...[...restos.values()].map((r) => r.s));
  let melhor = tipos[0], mv = Infinity;
  for (const t of tipos) {
    const { resto, s } = restos.get(t)!;
    // Só os descartes que deixam a mão mais perto de fechar disputam (as peças úteis valem menos que 100).
    if (s > minimo) continue;
    let v = s * 100;
    if (vis) {
      // Peças que melhoram a mão e ainda podem sair.
      let uteis = 0;
      for (let u = 0; u < 34; u++) if (vis[u] < 4 && shanten([...resto, u], exp) < s) uteis += 4 - vis[u];
      v -= uteis;
    } else {
      // Sem contar: larga primeiro honras soltas e pontas.
      const iso = !resto.some((u) => u === t || (naipe(u) === naipe(t) && naipe(t) >= 0 && Math.abs(u - t) <= 2));
      v -= iso ? 5 : 0;
      if (t < 7) v -= 2;
    }
    v += rnd() * 0.5;
    if (v < mv) { mv = v; melhor = t; }
  }
  return melhor;
}

export function jogadaMahjong(e: EstadoMahjong, j: number, nivel: NivelMahjong, rnd: () => number = Math.random): AcaoMahjong {
  if (e.fase === 'descartar') {
    if (fechou(e.maos[j], e.expostos[j].length)) return { tipo: 'mahjong', assento: j };
    return { tipo: 'descartar', peca: melhorDescarte(e, j, nivel, rnd), assento: j };
  }
  const p = pedidosPossiveis(e, j);
  if (p.mahjong) return { tipo: 'mahjong', assento: j };
  const t = e.descarte!.peca, exp = e.expostos[j].length, agora = shanten(e.maos[j], exp);
  /** Shanten depois de pegar com essas peças e descartar o melhor. */
  const depois = (usa: number[]) => {
    const mao = e.maos[j].slice();
    for (const u of usa) mao.splice(mao.indexOf(u), 1);
    let m = 9;
    for (const d of new Set(mao)) { const r = mao.slice(); r.splice(r.indexOf(d), 1); m = Math.min(m, shanten(r, exp + 1)); }
    return m;
  };
  if (p.pung) {
    if (nivel === 'facil' ? t < 3 : depois([t, t]) < agora) return { tipo: 'pung', assento: j };
  }
  if (nivel !== 'facil') for (const c of p.chows) if (depois(c) < agora) return { tipo: 'chow', com: c, assento: j };
  return { tipo: 'passar', assento: j };
}
