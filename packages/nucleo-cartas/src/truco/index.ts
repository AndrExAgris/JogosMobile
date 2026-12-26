/*
 * Truco em três variantes: paulista (a de sempre, e a das partidas sem o campo `variante`), mineiro e gaudério.
 *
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
 *
 * Truco mineiro: igual, mas sem vira. As manilhas são fixas (4 de paus > 7 de copas > Ás de espadas > 7 de
 * ouros), a mão vale 2 e os pedidos (truco, seis, dez e doze) valem 4, 6, 10 e 12. Mão de dez: quem tem 10 decide se joga (vale 4, sem
 * truco) ou corre (o outro marca 2). Os dois com 10: mão de ferro, cada um joga sem ver as próprias cartas.
 *
 * Truco gaudério (regulamento do truco cego da CBTG): partida a 24, ordem espanhola das cartas (`FORCA_GAUDERIO`),
 * mão 1, truco 2, retruco 3, vale quatro 4, e antes da primeira carta de cada um os cantos: envido, real envido
 * e falta envido (pontos de duas cartas do mesmo naipe) e a flor (três do mesmo naipe). Os cantos se resolvem
 * antes de responder ao truco. Tudo empatado, ganha o mão. Não há carta coberta nem mão de onze.
 * À flor, cada adversário responde: "é boa", flor também (e aí quem cantou primeiro ainda pode aumentar), contraflor
 * ou me achico. Cantar não é obrigatório, mas quem esconde a flor e ouve "peço flor" perde três tentos e os do truco.
 * No 1 contra 1 valem os tentos do jogo de testa: a falta envido e a contraflor e o resto valem seis.
 */
import { criarAleatorio } from '@ja/contrato';

type NaipeTruco = 'oros' | 'copas' | 'espadas' | 'bastos';
export interface CartaTruco { n: NaipeTruco; v: number }

export const NAIPES_TRUCO: NaipeTruco[] = ['oros', 'copas', 'espadas', 'bastos'];
const ORDEM_TRUCO = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3];
export type VarianteTruco = 'paulista' | 'mineiro' | 'gauderio';
/** Força da manilha por naipe (maior vence). */
const NAIPE_MANILHA: Record<NaipeTruco, number> = { oros: 1, espadas: 2, copas: 3, bastos: 4 };
export const NOME_NAIPE_TRUCO: Record<NaipeTruco, string> = { oros: 'ouros', copas: 'copas', espadas: 'espadas', bastos: 'paus' };
/** Valores da mão (do normal ao último pedido), nome dos pedidos, pontos da partida e da mão de onze ou de dez. */
export const VARIANTES: Record<VarianteTruco, { nome: string; meta: number; valores: number[]; pedidos: string[]; especial: { em: number; nome: string; vale: number; corre: number } | null }> = {
  paulista: { nome: 'Paulista', meta: 12, valores: [1, 3, 6, 9, 12], pedidos: ['Truco', 'Seis', 'Nove', 'Doze'], especial: { em: 11, nome: 'Mão de onze', vale: 3, corre: 1 } },
  mineiro: { nome: 'Mineiro', meta: 12, valores: [2, 4, 6, 10, 12], pedidos: ['Truco', 'Seis', 'Dez', 'Doze'], especial: { em: 10, nome: 'Mão de dez', vale: 4, corre: 2 } },
  gauderio: { nome: 'Gaudério', meta: 24, valores: [1, 2, 3, 4], pedidos: ['Truco', 'Retruco', 'Vale quatro'], especial: null },
};
type ComVariante = { variante?: VarianteTruco };
export const varianteDe = (e: ComVariante): VarianteTruco => e.variante ?? 'paulista';
export const regrasDe = (e: ComVariante) => VARIANTES[varianteDe(e)];
/** Degrau do valor (0: a mão sem pedido). Uma mão mineira guardada antes da 0.37, com o seis valendo 8, continua no degrau do seis. */
const degrauDe = (e: ComVariante, valor: number) => regrasDe(e).valores.filter((v) => v <= valor).length - 1;
export const nomePedido = (e: ComVariante, valor: number) => regrasDe(e).pedidos[degrauDe(e, valor) - 1] ?? '';
/** Truco mineiro: manilhas fixas. */
const MANILHAS_MINEIRO: [NaipeTruco, number][] = [['oros', 7], ['espadas', 1], ['copas', 7], ['bastos', 4]];
/** Truco gaudério: as quatro cartas de cima, e as outras pelo número. */
const FORCA_GAUDERIO: Record<number, number> = { 4: 1, 5: 2, 6: 3, 7: 4, 10: 5, 11: 6, 12: 7, 1: 8, 2: 9, 3: 10 };
const MATADORAS_GAUDERIO: [NaipeTruco, number][] = [['oros', 7], ['espadas', 7], ['bastos', 1], ['espadas', 1]];

