/*
 * Dominó (duplo-seis, 28 pedras), de 2 a 4. Com 4, duplas (assentos 0 e 2 contra 1 e 3) e sem
 * monte; com 2 ou 3, quem não tem pedra que sirva compra do monte até poder jogar (monte vazio: passa).
 * Cada um começa com 7. Na primeira mão sai quem tem a maior carroça (ela é a primeira pedra);
 * nas outras, quem ganhou a mão anterior, com a pedra que quiser.
 * Quem bate (fica sem pedras) soma os pontos que sobraram na mão dos adversários. Trancou
 * (ninguém pode jogar): ganha a mão quem (ou a dupla que) tiver menos pontos e soma os dos
 * adversários; empate no trancado não dá ponto. Vence quem chegar a 100.
 */
import { criarAleatorio } from '@ja/contrato';

export type Pedra = [number, number];
export type Lado = 'e' | 'd';
export const ALVO_DOMINO = 100;

export interface FimMao {
  /** Jogador que bateu ou que tinha menos pontos (null: trancado empatado). */
  jogador: number | null;
  motivo: 'batida' | 'trancado';
  pontos: number;
  maos: Pedra[][];
}

export interface EstadoDomino {
  semente: string;
  jogadores: number;
  duplas: boolean;
  /** Pontos de cada lado (dupla com 4 jogadores, jogador com 2 ou 3). */
  pontos: number[];
  numero: number;
  maos: Pedra[][];
  monte: Pedra[];
  /** Pedras na mesa, da ponta esquerda à direita, já viradas para encaixar. */
  mesa: Pedra[];
  vez: number;
  /** Passes seguidos (todos passaram: trancou). */
  passes: number;
  /** Primeira pedra da mão obrigatória (a maior carroça na primeira mão). */
  obrigatoria: Pedra | null;
  /** Números que cada jogador já mostrou não ter (passou ou comprou com eles nas pontas): informação de todos. */
  faltam: number[][];
  ultimaMao: FimMao | null;
  /** Lado vencedor da partida (dupla ou jogador). */
  vencedor: number | null;
  /** Última jogada, para mostrar. */
  ultima: { jogador: number; tipo: 'jogar' | 'comprar' | 'passar'; pedra?: Pedra; lado?: Lado } | null;
  /** Multiplayer com 3: quem saiu no meio (fica sem pedras e sem vez). */
  fora?: number[];
}

export type AcaoDomino = { tipo: 'jogar'; pedra: number; lado: Lado } | { tipo: 'comprar' } | { tipo: 'passar' };

export const ladoDe = (e: Pick<EstadoDomino, 'duplas'>, jogador: number) => (e.duplas ? jogador % 2 : jogador);
export const somaPedras = (m: Pedra[]) => m.reduce((s, [a, b]) => s + a + b, 0);
const iguais = (a: Pedra, b: Pedra) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);

function todas(): Pedra[] {
  const r: Pedra[] = [];
  for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) r.push([a, b]);
  return r;
}

function dar(e: Omit<EstadoDomino, 'maos' | 'monte' | 'mesa' | 'vez' | 'passes' | 'obrigatoria' | 'faltam' | 'ultima'>, inicio: number | null): EstadoDomino {
  const r = criarAleatorio(`${e.semente}-${e.numero}`);
  const pedras = r.embaralhar(todas());
  const fora = e.fora ?? [];
  const ativos = Array.from({ length: e.jogadores }, (_, j) => j).filter((j) => !fora.includes(j));
  const maos: Pedra[][] = Array.from({ length: e.jogadores }, () => []);
  ativos.forEach((j, k) => (maos[j] = pedras.slice(k * 7, k * 7 + 7)));
  const monte = e.jogadores === 4 ? [] : pedras.slice(ativos.length * 7);
  if (inicio !== null && fora.includes(inicio)) inicio = ativos.find((j) => j > inicio!) ?? ativos[0];
  let vez = inicio ?? 0, obrigatoria: Pedra | null = null;
  if (inicio === null) {
    // Maior carroça; sem nenhuma (pode acontecer com 2 ou 3), a pedra de mais pontos.
    let melhor = -1;
    maos.forEach((m, j) => m.forEach((p) => {
      const v = p[0] === p[1] ? 100 + p[0] : p[0] + p[1];
      if (v > melhor) { melhor = v; vez = j; obrigatoria = p; }
    }));
  }
  return { ...e, maos, monte, mesa: [], vez, passes: 0, obrigatoria, faltam: maos.map(() => []), ultima: null };
}

export function novoDomino(jogadores: number, semente: string): EstadoDomino {
  const duplas = jogadores === 4;
  return dar({ semente, jogadores, duplas, pontos: new Array(duplas ? 2 : jogadores).fill(0), numero: 1, ultimaMao: null, vencedor: null }, null);
}

export const pontas = (e: Pick<EstadoDomino, 'mesa'>): [number, number] | null => (e.mesa.length ? [e.mesa[0][0], e.mesa[e.mesa.length - 1][1]] : null);

