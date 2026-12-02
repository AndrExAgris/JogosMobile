/* Jogos multiplayer registrados. Jogo novo: implementar `JogoMulti` e pôr aqui. */
import type { QualquerJogo } from '../contrato.ts';
import { navalMulti } from './naval.ts';
import { quatroMulti } from './quatro.ts';
import { trilhaMulti } from './trilha.ts';
import { xadrezMulti } from './xadrez.ts';

export { navalMulti, quatroMulti, trilhaMulti, xadrezMulti };
export type { AcaoQuatro } from './quatro.ts';
export type { AcaoTrilha, EstadoTrilhaMulti } from './trilha.ts';
export type { AcaoXadrez } from './xadrez.ts';
export type { AcaoNaval, EstadoNavalMulti, VisaoNaval } from './naval.ts';
export { frotaValida } from './naval.ts';

export const JOGOS_MULTI: Record<string, QualquerJogo> = Object.fromEntries([trilhaMulti, xadrezMulti, quatroMulti, navalMulti].map((j) => [j.id, j]));
