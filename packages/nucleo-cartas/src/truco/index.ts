/*
 * Truco paulista com o baralho espanhol de 40 cartas (sem 8 e 9), decidido com o André em
 * 02/12/2026. Três cartas para cada um e uma carta virada (a vira): a manilha é o valor
 * seguinte na ordem 4 5 6 7 10 11 12 1 2 3 (depois do 3 volta ao 4). Manilhas por naipe:
 * paus (bastos) > copas > espadas > ouros. As outras cartas valem pela ordem acima, sem
 * naipe; cartas iguais de times diferentes empatam a rodada ("cangam").
 *
 * Mão em melhor de três rodadas; empate na primeira, ganha quem vencer a segunda; quem
 * venceu a primeira ganha se a segunda empatar; tudo empatado, ninguém marca. A mão vale 1;
 * truco pede 3, depois seis, nove e doze; quem recebe o pedido aceita, corre (o outro time
 * marca o valor anterior) ou aumenta. Mão de onze: o time com 11 vê as cartas e decide se
 * joga (vale 3, sem truco) ou corre (o outro marca 1). Os dois com 11: mão normal, sem truco.
 * Vence quem chegar a 12. Com 4, duplas: assentos 0 e 2 contra 1 e 3.
 *
 * Carta coberta (14/12/2026): da segunda rodada em diante, dá para jogar uma carta virada para
 * baixo. Ela não vale nada (perde para qualquer carta aberta) e ninguém mais vê qual era.
 */
import { criarAleatorio } from '@ja/contrato';

export type NaipeTruco = 'oros' | 'copas' | 'espadas' | 'bastos';
export interface CartaTruco { n: NaipeTruco; v: number }

export const NAIPES_TRUCO: NaipeTruco[] = ['oros', 'copas', 'espadas', 'bastos'];
export const ORDEM_TRUCO = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3];
/** Força da manilha por naipe (maior vence). */
const NAIPE_MANILHA: Record<NaipeTruco, number> = { oros: 1, espadas: 2, copas: 3, bastos: 4 };
export const NOME_NAIPE_TRUCO: Record<NaipeTruco, string> = { oros: 'ouros', copas: 'copas', espadas: 'espadas', bastos: 'paus' };
export const PONTOS_PARA_VENCER = 12;
/** Valores da mão, do normal ao doze. */
export const VALORES_MAO = [1, 3, 6, 9, 12];
export const NOME_PEDIDO: Record<number, string> = { 3: 'Truco', 6: 'Seis', 9: 'Nove', 12: 'Doze' };

/** `coberta`: jogada virada para baixo, não vale nada. */
export interface Jogada { assento: number; carta: CartaTruco; coberta?: boolean }

export interface EstadoTruco {
  semente: string;
  jogadores: 2 | 4;
  pontos: [number, number];
  /** Número da mão (para o embaralhamento). */
  numero: number;
  /** Quem joga primeiro nesta mão (gira a cada mão). */
  inicio: number;
  vira: CartaTruco;
  manilha: number;
  maos: CartaTruco[][];
  mesa: Jogada[];
  /** Time que venceu cada rodada já fechada (-1: empate). */
  rodadas: number[];
  /** Quem começou a rodada atual. */
  lider: number;
  vez: number;
  /** Valor da mão já aceito. */
  valor: number;
  /** Pedido de truco (ou aumento) esperando resposta. */
  pedido: { de: number; valor: number; responde: number; volta: number } | null;
  /** Time que fez o último aumento aceito: só o outro pode pedir o próximo. */
  ultimoPedido: number | null;
  /** Mão de onze esperando a decisão do time com 11. */
  onze: { time: number } | null;
  semTruco: boolean;
  /** Última rodada fechada, para mostrar. */
  ultimaRodada: { jogadas: Jogada[]; time: number } | null;
  /** Como acabou a mão anterior. */
  ultimaMao: { time: number | null; pontos: number; motivo: string; vira: CartaTruco; jogadas: Jogada[][] } | null;
  /** Cartas jogadas em cada rodada desta mão. */
  jogadas: Jogada[][];
  vencedor: number | null;
}

export type AcaoTruco =
  | { tipo: 'jogar'; carta: CartaTruco; coberta?: boolean }
  | { tipo: 'truco' }
  | { tipo: 'aceitar' }
  | { tipo: 'correr' }
  | { tipo: 'aumentar' }
  | { tipo: 'onze'; joga: boolean };