/** Lados em que a pedra encaixa (mesa vazia: só 'd'). */
export function ladosValidos(e: Pick<EstadoDomino, 'obrigatoria' | 'mesa'>, p: Pedra): Lado[] {
  if (e.obrigatoria && !e.mesa.length) return iguais(p, e.obrigatoria) ? ['d'] : [];
  const pt = pontas(e);
  if (!pt) return ['d'];
  const r: Lado[] = [];
  if (p.includes(pt[0])) r.push('e');
  if (p.includes(pt[1]) && (pt[0] !== pt[1] || !r.length)) r.push('d');
  return r;
}

export function jogadasDomino(e: EstadoDomino, jogador = e.vez): AcaoDomino[] {
  if (e.vencedor !== null || jogador !== e.vez) return [];
  const r: AcaoDomino[] = [];
  e.maos[jogador].forEach((p, i) => ladosValidos(e, p).forEach((lado) => r.push({ tipo: 'jogar', pedra: i, lado })));
  if (r.length) return r;
  return [e.monte.length ? { tipo: 'comprar' } : { tipo: 'passar' }];
}

function fecharMao(e: EstadoDomino, fim: FimMao): EstadoDomino {
  const pontos = e.pontos.slice();
  if (fim.jogador !== null) pontos[ladoDe(e, fim.jogador)] += fim.pontos;
  const vencedor = pontos.findIndex((p) => p >= ALVO_DOMINO);
  if (vencedor >= 0) return { ...e, pontos, ultimaMao: fim, vencedor };
  // Próxima mão: começa quem ganhou esta (trancado empatado: o seguinte de quem começou).
  return dar({ semente: e.semente, jogadores: e.jogadores, duplas: e.duplas, pontos, numero: e.numero + 1, ultimaMao: fim, vencedor: null, fora: e.fora }, fim.jogador ?? proximoDe(e, e.vez));
}

/** Pontos que o lado do jogador leva: a soma das mãos dos adversários. */
function pontosDosOutros(e: EstadoDomino, maos: Pedra[][], jogador: number) {
  return maos.reduce((s, m, j) => (ladoDe(e, j) === ladoDe(e, jogador) ? s : s + somaPedras(m)), 0);
}

/** Próximo jogador na roda, pulando quem saiu. */
function proximoDe(e: Pick<EstadoDomino, 'jogadores' | 'fora'>, j: number) {
  for (let k = 1; k <= e.jogadores; k++) { const x = (j + k) % e.jogadores; if (!e.fora?.includes(x)) return x; }
  return j;
}

/** Multiplayer: quem sai no meio. Com duplas, a dupla dele perde; senão, ele fica de fora (se sobra um, esse vence). */
export function retirarDomino(e: EstadoDomino, jogador: number): EstadoDomino {
  if (e.vencedor !== null) return e;
  if (e.duplas) return { ...e, vencedor: 1 - (jogador % 2) };
  const fora = [...new Set([...(e.fora ?? []), jogador])];
  const ativos = Array.from({ length: e.jogadores }, (_, j) => j).filter((j) => !fora.includes(j));
  if (ativos.length === 1) return { ...e, fora, vencedor: ativos[0] };
  // As pedras de quem saiu voltam para o fundo do monte.
  const monte = [...e.monte, ...e.maos[jogador]];
  const maos = e.maos.map((m, j) => (j === jogador ? [] : m));
  // Se a carroça de saída era dele, a mão começa com qualquer pedra.
  const obrigatoria = e.obrigatoria && e.maos[jogador].some((p) => iguais(p, e.obrigatoria!)) ? null : e.obrigatoria;
  return { ...e, fora, maos, monte, obrigatoria, vez: e.vez === jogador ? proximoDe({ ...e, fora }, jogador) : e.vez, passes: 0 };
}