/** Cantos do gaudério: a disputa do envido e a da flor. */
export type Canto = 'envido' | 'real' | 'falta' | 'flor' | 'contraflor' | 'resto';
export const NOME_CANTO: Record<Canto, string> = { envido: 'Envido', real: 'Real envido', falta: 'Falta envido', flor: 'Flor', contraflor: 'Contraflor', resto: 'Contraflor e o resto' };
interface DisputaCanto {
  cantos: Canto[];
  de: number;
  responde: number;
  /** Flor recém-cantada: os outros adversários que ainda vão dizer se têm flor, na ordem. */
  fila?: number[];
  /** O outro lado respondeu "flor": quem cantou primeiro decide se fica assim ou aumenta. */
  mostrada?: boolean;
}
/** Resposta a "peço flor", acertada no fim da mão. */
interface AcertoFlor { time: number; pontos: number; alvo: number; escondeu: boolean }

/** `coberta`: jogada virada para baixo, não vale nada. */
export interface Jogada { assento: number; carta: CartaTruco; coberta?: boolean }

export interface EstadoTruco {
  /** Ausente nas partidas antigas: paulista. */
  variante?: VarianteTruco;
  semente: string;
  jogadores: 2 | 4;
  pontos: [number, number];
  /** Número da mão (para o embaralhamento). */
  numero: number;
  /** Quem joga primeiro nesta mão (gira a cada mão). */
  inicio: number;
  /** Só no paulista (nas outras, null e 0). */
  vira: CartaTruco | null;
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
  /** Mão de onze (ou de dez) esperando a decisão do time que chegou lá. */
  onze: { time: number } | null;
  semTruco: boolean;
  /** Última rodada fechada, para mostrar. */
  ultimaRodada: { jogadas: Jogada[]; time: number } | null;
  /** Como acabou a mão anterior. */
  ultimaMao: { time: number | null; pontos: number; motivo: string; vira: CartaTruco | null; jogadas: Jogada[][]; flores?: AcertoFlor[] } | null;
  /** Cartas jogadas em cada rodada desta mão. */
  jogadas: Jogada[][];
  vencedor: number | null;
  /** Mineiro, os dois com 10: joga-se sem ver as cartas. */
  ferro?: boolean;
  /** Gaudério: canto esperando resposta (vem antes do truco). */
  canto?: DisputaCanto | null;
  /** Gaudério: o envido ou a flor desta mão já se resolveu. */
  cantoFeito?: boolean;
  /** Gaudério: quem cantou ou mostrou flor nesta mão. */
  flores?: number[];
  /** Gaudério: pedidos de flor desta mão, que se acertam no fim dela. */
  pedidosFlor?: { de: number; alvo: number }[];
  /** Como se resolveu, para mostrar até o fim da mão. */
  ultimoCanto?: { time: number; pontos: number; texto: string } | null;
}

export type AcaoTruco =
  | { tipo: 'jogar'; carta: CartaTruco; coberta?: boolean }
  | { tipo: 'truco' }
  | { tipo: 'aceitar' }
  | { tipo: 'correr' }
  | { tipo: 'aumentar' }
  | { tipo: 'onze'; joga: boolean }
  /** Mão de ferro: a carta pela posição. */
  | { tipo: 'cega'; indice: number }
  | { tipo: 'canto'; canto: Canto }
  | { tipo: 'quero' }
  | { tipo: 'naoQuero' }
  /** Resposta à flor do outro: "é boa" (não tenho, ou não digo que tenho). */
  | { tipo: 'boa' }
  /** Desconfia que o adversário escondeu a flor. Só pede quem tem flor. */
  | { tipo: 'pecoFlor'; alvo: number }
  | { tipo: 'baralho' };

export const timeDe = (assento: number) => assento % 2;
export const iguais = (a: CartaTruco, b: CartaTruco) => a.n === b.n && a.v === b.v;
export const manilhaDa = (vira: CartaTruco) => ORDEM_TRUCO[(ORDEM_TRUCO.indexOf(vira.v) + 1) % ORDEM_TRUCO.length];
/** Força da carta: 0 a 10 pela ordem; as especiais (manilhas) de 11 a 14. */
export function forca(c: CartaTruco, manilha: number, variante: VarianteTruco = 'paulista'): number {
  if (variante === 'paulista') return c.v === manilha ? 10 + NAIPE_MANILHA[c.n] : ORDEM_TRUCO.indexOf(c.v);
  const topo = (variante === 'mineiro' ? MANILHAS_MINEIRO : MATADORAS_GAUDERIO).findIndex(([n, v]) => n === c.n && v === c.v);
  return topo >= 0 ? 11 + topo : variante === 'mineiro' ? ORDEM_TRUCO.indexOf(c.v) : FORCA_GAUDERIO[c.v];
}
/** Força de uma carta jogada: a coberta perde para todas. */
export const forcaJogada = (j: Jogada, manilha: number, variante?: VarianteTruco) => (j.coberta ? -1 : forca(j.carta, manilha, variante));
/** Carta coberta só da segunda rodada em diante, e nunca no gaudério. */
export const podeCobrir = (e: Pick<EstadoTruco, 'rodadas'> & ComVariante & { ferro?: boolean }) => e.rodadas.length >= 1 && varianteDe(e) !== 'gauderio' && !e.ferro;
export const proximoValor = (e: ComVariante, v: number): number | null => regrasDe(e).valores.find((x) => x > v) ?? null;

export function baralhoEspanhol(): CartaTruco[] {
  return NAIPES_TRUCO.flatMap((n) => ORDEM_TRUCO.map((v) => ({ n, v })));
}