export const timeDe = (assento: number) => assento % 2;
export const iguais = (a: CartaTruco, b: CartaTruco) => a.n === b.n && a.v === b.v;
export const manilhaDa = (vira: CartaTruco) => ORDEM_TRUCO[(ORDEM_TRUCO.indexOf(vira.v) + 1) % ORDEM_TRUCO.length];
/** Força da carta: 0 a 9 pela ordem; manilhas de 11 a 14. */
export const forca = (c: CartaTruco, manilha: number) => (c.v === manilha ? 10 + NAIPE_MANILHA[c.n] : ORDEM_TRUCO.indexOf(c.v));
/** Força de uma carta jogada: a coberta perde para todas. */
export const forcaJogada = (j: Jogada, manilha: number) => (j.coberta ? -1 : forca(j.carta, manilha));
/** Carta coberta só da segunda rodada em diante. */
export const podeCobrir = (e: Pick<EstadoTruco, 'rodadas'>) => e.rodadas.length >= 1;
export const proximoValor = (v: number) => VALORES_MAO[VALORES_MAO.indexOf(v) + 1] ?? null;

export function baralhoEspanhol(): CartaTruco[] {
  return NAIPES_TRUCO.flatMap((n) => ORDEM_TRUCO.map((v) => ({ n, v })));
}

function dar(e: Omit<EstadoTruco, 'vira' | 'manilha' | 'maos'> & Partial<EstadoTruco>): EstadoTruco {
  const a = criarAleatorio(`${e.semente}:mao:${e.numero}`);
  const b = a.embaralhar(baralhoEspanhol());
  const maos = Array.from({ length: e.jogadores }, (_, i) => b.slice(i * 3, i * 3 + 3));
  const vira = b[e.jogadores * 3];
  const onzes = [0, 1].filter((t) => e.pontos[t] === PONTOS_PARA_VENCER - 1);
  // Mão de onze: decide o primeiro do time com 11 na ordem da mão.
  const onze = onzes.length === 1 ? { time: onzes[0] } : null;
  const decide = onze ? [0, 1, 2, 3].map((k) => (e.inicio + k) % e.jogadores).find((s) => timeDe(s) === onze.time)! : e.inicio;
  return {
    ...e, vira, manilha: manilhaDa(vira), maos, mesa: [], rodadas: [], lider: e.inicio, vez: decide, valor: 1, pedido: null,
    ultimoPedido: null, onze, semTruco: onzes.length > 0, ultimaRodada: null, jogadas: [], vencedor: null,
  } as EstadoTruco;
}

export function novoTruco(jogadores: 2 | 4, semente: string): EstadoTruco {
  return dar({ semente, jogadores, pontos: [0, 0], numero: 0, inicio: 0, ultimaMao: null } as EstadoTruco);
}

/** Vencedor da mão pelas rodadas: time, null (empate total) ou undefined (ainda não decidido). */
export function vencedorDaMao(r: number[]): number | null | undefined {
  for (const t of [0, 1]) if (r.filter((x) => x === t).length >= 2) return t;
  if (r.length >= 2) {
    if (r[0] === -1 && r[1] !== -1) return r[1];
    if (r[0] !== -1 && r[1] === -1) return r[0];
  }
  if (r.length === 3) {
    if (r[2] !== -1) return r[2];
    return r[0] !== -1 ? r[0] : null;
  }
  return undefined;
}

/** Fecha a mão: marca os pontos e dá a próxima (ou acaba a partida). */
function fecharMao(e: EstadoTruco, time: number | null, pontos: number, motivo: string): EstadoTruco {
  const p: [number, number] = [...e.pontos];
  if (time !== null) p[time] = Math.min(PONTOS_PARA_VENCER, p[time] + pontos);
  const jogadas = e.mesa.length ? [...e.jogadas, e.mesa] : e.jogadas;
  const ultimaMao = { time, pontos: time === null ? 0 : pontos, motivo, vira: e.vira, jogadas };
  const vencedor = p[0] >= PONTOS_PARA_VENCER ? 0 : p[1] >= PONTOS_PARA_VENCER ? 1 : null;
  if (vencedor !== null) return { ...e, pontos: p, ultimaMao, vencedor, pedido: null, onze: null, jogadas, mesa: [] };
  return dar({ ...e, pontos: p, ultimaMao, numero: e.numero + 1, inicio: (e.inicio + 1) % e.jogadores });
}

function fecharRodada(e: EstadoTruco): EstadoTruco {
  const fs = e.mesa.map((j) => forcaJogada(j, e.manilha));
  const max = Math.max(...fs);
  const topo = e.mesa.filter((_, i) => fs[i] === max);
  const times = new Set(topo.map((j) => timeDe(j.assento)));
  const time = times.size > 1 ? -1 : timeDe(topo[0].assento);
  const rodadas = [...e.rodadas, time];
  const ultimaRodada = { jogadas: e.mesa, time };
  const jogadas = [...e.jogadas, e.mesa];
  const v = vencedorDaMao(rodadas);
  if (v !== undefined) {
    const n = { ...e, rodadas, ultimaRodada, jogadas, mesa: [] };
    return fecharMao(n, v, e.valor, v === null ? 'Tudo empatado' : 'Venceu as rodadas');
  }
  // Quem fez a carta mais forte começa a próxima; no empate, quem começou esta.
  const lider = time === -1 ? e.lider : topo[0].assento;
  return { ...e, rodadas, ultimaRodada, jogadas, mesa: [], lider, vez: lider };
}

