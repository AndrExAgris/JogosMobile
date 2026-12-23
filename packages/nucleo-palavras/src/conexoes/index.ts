/*
 * Conexões (13/12/2026): 16 palavras, 4 grupos escondidos de 4. Seleciona 4 e envia; acertou, o grupo sai
 * com a cor; errou, perde uma das 4 tentativas ("Falta uma" quando 3 das 4 são do mesmo grupo).
 * Quebra-cabeças gerados no computador por tools/dados/conexoes.mjs, todos com solução única e (desde
 * 22/12/2026) com um par de categorias parecidas, em que palavras de uma caberiam na outra.
 */
import type { Aleatorio } from '@ja/contrato';
import banco from '../../../../data/conexoes/quebra-cabecas.json';

export interface Grupo { nome: string; cor: number; palavras: string[] }
export const QUEBRA_CABECAS: Grupo[][] = banco as Grupo[][];
export const TENTATIVAS = 4;

export interface EstadoConexoes {
  indice: number;
  grupos: Grupo[];
  /** Palavras ainda na mesa, na ordem mostrada. */
  mesa: string[];
  /** Cores dos grupos já achados, na ordem em que foram achados. */
  achados: number[];
  erros: number;
  /** Palpites já enviados (palavras em ordem alfabética, unidas por "|"), para não repetir. */
  palpites: string[];
}

export function novoConexoes(a: Aleatorio, indice: number): EstadoConexoes {
  const grupos = QUEBRA_CABECAS[indice];
  return { indice, grupos, mesa: a.embaralhar(grupos.flatMap((g) => g.palavras)), achados: [], erros: 0, palpites: [] };
}

export type Resposta = 'certo' | 'falta-uma' | 'errado' | 'repetido' | 'invalido';

export function enviar(e: EstadoConexoes, sel: string[]): { estado: EstadoConexoes; resposta: Resposta; cor?: number } {
  if (sel.length !== 4 || new Set(sel).size !== 4 || !sel.every((w) => e.mesa.includes(w)) || terminou(e)) return { estado: e, resposta: 'invalido' };
  const chave = [...sel].sort().join('|');
  if (e.palpites.includes(chave)) return { estado: e, resposta: 'repetido' };
  const palpites = [...e.palpites, chave];
  const restantes = e.grupos.filter((g) => !e.achados.includes(g.cor));
  const certo = restantes.find((g) => sel.every((w) => g.palavras.includes(w)));
  if (certo) {
    return { estado: { ...e, palpites, achados: [...e.achados, certo.cor], mesa: e.mesa.filter((w) => !sel.includes(w)) }, resposta: 'certo', cor: certo.cor };
  }
  const quase = restantes.some((g) => sel.filter((w) => g.palavras.includes(w)).length === 3);
  return { estado: { ...e, palpites, erros: e.erros + 1 }, resposta: quase ? 'falta-uma' : 'errado' };
}

export const venceu = (e: EstadoConexoes) => e.achados.length === e.grupos.length;
export const perdeu = (e: EstadoConexoes) => e.erros >= TENTATIVAS;
export const terminou = (e: EstadoConexoes) => venceu(e) || perdeu(e);