function dar(e: Omit<EstadoTruco, 'vira' | 'manilha' | 'maos'> & Partial<EstadoTruco>): EstadoTruco {
  const a = criarAleatorio(`${e.semente}:mao:${e.numero}`);
  const b = a.embaralhar(baralhoEspanhol());
  const maos = Array.from({ length: e.jogadores }, (_, i) => b.slice(i * 3, i * 3 + 3));
  const { especial, valores } = regrasDe(e);
  const vira = varianteDe(e) === 'paulista' ? b[e.jogadores * 3] : null;
  const onzes = [0, 1].filter((t) => e.pontos[t] === especial?.em);
  // Mão de onze (ou de dez): decide o primeiro do time que chegou lá, na ordem da mão.
  const onze = onzes.length === 1 ? { time: onzes[0] } : null;
  const decide = onze ? [0, 1, 2, 3].map((k) => (e.inicio + k) % e.jogadores).find((s) => timeDe(s) === onze.time)! : e.inicio;
  return {
    ...e, vira, manilha: vira ? manilhaDa(vira) : 0, maos, mesa: [], rodadas: [], lider: e.inicio, vez: decide, valor: valores[0], pedido: null,
    ultimoPedido: null, onze, semTruco: onzes.length > 0, ultimaRodada: null, jogadas: [], vencedor: null,
    ...(varianteDe(e) === 'mineiro' ? { ferro: onzes.length === 2 } : {}),
    ...(varianteDe(e) === 'gauderio' ? { canto: null, cantoFeito: false, ultimoCanto: null, flores: [], pedidosFlor: [] } : {}),
  } as EstadoTruco;
}