export function podePedir(e: Omit<EstadoTruco, 'maos'>, assento: number): boolean {
  return e.vencedor === null && !e.pedido && !e.onze && !e.semTruco && e.vez === assento
    && e.valor < PONTOS_PARA_VENCER && e.ultimoPedido !== timeDe(assento);
}

export function aplicarTruco(e: EstadoTruco, assento: number, a: AcaoTruco): EstadoTruco | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (e.onze) {
    if (a.tipo !== 'onze') return 'Decida se joga a mão de onze.';
    if (assento !== e.vez) return 'Não é a sua vez.';
    if (!a.joga) return fecharMao({ ...e, onze: null }, 1 - e.onze.time, 1, 'Correu da mão de onze');
    return { ...e, onze: null, valor: 3, vez: e.inicio };
  }
  if (e.pedido) {
    if (assento !== e.pedido.responde) return 'Responda ao pedido.';
    const p = e.pedido;
    if (a.tipo === 'aceitar') return { ...e, valor: p.valor, pedido: null, ultimoPedido: timeDe(p.de), vez: p.volta };
    if (a.tipo === 'correr') return fecharMao({ ...e, pedido: null }, timeDe(p.de), e.valor, `Correu do ${NOME_PEDIDO[p.valor].toLowerCase()}`);
    if (a.tipo === 'aumentar') {
      const prox = proximoValor(p.valor);
      if (!prox) return 'Não dá para aumentar mais.';
      // Aceitou o pedido e devolve maior: quem pediu antes responde.
      return { ...e, valor: p.valor, ultimoPedido: timeDe(p.de), pedido: { de: assento, valor: prox, responde: p.de, volta: p.volta } };
    }
    return 'Responda ao pedido.';
  }
  if (assento !== e.vez) return 'Não é a sua vez.';
  if (a.tipo === 'truco') {
    if (!podePedir(e, assento)) return 'Agora não dá para pedir.';
    const valor = proximoValor(e.valor)!;
    return { ...e, pedido: { de: assento, valor, responde: (assento + 1) % e.jogadores, volta: assento }, vez: (assento + 1) % e.jogadores };
  }
  if (a.tipo === 'jogar') {
    const mao = e.maos[assento];
    const i = mao.findIndex((c) => iguais(c, a.carta));
    if (i < 0) return 'Essa carta não está na sua mão.';
    if (a.coberta && !podeCobrir(e)) return 'Na primeira rodada não dá para jogar coberta.';
    const maos = e.maos.slice();
    maos[assento] = mao.filter((_, k) => k !== i);
    const mesa = [...e.mesa, { assento, carta: a.carta, ...(a.coberta ? { coberta: true } : {}) }];
    const n = { ...e, maos, mesa };
    if (mesa.length === e.jogadores) return fecharRodada(n);
    return { ...n, vez: (assento + 1) % e.jogadores };
  }
  return 'Jogada inválida.';
}

/** Quem pode agir agora. */
export const vezTruco = (e: Omit<EstadoTruco, 'maos'>) => (e.vencedor !== null ? null : e.pedido ? e.pedido.responde : e.vez);

export function jogadasTruco(e: EstadoTruco, assento: number): AcaoTruco[] {
  if (e.vencedor !== null || vezTruco(e) !== assento) return [];
  if (e.onze) return [{ tipo: 'onze', joga: true }, { tipo: 'onze', joga: false }];
  if (e.pedido) return [{ tipo: 'aceitar' }, { tipo: 'correr' }, ...(proximoValor(e.pedido.valor) ? [{ tipo: 'aumentar' as const }] : [])];
  return [...e.maos[assento].map((carta) => ({ tipo: 'jogar' as const, carta })), ...(podeCobrir(e) ? e.maos[assento].map((carta) => ({ tipo: 'jogar' as const, carta, coberta: true })) : []), ...(podePedir(e, assento) ? [{ tipo: 'truco' as const }] : [])];
}

// --- Computador ---

export type NivelTruco = 'facil' | 'medio' | 'dificil';

/** Força média da mão de 0 a 1 (manilhas e 3 contam muito). */
function forcaDaMao(cartas: CartaTruco[], manilha: number): number {
  if (!cartas.length) return 0;
  return cartas.reduce((s, c) => s + forca(c, manilha) / 14, 0) / cartas.length;
}

