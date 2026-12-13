/*
 * Jogos em grupo, presenciais, com um celular só: o app só sorteia (sem placar).
 *  - Stop: lista de categorias (das mais usadas às menos) e sorteio de letra com letras excluídas.
 *  - Impostor: todos recebem a mesma palavra, menos o impostor, que recebe uma parecida.
 *  - Mímica e Desenho: sorteia o que representar, no modo escolhido.
 * Listas próprias do projeto, em data/grupo.
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';
import stop from '../../../../data/grupo/stop.json';
import impostor from '../../../../data/grupo/impostor.json';
import mimica from '../../../../data/grupo/mimica.json';

// --- Stop ---
export interface GrupoStop { nome: string; itens: string[] }
export const CATEGORIAS_STOP = stop as GrupoStop[];
export const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/** Letras difíceis que costumam ficar de fora. */
export const EXCLUIDAS_PADRAO = ['K', 'W', 'Y', 'X', 'Q'];

/**
 * Sorteia uma letra fora das excluídas, evitando as que já saíram (quando todas já saíram, recomeça).
 * Devolve null se todas estiverem excluídas.
 */
export function sortearLetra(excluidas: string[], saidas: string[], a: Aleatorio): string | null {
  const fora = new Set(excluidas);
  const possiveis = ALFABETO.filter((l) => !fora.has(l));
  if (!possiveis.length) return null;
  const ja = new Set(saidas);
  const novas = possiveis.filter((l) => !ja.has(l));
  const lista = novas.length ? novas : possiveis;
  return lista[a.inteiro(lista.length)];
}

// --- Impostor ---
export interface TemaImpostor { id: string; nome: string; icone: string; pares: [string, string][] }
export const TEMAS_IMPOSTOR = impostor as TemaImpostor[];

export interface RodadaImpostor {
  /** Palavra de cada jogador (índice 0 = jogador 1). */
  palavras: string[];
  principal: string;
  parecida: string;
  impostores: number[];
  /** Quem começa a falar (nunca um impostor). */
  comeca: number;
  tema: string;
}

/** Monta a rodada: um par do tema (ou de qualquer tema, com 'todos'), sorteando qual palavra é a do grupo. */
export function rodadaImpostor(jogadores: number, tema: string, nImpostores: number, semente: string, usados: string[] = []): RodadaImpostor {
  const a = criarAleatorio(semente);
  const temas = tema === 'todos' ? TEMAS_IMPOSTOR : TEMAS_IMPOSTOR.filter((t) => t.id === tema);
  const todos = temas.flatMap((t) => t.pares.map((p) => ({ p, t: t.nome })));
  const ja = new Set(usados);
  const livres = todos.filter((x) => !ja.has(x.p.join('/')));
  const { p, t } = (livres.length ? livres : todos)[a.inteiro((livres.length ? livres : todos).length)];
  // Os dois lados do par servem como palavra do grupo.
  const [principal, parecida] = a.real() < 0.5 ? [p[0], p[1]] : [p[1], p[0]];
  const n = Math.max(1, Math.min(nImpostores, jogadores - 2));
  const impostores = a.embaralhar([...Array(jogadores).keys()]).slice(0, n).sort((x, y) => x - y);
  const outros = [...Array(jogadores).keys()].filter((i) => !impostores.includes(i));
  return {
    palavras: [...Array(jogadores).keys()].map((i) => (impostores.includes(i) ? parecida : principal)),
    principal, parecida, impostores, comeca: outros[a.inteiro(outros.length)], tema: t,
  };
}

// --- Mímica e Desenho ---
export interface ModoMimica { id: string; nome: string; icone: string; descricao: string }
export interface CategoriaMimica { nome: string; modos: string[]; itens: string[] }
export const MODOS_MIMICA = mimica.modos as ModoMimica[];
export const CATEGORIAS_MIMICA = mimica.categorias as CategoriaMimica[];

/** Sorteia o que representar. Com modo 'sortear', o modo também é sorteado. Evita repetir as já usadas. */
export function sortearMimica(modo: string, semente: string, usadas: string[] = []): { modo: string; categoria: string; palavra: string } {
  const a = criarAleatorio(semente);
  const m = modo === 'sortear' ? MODOS_MIMICA[a.inteiro(MODOS_MIMICA.length)].id : modo;
  const ja = new Set(usadas);
  const todas = CATEGORIAS_MIMICA.filter((c) => c.modos.includes(m)).flatMap((c) => c.itens.map((palavra) => ({ categoria: c.nome, palavra })));
  const livres = todas.filter((x) => !ja.has(x.palavra));
  const lista = livres.length ? livres : todas;
  return { modo: m, ...lista[a.inteiro(lista.length)] };
}

import de1a10 from '../../../../data/grupo/de1a10.json';
/** Sugestões de pergunta do De 1 a 10 (o mestre pode inventar a própria). */
export const PERGUNTAS_DE1A10: string[] = de1a10;