export function novoTruco(jogadores: 2 | 4, semente: string, variante: VarianteTruco = 'paulista'): EstadoTruco {
  return dar({ ...(variante === 'paulista' ? {} : { variante }), semente, jogadores, pontos: [0, 0], numero: 0, inicio: 0, ultimaMao: null } as EstadoTruco);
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

/** Fecha a mão: acerta os pedidos de flor, marca os pontos e dá a próxima (ou acaba a partida). */
function fecharMao(e: EstadoTruco, time: number | null, pontos: number, motivo: string): EstadoTruco {
  const p: [number, number] = [...e.pontos];
  const { meta } = regrasDe(e);
  const marcar = (t: number, n: number) => { if (Math.max(...p) < meta) p[t] = Math.min(meta, p[t] + n); };
  // Flor escondida e descoberta: três tentos a quem pediu, e mais os do truco. Pedida à toa: um tento ao outro.
  const flores: AcertoFlor[] = (e.pedidosFlor ?? []).map(({ de, alvo }) => {
    const escondeu = temFlor(recebidas(e, alvo)) && !e.flores?.includes(alvo);
    return { time: escondeu ? timeDe(de) : timeDe(alvo), pontos: escondeu ? 3 : 1, alvo, escondeu };
  });
  for (const f of flores) marcar(f.time, f.pontos);
  const pegaram = new Set(flores.filter((f) => f.escondeu).map((f) => f.time));
  if (pegaram.size === 1) {
    const [t] = pegaram;
    if (t !== time) motivo = 'O truco vai com a flor escondida';
    time = t;
  }
  if (time !== null) marcar(time, pontos);
  const jogadas = e.mesa.length ? [...e.jogadas, e.mesa] : e.jogadas;
  const ultimaMao = { time, pontos: time === null ? 0 : pontos, motivo, vira: e.vira, jogadas, ...(flores.length ? { flores } : {}) };
  const vencedor = p[0] >= meta ? 0 : p[1] >= meta ? 1 : null;
  if (vencedor !== null) return { ...e, pontos: p, ultimaMao, vencedor, pedido: null, onze: null, ...(e.canto ? { canto: null } : {}), jogadas, mesa: [] };
  return dar({ ...e, pontos: p, ultimaMao, numero: e.numero + 1, inicio: (e.inicio + 1) % e.jogadores });
}

function fecharRodada(e: EstadoTruco): EstadoTruco {
  const fs = e.mesa.map((j) => forcaJogada(j, e.manilha, e.variante));
  const max = Math.max(...fs);
  const topo = e.mesa.filter((_, i) => fs[i] === max);
  const times = new Set(topo.map((j) => timeDe(j.assento)));
  const time = times.size > 1 ? -1 : timeDe(topo[0].assento);
  const rodadas = [...e.rodadas, time];
  const ultimaRodada = { jogadas: e.mesa, time };
  const jogadas = [...e.jogadas, e.mesa];
  let v = vencedorDaMao(rodadas);
  // Gaudério, as três empatadas: leva o mão, isto é, quem jogou primeiro entre as cartas que empataram a última.
  const pardas = v === null && varianteDe(e) === 'gauderio';
  if (pardas) v = timeDe(topo[0].assento);
  if (v !== undefined) {
    const n = { ...e, rodadas, ultimaRodada, jogadas, mesa: [] };
    return fecharMao(n, v, e.valor, v === null ? 'Tudo empatado' : pardas ? 'Tudo empatado, leva o mão' : 'Venceu as rodadas');
  }
  // Quem fez a carta mais forte começa a próxima; no empate, quem começou esta.
  const lider = time === -1 ? e.lider : topo[0].assento;
  return { ...e, rodadas, ultimaRodada, jogadas, mesa: [], lider, vez: lider };
}

export function podePedir(e: Omit<EstadoTruco, 'maos'>, assento: number): boolean {
  return e.vencedor === null && !e.pedido && !e.canto && !e.onze && !e.semTruco && e.vez === assento
    && proximoValor(e, e.valor) !== null && e.ultimoPedido !== timeDe(assento);
}

// --- Cantos do gaudério ---

/** As três cartas que o jogador recebeu (as da mão e as que já jogou). */
const recebidas = (e: EstadoTruco, s: number) => [...e.maos[s], ...[...e.jogadas.flat(), ...e.mesa].filter((j) => j.assento === s).map((j) => j.carta)];
/** Valor da carta no envido e na flor: as negras (10, 11 e 12) não contam. */
const branca = (c: CartaTruco) => (c.v >= 10 ? 0 : c.v);
const temFlor = (cartas: CartaTruco[]) => cartas.length === 3 && cartas.every((c) => c.n === cartas[0].n);
export const pontosFlor = (cartas: CartaTruco[]) => 20 + cartas.reduce((t, c) => t + branca(c), 0);
/** Duas do mesmo naipe: 20 mais as duas maiores. Senão, a maior carta branca; só negras valem menos que o Ás (0,12 o Rei, 0,11 o Cavalo, 0,1 a Sota). */
export function pontosEnvido(cartas: CartaTruco[]): number {
  let melhor = 0;
  for (const n of NAIPES_TRUCO) {
    const vs = cartas.filter((c) => c.n === n).map(branca).sort((a, b) => b - a);
    if (vs.length >= 2) melhor = Math.max(melhor, 20 + vs[0] + vs[1]);
  }
  return melhor || Math.max(...cartas.map((c) => branca(c) || c.v / 100));
}
const textoPontos = (p: number) => (p >= 1 ? String(p) : ({ 12: 'Rei', 11: 'Cavalo', 10: 'Sota' } as Record<number, string>)[Math.round(p * 100)]);

/** Antes da própria primeira carta, na primeira rodada, e com os cantos da mão ainda em aberto. */
const antesDaPrimeira = (e: EstadoTruco, s: number) => varianteDe(e) === 'gauderio' && e.vencedor === null && !e.cantoFeito && e.rodadas.length === 0 && e.maos[s].length === 3;
/** Flores do time que valem na disputa: as cantadas (nas partidas guardadas antes da 0.37, todas). */
const floresDo = (e: EstadoTruco, time: number) => (e.flores ?? e.maos.map((_, s) => s).filter((s) => temFlor(recebidas(e, s)))).filter((s) => timeDe(s) === time);
const quantas = (m: CartaTruco[] | number) => (typeof m === 'number' ? m : m.length);
/** Ainda não jogou carta: só assim pode cantar ou mostrar flor. */
const semJogar = (e: EstadoTruco, s: number) => quantas(e.maos[s]) === 3;
/** Quem canta ou mostra a flor traz junto a do parceiro que ainda pode cantar. */
const acusar = (e: EstadoTruco, quem: number[]): EstadoTruco => ({ ...e, flores: [...new Set([...floresDo(e, 0), ...floresDo(e, 1), ...quem.filter((s) => temFlor(recebidas(e, s)))])] });

/** Adversários a quem dá para dizer "peço flor": já passaram da vez de cantar e não cantaram. */
export function florAPedir(e: EstadoTruco, assento: number): number[] {
  if (varianteDe(e) !== 'gauderio' || !e.flores || e.canto || vezTruco(e) !== assento || !temFlor(recebidas(e, assento))) return [];
  return Array.from({ length: e.jogadores }, (_, s) => s).filter((s) => timeDe(s) !== timeDe(assento) && !e.flores!.includes(s)
    && (!!e.cantoFeito || !semJogar(e, s)) && !e.pedidosFlor?.some((p) => p.alvo === s));
}

/** Respostas (fora os aumentos) ao canto na mesa. Só olha as cartas de quem responde. */
export function respostasCanto(e: EstadoTruco, assento: number): ('quero' | 'naoQuero' | 'boa')[] {
  if (!e.canto || e.canto.responde !== assento) return [];
  if (e.canto.mostrada) return ['quero'];
  if (e.canto.cantos.at(-1) !== 'flor') return ['quero', 'naoQuero'];
  return temFlor(recebidas(e, assento)) ? ['quero', 'naoQuero', 'boa'] : ['boa'];
}

/** Cantos que o jogador pode fazer agora: abrir (na vez, ou antes de responder ao truco) ou aumentar o que está na mesa. */
export function cantosPossiveis(e: EstadoTruco, assento: number): Canto[] {
  if (varianteDe(e) !== 'gauderio' || vezTruco(e) !== assento) return [];
  const flor = temFlor(recebidas(e, assento));
  if (!e.canto) {
    if (!antesDaPrimeira(e, assento)) return [];
    if (flor) return ['flor'];
    // Depois de aceito o truco, o envido já passou; a flor ainda vale.
    return e.valor === 1 && (!e.pedido || e.pedido.valor === 2) ? ['envido', 'real', 'falta'] : [];
  }
  const cs = e.canto.cantos, ultimo = cs[cs.length - 1];
  if (ultimo === 'flor') return flor ? ['contraflor', 'resto'] : [];
  if (ultimo === 'contraflor') return ['resto'];
  if (ultimo === 'resto') return [];
  if (flor && antesDaPrimeira(e, assento)) return ['flor'];
  if (ultimo === 'falta') return [];
  // O real envido pode ser repetido (até passar do que vale a partida); o envido não responde a ele.
  // Na testa a aposta do envido para em seis tentos, que é também o que vale a falta.
  const soma = somaEnvido(cs);
  const maisReal: Canto[] = (testa(e) ? soma + 3 <= TETO_TESTA : soma + 3 < regrasDe(e).meta) ? ['real'] : [];
  return [...(ultimo === 'envido' && cs.length === 1 ? ['envido' as const] : []), ...maisReal, ...(!testa(e) || soma < TETO_TESTA ? ['falta' as const] : [])];
}

/** 1 contra 1: valem as regras do jogo de testa, em que a falta envido e a contraflor e o resto valem seis tentos. */
const testa = (e: Pick<EstadoTruco, 'jogadores'>) => e.jogadores === 2;
const TETO_TESTA = 6;
/** Falta envido: o que falta a quem vai na frente ou, na testa, seis. */
const falta = (e: EstadoTruco) => (testa(e) ? TETO_TESTA : regrasDe(e).meta - Math.max(...e.pontos));
/** O resto, além dos três tentos por flor: na testa, nada (as duas flores já somam os seis). */
const resto = (e: EstadoTruco) => (testa(e) ? 0 : falta(e));
const somaEnvido = (cs: Canto[]) => cs.reduce((t, c) => t + (c === 'real' ? 3 : c === 'envido' ? 2 : 0), 0);

/** Marca os tentos do canto e devolve a vez a quem precisa responder ao truco ou jogar. */
function fecharCanto(e: EstadoTruco, time: number, pontos: number, texto: string): EstadoTruco {
  const { meta } = regrasDe(e);
  const p: [number, number] = [...e.pontos];
  p[time] = Math.min(meta, p[time] + pontos);
  const n: EstadoTruco = { ...e, pontos: p, canto: null, cantoFeito: true, ultimoCanto: { time, pontos, texto } };
  return p[time] >= meta ? { ...n, vencedor: time, pedido: null } : n;
}

/** Quem ganha entre os jogadores: mais pontos e, no empate, o primeiro a partir do mão. */
function melhorCanto(e: EstadoTruco, quem: number[], pontos: (c: CartaTruco[]) => number): { time: number; pontos: number } {
  const ordem = [...quem].sort((a, b) => ((a - e.inicio + e.jogadores) % e.jogadores) - ((b - e.inicio + e.jogadores) % e.jogadores));
  const s = ordem.reduce((m, x) => (pontos(recebidas(e, x)) > pontos(recebidas(e, m)) ? x : m));
  return { time: timeDe(s), pontos: pontos(recebidas(e, s)) };
}

function cantar(e: EstadoTruco, assento: number, canto: Canto): EstadoTruco | string {
  if (!cantosPossiveis(e, assento).includes(canto)) return 'Agora não dá para cantar isso.';
  const outro = 1 - timeDe(assento);
  const seguinte = (assento + 1) % e.jogadores;
  if (canto === 'flor') return cantarFlor(e, assento);
  if (!e.canto) {
    // Quem envida com flor do parceiro na mesa: a flor é acusada na hora, no lugar do envido.
    const parceiro = e.maos.findIndex((_, s) => s !== assento && timeDe(s) === timeDe(assento) && semJogar(e, s) && temFlor(recebidas(e, s)));
    if (parceiro >= 0) return cantarFlor(e, parceiro);
    const comFlor = e.maos.findIndex((_, s) => timeDe(s) === outro && semJogar(e, s) && temFlor(recebidas(e, s)));
    return { ...e, canto: { cantos: [canto], de: assento, responde: comFlor >= 0 ? comFlor : seguinte } };
  }
  // Aumento: responde quem tinha cantado antes. Aumentar em cima de uma flor também mostra a própria.
  const n = e.canto.cantos[0] === 'flor' ? mostrarFlor(e, assento) : e;
  return { ...n, canto: { cantos: [...e.canto.cantos, canto], de: assento, responde: e.canto.de } };
}

/** A flor anula o envido e pergunta a cada adversário que ainda não jogou; quem não tem flor diz "é boa". */
function cantarFlor(e: EstadoTruco, assento: number): EstadoTruco {
  const n = acusar(e, e.maos.map((_, s) => s).filter((s) => timeDe(s) === timeDe(assento) && semJogar(e, s)));
  const fila = Array.from({ length: e.jogadores - 1 }, (_, k) => (assento + 1 + k) % e.jogadores).filter((s) => timeDe(s) !== timeDe(assento) && semJogar(e, s));
  return perguntarFlor(n, assento, fila);
}
function perguntarFlor(e: EstadoTruco, de: number, fila: number[]): EstadoTruco {
  if (!fila.length) return fecharCanto(e, timeDe(de), 3 * floresDo(e, timeDe(de)).length, 'Flor');
  return { ...e, canto: { cantos: ['flor'], de, responde: fila[0], fila: fila.slice(1) } };
}
const mostrarFlor = (e: EstadoTruco, assento: number) => acusar(e, [assento, ...(e.canto?.fila ?? [])]);

function responderCanto(e: EstadoTruco, resposta: 'quero' | 'naoQuero' | 'boa'): EstadoTruco | string {
  const { cantos, de, responde, fila, mostrada } = e.canto!;
  if (!respostasCanto(e, responde).includes(resposta)) return 'Responda ao canto.';
  if (resposta === 'boa') return perguntarFlor(e, de, fila ?? []);
  const quero = resposta === 'quero';
  const quemPediu = timeDe(de);
  const ultimo = cantos[cantos.length - 1];
  if (cantos[0] === 'flor') {
    const n = mostrarFlor(e, responde);
    // Flor contra flor: quem cantou primeiro ainda pode aumentar.
    if (quero && ultimo === 'flor' && !mostrada) return { ...n, canto: { cantos, de: responde, responde: de, mostrada: true } };
    const dele = floresDo(n, quemPediu).length, meu = floresDo(n, 1 - quemPediu).length, todas = 3 * (dele + meu);
    if (!quero) return fecharCanto(n, quemPediu, ultimo === 'resto' && cantos.includes('contraflor') ? todas : 3 * dele + meu, `${NOME_CANTO[ultimo]} não aceita`);
    const g = melhorCanto(n, [...floresDo(n, 0), ...floresDo(n, 1)], pontosFlor);
    return fecharCanto(n, g.time, todas + (ultimo === 'resto' ? resto(n) : 0), `${NOME_CANTO[ultimo]}: ${g.pontos}`);
  }
  if (!quero) return fecharCanto(e, quemPediu, Math.max(1, somaEnvido(cantos.slice(0, -1))), `${NOME_CANTO[ultimo]} não aceito`);
  const g = melhorCanto(e, e.maos.map((_, s) => s), pontosEnvido);
  return fecharCanto(e, g.time, ultimo === 'falta' ? falta(e) : somaEnvido(cantos), `${NOME_CANTO[ultimo]}: ${textoPontos(g.pontos)}`);
}

export function aplicarTruco(e: EstadoTruco, assento: number, a: AcaoTruco): EstadoTruco | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (e.onze) {
    if (a.tipo !== 'onze') return `Decida se joga a ${regrasDe(e).especial!.nome.toLowerCase()}.`;
    if (assento !== e.vez) return 'Não é a sua vez.';
    if (!a.joga) return fecharMao({ ...e, onze: null }, 1 - e.onze.time, regrasDe(e).especial!.corre, `Correu da ${regrasDe(e).especial!.nome.toLowerCase()}`);
    return { ...e, onze: null, valor: regrasDe(e).especial!.vale, vez: e.inicio };
  }
  if (a.tipo === 'canto') return assento === vezTruco(e) ? cantar(e, assento, a.canto) : 'Não é a sua vez.';
  if (e.canto) {
    if (assento !== e.canto.responde || (a.tipo !== 'quero' && a.tipo !== 'naoQuero' && a.tipo !== 'boa')) return 'Responda ao canto.';
    return responderCanto(e, a.tipo);
  }
  if (a.tipo === 'pecoFlor') {
    if (!florAPedir(e, assento).includes(a.alvo)) return 'Agora não dá para pedir flor.';
    return { ...e, pedidosFlor: [...(e.pedidosFlor ?? []), { de: assento, alvo: a.alvo }] };
  }
  if (e.pedido) {
    if (assento !== e.pedido.responde) return 'Responda ao pedido.';
    const p = e.pedido;
    if (a.tipo === 'aceitar') return { ...e, valor: p.valor, pedido: null, ultimoPedido: timeDe(p.de), vez: p.volta };
    if (a.tipo === 'correr') return fecharMao({ ...e, pedido: null }, timeDe(p.de), e.valor, `Correu do ${nomePedido(e, p.valor).toLowerCase()}`);
    if (a.tipo === 'aumentar') {
      const prox = proximoValor(e, p.valor);
      if (!prox) return 'Não dá para aumentar mais.';
      // Aceitou o pedido e devolve maior: quem pediu antes responde.
      return { ...e, valor: p.valor, ultimoPedido: timeDe(p.de), pedido: { de: assento, valor: prox, responde: p.de, volta: p.volta } };
    }
    return 'Responda ao pedido.';
  }
  if (assento !== e.vez) return 'Não é a sua vez.';
  if (a.tipo === 'truco') {
    if (!podePedir(e, assento)) return 'Agora não dá para pedir.';
    const valor = proximoValor(e, e.valor)!;
    return { ...e, pedido: { de: assento, valor, responde: (assento + 1) % e.jogadores, volta: assento }, vez: (assento + 1) % e.jogadores };
  }
  if (a.tipo === 'baralho') {
    if (varianteDe(e) !== 'gauderio') return 'Jogada inválida.';
    // Antes da primeira carta e sem canto, o outro marca também o tento do envido ou, se tem flor, três por ela.
    const outro = 1 - timeDe(assento);
    const flores = e.maos.filter((_, s) => timeDe(s) === outro && semJogar(e, s) && temFlor(recebidas(e, s))).length;
    return fecharMao(e, outro, e.valor + (antesDaPrimeira(e, assento) ? 3 * flores || 1 : 0), 'Foi ao baralho');
  }
  if (a.tipo === 'cega') {
    const carta = e.ferro ? e.maos[assento][a.indice] : undefined;
    return carta ? porNaMesa(e, assento, carta) : 'Jogada inválida.';
  }
  if (a.tipo === 'jogar') {
    if (e.ferro) return 'Na mão de ferro, joga-se sem ver as cartas.';
    const mao = e.maos[assento];
    const i = mao.findIndex((c) => iguais(c, a.carta));
    if (i < 0) return 'Essa carta não está na sua mão.';
    if (a.coberta && !podeCobrir(e)) return varianteDe(e) === 'gauderio' ? 'No gaudério não se joga carta coberta.' : 'Na primeira rodada não dá para jogar coberta.';
    return porNaMesa(e, assento, mao[i], a.coberta);
  }
  return 'Jogada inválida.';
}

