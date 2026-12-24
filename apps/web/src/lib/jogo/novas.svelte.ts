import { untrack } from 'svelte';

/**
 * Cartas (ou pedras) que acabaram de entrar na mão, para destacar: a mão fica em ordem, e sem isto não dá para
 * ver qual foi a comprada. `chaves` são os nomes das cartas; repetidas contam uma a uma. Só vale quando as
 * antigas continuam na mão (uma mão nova inteira não acende tudo). Some quando a mão muda de novo.
 */
export function chegaram(antes: string[], agora: string[]): Set<number> {
  const sobra = new Map<string, number>();
  for (const k of antes) sobra.set(k, (sobra.get(k) ?? 0) + 1);
  const novas = new Set<number>();
  agora.forEach((k, i) => {
    const n = sobra.get(k) ?? 0;
    if (n) sobra.set(k, n - 1); else novas.add(i);
  });
  const todasFicaram = [...sobra.values()].every((n) => n === 0);
  return antes.length && todasFicaram ? novas : new Set();
}

export function usarNovas(chaves: () => string[]): { tem: (i: number) => boolean } {
  let novas = $state<Set<number>>(new Set());
  let antes: string[] = [];
  let ultima = '';
  $effect(() => {
    const agora = chaves();
    const texto = agora.join('|');
    if (texto === ultima) return;
    ultima = texto;
    untrack(() => { novas = chegaram(antes, agora); });
    antes = agora;
  });
  return { tem: (i) => novas.has(i) };
}