/** Jogada do computador. `r` é um número de 0 a 1 (sorteio do blefe). */
export function jogadaTruco(e: EstadoTruco, assento: number, nivel: NivelTruco, r: number): AcaoTruco {
  const meu = timeDe(assento);
  const mao = e.maos[assento];
  const f = forcaDaMao(mao, e.manilha);
  // Rodadas já ganhas pelo meu time (pesa nas decisões de truco).
  const ganhas = e.rodadas.filter((t) => t === meu).length - e.rodadas.filter((t) => t === 1 - meu).length;
  const confianca = f + ganhas * 0.25 + (nivel === 'facil' ? (r - 0.5) * 0.4 : 0);
  if (e.onze) return { tipo: 'onze', joga: confianca > (nivel === 'dificil' ? 0.5 : 0.42) };
  if (e.pedido) {
    if (confianca > 0.78 && proximoValor(e.pedido.valor) && nivel !== 'facil') return { tipo: 'aumentar' };
    const limite = e.pedido.valor >= 9 ? 0.62 : e.pedido.valor >= 6 ? 0.55 : 0.45;
    return confianca > limite || (nivel === 'facil' && r < 0.3) ? { tipo: 'aceitar' } : { tipo: 'correr' };
  }
  // Pede truco com mão boa ou, às vezes, blefando.
  if (podePedir(e, assento)) {
    const blefe = nivel === 'dificil' ? 0.12 : nivel === 'medio' ? 0.07 : 0.03;
    if ((confianca > 0.72 && e.mesa.length > 0) || confianca > 0.85 || r < blefe) return { tipo: 'truco' };
  }
  const fs = mao.map((c) => forca(c, e.manilha));
  const ordem = mao.map((c, i) => ({ c, f: fs[i] })).sort((a, b) => a.f - b.f);
  if (nivel === 'facil' && r < 0.35) return { tipo: 'jogar', carta: mao[Math.floor(r * 100) % mao.length] };
  if (!e.mesa.length) {
    // Começando: na primeira, a do meio (guarda a melhor); depois, a melhor.
    const c = e.rodadas.length === 0 && ordem.length === 3 ? ordem[1].c : ordem[ordem.length - 1].c;
    return { tipo: 'jogar', carta: c };
  }
  const fMesa = e.mesa.map((j) => forcaJogada(j, e.manilha));
  const max = Math.max(...fMesa);
  const quemGanha = e.mesa[fMesa.indexOf(max)].assento;
  const parceiroGanha = timeDe(quemGanha) === meu && e.mesa.filter((_, i) => fMesa[i] === max).every((j) => timeDe(j.assento) === meu);
  // Jogando a mais fraca sem chance de levar, cobre (esconde a carta) a partir da segunda rodada.
  const fraca = (): AcaoTruco => ({ tipo: 'jogar', carta: ordem[0].c, ...(nivel !== 'facil' && podeCobrir(e) && ordem.length > 1 ? { coberta: true } : {}) });
  if (parceiroGanha) return fraca();
  const vence = ordem.find((x) => x.f > max);
  if (vence) return { tipo: 'jogar', carta: vence.c };
  // Empatar a primeira ainda vale (quem vence a segunda leva).
  const empata = ordem.find((x) => x.f === max);
  if (empata && nivel === 'dificil' && e.rodadas.length > 0) return { tipo: 'jogar', carta: empata.c };
  return fraca();
}

// --- Visão de um jogador ---

/** O que um jogador vê: as próprias cartas e, na mão de onze, as do parceiro; dos outros, só quantas são. */
export type VisaoTruco = Omit<EstadoTruco, 'maos'> & { maos: (CartaTruco[] | number)[] };

/** Carta que fica no lugar da coberta na visão dos outros (v 0 não existe no baralho). */
export const CARTA_ESCONDIDA: CartaTruco = { n: 'oros', v: 0 };

export function visaoTruco(e: EstadoTruco, assento: number): VisaoTruco {
  const meu = timeDe(assento);
  const tapar = (js: Jogada[]) => js.map((j) => (j.coberta && j.assento !== assento ? { ...j, carta: CARTA_ESCONDIDA } : j));
  return {
    ...e,
    mesa: tapar(e.mesa),
    jogadas: e.jogadas.map(tapar),
    ultimaRodada: e.ultimaRodada && { ...e.ultimaRodada, jogadas: tapar(e.ultimaRodada.jogadas) },
    ultimaMao: e.ultimaMao && { ...e.ultimaMao, jogadas: e.ultimaMao.jogadas.map(tapar) },
    maos: e.maos.map((m, i) => (i === assento || (e.onze?.time === meu && timeDe(i) === meu) || e.vencedor !== null ? m : m.length)),
  };
}
