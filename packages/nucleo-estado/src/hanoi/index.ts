/*
 * Torre de Hanói: discos de tamanhos diferentes empilhados numa das três hastes, do maior (embaixo)
 * para o menor. Move-se um disco por vez, sempre o de cima, e nunca um disco maior sobre um menor.
 * Termina quando a torre inteira está em outra haste. O mínimo de movimentos é 2^n − 1.
 */

/** Cada haste de baixo para cima; o disco é o tamanho (1 é o menor). */
export type Hastes = number[][];

export interface EstadoHanoi {
  hastes: Hastes;
  movimentos: number;
}

export function novaHanoi(discos: number): EstadoHanoi {
  return { hastes: [Array.from({ length: discos }, (_, i) => discos - i), [], []], movimentos: 0 };
}

export const minimoHanoi = (discos: number) => 2 ** discos - 1;
export const topo = (h: number[]) => h[h.length - 1] ?? 0;

export function podeMover(e: EstadoHanoi, de: number, para: number): boolean {
  if (de === para) return false;
  const d = topo(e.hastes[de]);
  if (!d) return false;
  const alvo = topo(e.hastes[para]);
  return !alvo || alvo > d;
}

/** Move o disco de cima (imutável). Movimento inválido devolve o mesmo estado. */
export function moverHanoi(e: EstadoHanoi, de: number, para: number): EstadoHanoi {
  if (!podeMover(e, de, para)) return e;
  const hastes = e.hastes.map((h) => h.slice());
  hastes[para].push(hastes[de].pop()!);
  return { hastes, movimentos: e.movimentos + 1 };
}

/** A torre inteira saiu da primeira haste e está numa das outras. */
export function resolvidaHanoi(e: EstadoHanoi): boolean {
  const n = e.hastes.reduce((t, h) => t + h.length, 0);
  return e.hastes[0].length === 0 && (e.hastes[1].length === n || e.hastes[2].length === n);
}

/** Solução mínima a partir do começo (para os testes e para uma dica futura). */
export function solucaoHanoi(discos: number, de = 0, para = 2, via = 1): [number, number][] {
  if (discos === 0) return [];
  return [...solucaoHanoi(discos - 1, de, via, para), [de, para], ...solucaoHanoi(discos - 1, via, para, de)];
}
