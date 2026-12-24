/* Baralho francês: naipes 0 ♠, 1 ♥, 2 ♦, 3 ♣; valores 1 (Ás) a 13 (Rei). */
import { criarAleatorio } from '@ja/contrato';

/** `id` separa cartas iguais de dois baralhos (partidas salvas antes de 24/12/2026 não têm). */
export interface Carta { n: number; v: number; aberta: boolean; id?: number }

export const NAIPES = ['♠', '♥', '♦', '♣'];
const NOMES_NAIPE = ['espadas', 'copas', 'ouros', 'paus'];
export const VALORES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const NOMES_VALOR = ['', 'ás', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'valete', 'dama', 'rei'];
export const vermelha = (c: Carta) => c.n === 1 || c.n === 2;
export const nomeCarta = (c: Carta) => (c.aberta ? `${NOMES_VALOR[c.v]} de ${NOMES_NAIPE[c.n]}` : 'carta virada');

/** Um ou mais baralhos embaralhados; `naipes` limita os naipes (Spider). */
export function baralho(semente: string, baralhos = 1, naipes: number[] = [0, 1, 2, 3]): Carta[] {
  const cartas: Carta[] = [];
  const porNaipe = (52 * baralhos) / naipes.length / 13;
  for (const n of naipes) for (let k = 0; k < porNaipe; k++) for (let v = 1; v <= 13; v++) cartas.push({ n, v, aberta: false, id: cartas.length });
  return criarAleatorio(semente).embaralhar(cartas);
}

/** Ordem para procurar a fundação: primeiro a casa marcada com o naipe da carta (qualquer uma vazia serve). */
export const ordemFundacoes = (naipe = 0) => [naipe, ...[0, 1, 2, 3].filter((i) => i !== naipe)];

export const abrir = (c: Carta): Carta => ({ ...c, aberta: true });