function porNaMesa(e: EstadoTruco, assento: number, carta: CartaTruco, coberta = false): EstadoTruco {
  const maos = e.maos.slice();
  maos[assento] = maos[assento].filter((c) => !iguais(c, carta));
  const mesa = [...e.mesa, { assento, carta, ...(coberta ? { coberta: true } : {}) }];
  const n = { ...e, maos, mesa };
  if (mesa.length === e.jogadores) return fecharRodada(n);
  return { ...n, vez: (assento + 1) % e.jogadores };
}

/** Quem pode agir agora. */
export const vezTruco = (e: Omit<EstadoTruco, 'maos'>) => (e.vencedor !== null ? null : e.canto ? e.canto.responde : e.pedido ? e.pedido.responde : e.vez);

export function jogadasTruco(e: EstadoTruco, assento: number): AcaoTruco[] {
  if (e.vencedor !== null || vezTruco(e) !== assento) return [];
  if (e.onze) return [{ tipo: 'onze', joga: true }, { tipo: 'onze', joga: false }];
  const cantos = cantosPossiveis(e, assento).map((canto) => ({ tipo: 'canto' as const, canto }));
  if (e.canto) return [...respostasCanto(e, assento).map((tipo) => ({ tipo })), ...cantos];
  const flores = florAPedir(e, assento).map((alvo) => ({ tipo: 'pecoFlor' as const, alvo }));
  if (e.pedido) return [...flores, { tipo: 'aceitar' }, { tipo: 'correr' }, ...(proximoValor(e, e.pedido.valor) ? [{ tipo: 'aumentar' as const }] : []), ...cantos];
  if (e.ferro) return e.maos[assento].map((_, indice) => ({ tipo: 'cega' as const, indice }));
  return [...cantos, ...flores, ...(varianteDe(e) === 'gauderio' ? [{ tipo: 'baralho' as const }] : []), ...e.maos[assento].map((carta) => ({ tipo: 'jogar' as const, carta })), ...(podeCobrir(e) ? e.maos[assento].map((carta) => ({ tipo: 'jogar' as const, carta, coberta: true })) : []), ...(podePedir(e, assento) ? [{ tipo: 'truco' as const }] : [])];
}

