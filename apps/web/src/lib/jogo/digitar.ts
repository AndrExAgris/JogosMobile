/*
 * Linha de casas em que se escreve um caractere por vez, em qualquer ordem (Termo e Código da Cor).
 * `atual` tem sempre o tamanho da linha (espaço é casa vazia) e `cursor` é a casa da próxima tecla
 * (igual ao tamanho quando a linha está cheia).
 */
export interface Linha { atual: string; cursor: number }

/** Linha depois da tecla ('apagar' ou um caractere), ou null se nada muda. */
export function digitar(atual: string, cursor: number, tecla: string): Linha | null {
  const c = atual.split('');
  if (tecla === 'apagar') {
    if (cursor >= c.length || c[cursor] === ' ') cursor--;
    if (cursor < 0) return null;
    c[cursor] = ' ';
    return { atual: c.join(''), cursor };
  }
  if (cursor >= c.length) return null;
  c[cursor] = tecla;
  // A próxima vazia: primeiro as da frente, depois as que ficaram para trás.
  const vazias = c.map((x, i) => (x === ' ' ? i : -1)).filter((i) => i >= 0);
  return { atual: c.join(''), cursor: vazias.find((i) => i > cursor) ?? vazias[0] ?? c.length };
}
