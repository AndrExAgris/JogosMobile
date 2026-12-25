/**
 * Tabuleiro de cada jogo multiplayer: componente que recebe o estado, a visão do próprio
 * assento e `agir`, e desenha só o jogo (a casca da partida cuida de jogadores, pausa e fim).
 */
import type { Component } from 'svelte';

export interface PropsTabuleiro<E = unknown, V = unknown, A = unknown> {
  estado: E;
  visao: V;
  /** Assento deste aparelho (-1 se só assiste). */
  assento: number;
  minhaVez: boolean;
  /** Manda a ação ao host; devolve o motivo, se a lógica local já sabe que é inválida. */
  agir: (acao: A) => string | null;
  /** A partida acabou (tabuleiro só para ver). */
  terminou: boolean;
  /** Apelido de cada assento ("Você" no próprio). */
  nomes: string[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Carregar = () => Promise<{ default: Component<PropsTabuleiro<any, any, any>> }>;

export const TABULEIROS: Record<string, Carregar> = {
  quatro: () => import('../../jogos/quatro/QuatroMulti.svelte'),
  trilha: () => import('../../jogos/trilha/TrilhaMulti.svelte'),
  xadrez: () => import('../../jogos/xadrez/XadrezMulti.svelte'),
  naval: () => import('../../jogos/naval/NavalMulti.svelte'),
  damas: () => import('../../jogos/damas/DamasMulti.svelte'),
  reversi: () => import('../../jogos/reversi/ReversiMulti.svelte'),
  go: () => import('../../jogos/go/GoMulti.svelte'),
  ur: () => import('../../jogos/ur/UrMulti.svelte'),
  mentiroso: () => import('../../jogos/dados/MentirosoMulti.svelte'),
  general: () => import('../../jogos/dados/GeneralMulti.svelte'),
  quiz: () => import('../../jogos/conhecimento/QuizMulti.svelte'),
  impostor: () => import('../../jogos/grupo/ImpostorMulti.svelte'),
  truco: () => import('../../jogos/cartas/truco/TrucoMulti.svelte'),
  poquer: () => import('../../jogos/cartas/poquer/PoquerMulti.svelte'),
  'poquer-fechado': () => import('../../jogos/cartas/fechado/FechadoMulti.svelte'),
  ludo: () => import('../../jogos/ludo/LudoMulti.svelte'),
  mancala: () => import('../../jogos/mancala/MancalaMulti.svelte'),
  velha: () => import('../../jogos/velha/VelhaMulti.svelte'),
  pontinhos: () => import('../../jogos/pontinhos/PontinhosMulti.svelte'),
  domino: () => import('../../jogos/domino/DominoMulti.svelte'),
  mahjong: () => import('../../jogos/cartas/mahjong/MahjongMulti.svelte'),
  gamao: () => import('../../jogos/gamao/GamaoMulti.svelte'),
  pife: () => import('../../jogos/cartas/pife/PifeMulti.svelte'),
  canastra: () => import('../../jogos/cartas/canastra/CanastraMulti.svelte'),
  termometro: () => import('../../jogos/escala/EscalaMulti.svelte'),
  'dois-eixos': () => import('../../jogos/escala/EscalaMulti.svelte'),
  'pistas-cor': () => import('../../jogos/cores/CoresMulti.svelte'),
  de1a10: () => import('../../jogos/de1a10/De1a10Multi.svelte'),
  'cidade-dorme': () => import('../../jogos/cidade/CidadeMulti.svelte'),
};

/** Ícone de cada jogo (o mesmo do catálogo). */
import { acharJogo as acharNoCatalogo } from '../../jogos/registro.ts';
/** Jogos da sala com id diferente do catálogo. */
const NO_CATALOGO: Record<string, string> = { quiz: 'perguntas' };
/** Jogos que só existem no multiplayer (fora do catálogo de jogos). */
const SO_MULTI: Record<string, { id: string; nome: string; icone: string }> = {
  de1a10: { id: 'de1a10', nome: 'De 1 a 10', icone: 'sort-ascending-numbers' },
  'cidade-dorme': { id: 'cidade-dorme', nome: 'Cidade Dorme', icone: 'moon' },
};
export const acharJogo = (id: string) => acharNoCatalogo(NO_CATALOGO[id] ?? id) ?? SO_MULTI[id];