// --- Computador ---

export type NivelTruco = 'facil' | 'medio' | 'dificil';

/** Força média da mão de 0 a 1 (manilhas e 3 contam muito). */
function forcaDaMao(cartas: CartaTruco[], e: EstadoTruco): number {
  if (!cartas.length) return 0;
  // No gaudério a escala das cartas comuns começa mais alto: desconta para as mesmas decisões de truco.
  return cartas.reduce((s, c) => s + forca(c, e.manilha, e.variante) / 14, 0) / cartas.length - (varianteDe(e) === 'gauderio' ? 0.05 : 0);
}

/** Decisão do computador nos cantos do gaudério, só pelas próprias cartas; null: nada a cantar. */
function cantoDoComputador(e: EstadoTruco, assento: number, nivel: NivelTruco, r: number): AcaoTruco | null {
  const cartas = recebidas(e, assento), pode = cantosPossiveis(e, assento);
  if (pode.includes('flor')) return { tipo: 'canto', canto: 'flor' };
  const ruido = nivel === 'facil' ? (r - 0.5) * 8 : 0;
  if (!e.canto) {
    if (!pode.length) return null;
    const p = pontosEnvido(cartas) + ruido;
    if (p >= 32 && nivel === 'dificil') return { tipo: 'canto', canto: r < 0.5 ? 'real' : 'envido' };
    if (p >= (nivel === 'facil' ? 29 : 27)) return { tipo: 'canto', canto: 'envido' };
    // Blefe de vez em quando, que com o adversário fraco rende o tento da recusa.
    return nivel !== 'facil' && r > 0.96 ? { tipo: 'canto', canto: 'envido' } : null;
  }
  const { cantos } = e.canto, ultimo = cantos[cantos.length - 1];
  if (cantos[0] === 'flor') {
    const respostas = respostasCanto(e, assento);
    if (!respostas.includes('quero')) return { tipo: 'boa' };
    const p = pontosFlor(cartas) + ruido;
    if (e.canto.mostrada) return p >= 34 && nivel !== 'facil' ? { tipo: 'canto', canto: 'contraflor' } : { tipo: 'quero' };
    // Com flor fraca, às vezes esconde: perde um tento a menos, mas arrisca o "peço flor".
    if (ultimo === 'flor' && p < 24 && nivel !== 'facil' && r > 0.6) return { tipo: 'boa' };
    if (ultimo === 'flor') return p >= 34 && nivel !== 'facil' ? { tipo: 'canto', canto: 'contraflor' } : p >= 24 ? { tipo: 'quero' } : { tipo: 'naoQuero' };
    // Na testa, recusar o resto depois da contraflor custa os mesmos seis tentos.
    if (ultimo === 'resto' && testa(e) && cantos.includes('contraflor')) return { tipo: 'quero' };
    return { tipo: p >= (ultimo === 'resto' ? 35 : 30) ? 'quero' : 'naoQuero' };
  }
  const p = pontosEnvido(cartas) + ruido;
  if (nivel !== 'facil' && p >= 31 && pode.includes('real') && !cantos.includes('real')) return { tipo: 'canto', canto: 'real' };
  if (nivel === 'dificil' && p >= 33 && pode.includes('falta')) return { tipo: 'canto', canto: 'falta' };
  const minimo = ultimo === 'falta' ? (testa(e) ? 30 : 31) : ultimo === 'real' ? 28 : cantos.length > 1 ? 28 : 26;
  return { tipo: p >= minimo ? 'quero' : 'naoQuero' };
}

