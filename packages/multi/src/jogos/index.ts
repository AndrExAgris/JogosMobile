/* Jogos multiplayer registrados. Jogo novo: implementar `JogoMulti` e pôr aqui. */
import type { QualquerJogo } from '../contrato.ts';
import { quatroMulti } from './quatro.ts';

export { quatroMulti };
export type { AcaoQuatro } from './quatro.ts';

export const JOGOS_MULTI: Record<string, QualquerJogo> = Object.fromEntries([quatroMulti].map((j) => [j.id, j]));