export function aplicarDomino(e: EstadoDomino, jogador: number, a: AcaoDomino): EstadoDomino | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (jogador !== e.vez) return 'Não é a sua vez.';
  const validas = jogadasDomino(e);
  const prox = proximoDe(e, jogador);
  const pt = pontas(e);
  if (a.tipo === 'comprar') {
    if (!validas.some((v) => v.tipo === 'comprar')) return e.monte.length ? 'Você tem pedra para jogar.' : 'O monte acabou.';
    const maos = e.maos.map((m) => m.slice());
    maos[jogador].push(e.monte[0]);
    const faltam = e.faltam.map((f, j) => (j === jogador && pt ? [...new Set([...f, ...pt])] : f));
    return { ...e, maos, monte: e.monte.slice(1), faltam, ultima: { jogador, tipo: 'comprar' } };
  }
  if (a.tipo === 'passar') {
    if (!validas.some((v) => v.tipo === 'passar')) return 'Você tem jogada.';
    const faltam = e.faltam.map((f, j) => (j === jogador && pt ? [...new Set([...f, ...pt])] : f));
    const n = { ...e, vez: prox, passes: e.passes + 1, faltam, ultima: { jogador, tipo: 'passar' as const } };
    if (n.passes < e.jogadores - (e.fora?.length ?? 0)) return n;
    // Trancou: ganha quem (ou a dupla que) tiver menos pontos.
    const somaLado = new Map<number, number>();
    e.maos.forEach((m, j) => !e.fora?.includes(j) && somaLado.set(ladoDe(e, j), (somaLado.get(ladoDe(e, j)) ?? 0) + somaPedras(m)));
    const menor = Math.min(...somaLado.values());
    const ladosMenor = [...somaLado].filter(([, v]) => v === menor).map(([l]) => l);
    if (ladosMenor.length > 1) return fecharMao(n, { jogador: null, motivo: 'trancado', pontos: 0, maos: e.maos });
    // Dentro da dupla vencedora, quem começa a próxima é quem tem menos pontos.
    const candidatos = e.maos.map((_, j) => j).filter((j) => ladoDe(e, j) === ladosMenor[0] && !e.fora?.includes(j));
    const quem = candidatos.reduce((x, y) => (somaPedras(e.maos[y]) < somaPedras(e.maos[x]) ? y : x));
    return fecharMao(n, { jogador: quem, motivo: 'trancado', pontos: pontosDosOutros(e, e.maos, quem), maos: e.maos });
  }
  if (!validas.some((v) => v.tipo === 'jogar' && v.pedra === a.pedra && v.lado === a.lado)) return 'Essa pedra não encaixa aí.';
  const p = e.maos[jogador][a.pedra];
  let mesa: Pedra[];
  if (!pt) mesa = [p];
  else if (a.lado === 'e') mesa = [p[1] === pt[0] ? p : [p[1], p[0]], ...e.mesa];
  else mesa = [...e.mesa, p[0] === pt[1] ? p : [p[1], p[0]]];
  const maos = e.maos.map((m, j) => (j === jogador ? m.filter((_, i) => i !== a.pedra) : m));
  const n: EstadoDomino = { ...e, maos, mesa, vez: prox, passes: 0, obrigatoria: null, ultima: { jogador, tipo: 'jogar', pedra: p, lado: a.lado } };
  if (!maos[jogador].length) return fecharMao(n, { jogador, motivo: 'batida', pontos: pontosDosOutros(e, maos, jogador), maos });
  return n;
}

/** O que cada jogador pode ver: só a própria mão; das outras e do monte, só quantas pedras. */
export interface VisaoDomino extends Omit<EstadoDomino, 'maos' | 'monte' | 'semente'> {
  maos: (Pedra[] | number)[];
  monte: number;
}
export function visaoDomino(e: EstadoDomino, jogador: number): VisaoDomino {
  const { semente: _s, ...resto } = e;
  void _s;
  return { ...resto, maos: e.maos.map((m, j) => (j === jogador || e.vencedor !== null ? m : m.length)), monte: e.monte.length };
}

export type NivelDomino = 'facil' | 'medio' | 'dificil';
/**
 * Computador: fácil joga qualquer pedra que sirva; médio larga as pedras de mais pontos e as carroças;
 * difícil também guarda variedade de números e tenta deixar nas pontas números que o próximo adversário não tem.
 */
export function jogadaDomino(e: EstadoDomino, jogador: number, nivel: NivelDomino, rnd: () => number = Math.random): AcaoDomino {
  const op = jogadasDomino(e, jogador);
  if (op.length === 1 || op[0].tipo !== 'jogar') return op[0];
  if (nivel === 'facil') return op[Math.floor(rnd() * op.length)];
  const mao = e.maos[jogador];
  const proximo = (jogador + 1) % e.jogadores;
  const parceiro = e.duplas ? (jogador + 2) % 4 : -1;
  let melhor = op[0], mv = -Infinity;
  for (const a of op) {
    if (a.tipo !== 'jogar') continue;
    const p = mao[a.pedra];
    let v = p[0] + p[1] + (p[0] === p[1] ? 6 : 0);
    if (nivel === 'dificil') {
      const depois = aplicarDomino(e, jogador, a);
      if (typeof depois !== 'string' && depois.numero === e.numero) {
        const pt = pontas(depois)!;
        const resto = mao.filter((_, i) => i !== a.pedra);
        // Ainda vou ter jogada nas pontas novas?
        if (resto.some((q) => q.includes(pt[0]) || q.includes(pt[1]))) v += 6;
        const numeros = new Set(resto.flat());
        v += numeros.size * 1.5;
        if (pt.every((n) => e.faltam[proximo].includes(n))) v += 12;
        if (parceiro >= 0 && pt.every((n) => e.faltam[parceiro].includes(n))) v -= 6;
      } else v += 100; // bateu ou fechou a mão
    }
    v += rnd() * 0.5;
    if (v > mv) { mv = v; melhor = a; }
  }
  return melhor;
}