/** Jogada do computador. `r` é um número de 0 a 1 (sorteio do blefe). */
export function jogadaTruco(e: EstadoTruco, assento: number, nivel: NivelTruco, r: number): AcaoTruco {
  const meu = timeDe(assento);
  const mao = e.maos[assento];
  if (e.ferro) return { tipo: 'cega', indice: Math.floor(r * mao.length) % mao.length };
  const canto = cantoDoComputador(e, assento, nivel, r);
  if (canto) return canto;
  // Peço flor: só com indício, isto é, o adversário já mostrou duas cartas do mesmo naipe e nenhuma de outro.
  const suspeito = nivel === 'facil' ? undefined : florAPedir(e, assento).find((s) => { const vistas = [...e.jogadas.flat(), ...e.mesa].filter((j) => j.assento === s); return vistas.length >= 2 && vistas.every((j) => j.carta.n === vistas[0].carta.n); });
  if (suspeito !== undefined && r < 0.5) return { tipo: 'pecoFlor', alvo: suspeito };
  const f = forcaDaMao(mao, e);
  // Rodadas já ganhas pelo meu time (pesa nas decisões de truco).
  const ganhas = e.rodadas.filter((t) => t === meu).length - e.rodadas.filter((t) => t === 1 - meu).length;
  const confianca = f + ganhas * 0.25 + (nivel === 'facil' ? (r - 0.5) * 0.4 : 0);
  if (e.onze) return { tipo: 'onze', joga: confianca > (nivel === 'dificil' ? 0.5 : 0.42) };
  if (e.pedido) {
    if (confianca > 0.78 && proximoValor(e, e.pedido.valor) && nivel !== 'facil') return { tipo: 'aumentar' };
    const degrau = degrauDe(e, e.pedido.valor);
    const limite = degrau >= 3 ? 0.62 : degrau === 2 ? 0.55 : 0.45;
    return confianca > limite || (nivel === 'facil' && r < 0.3) ? { tipo: 'aceitar' } : { tipo: 'correr' };
  }
  // Pede truco com mão boa ou, às vezes, blefando.
  if (podePedir(e, assento)) {
    const blefe = nivel === 'dificil' ? 0.12 : nivel === 'medio' ? 0.07 : 0.03;
    if ((confianca > 0.72 && e.mesa.length > 0) || confianca > 0.85 || r < blefe) return { tipo: 'truco' };
  }
  const fs = mao.map((c) => forca(c, e.manilha, e.variante));
  const ordem = mao.map((c, i) => ({ c, f: fs[i] })).sort((a, b) => a.f - b.f);
  if (nivel === 'facil' && r < 0.35) return { tipo: 'jogar', carta: mao[Math.floor(r * 100) % mao.length] };
  if (!e.mesa.length) {
    // Começando: na primeira, a do meio (guarda a melhor); depois, a melhor.
    const c = e.rodadas.length === 0 && ordem.length === 3 ? ordem[1].c : ordem[ordem.length - 1].c;
    return { tipo: 'jogar', carta: c };
  }
  const fMesa = e.mesa.map((j) => forcaJogada(j, e.manilha, e.variante));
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

/** O que um jogador vê: as próprias cartas (menos na mão de ferro) e, na mão de onze, as do parceiro; dos outros, só quantas são. */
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
    maos: e.maos.map((m, i) => ((i === assento && !e.ferro) || (e.onze?.time === meu && timeDe(i) === meu) || e.vencedor !== null ? m : m.length)),
  };
}
