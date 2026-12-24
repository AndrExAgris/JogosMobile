/*
 * Partida guardada dos jogos em grupo no mesmo aparelho, que têm tela própria e não usam a `Sessao`
 * (24/12/2026). Antes, sair da tela ou o Android fechar o app no meio da noite de jogos apagava tudo.
 * Chamar na criação do componente; `agora` devolve o que guardar, ou null fora de uma partida.
 */
import { onMount, untrack } from 'svelte';
import { apagarPartida, lerPartida, salvarPartida } from './partida.ts';

export function guardarPartida<T extends object>(id: string, agora: () => T | null, retomar: (g: T) => void) {
  let guardada = $state.raw<T | null>(null);
  let lida = $state(false);
  let tinha = false;
  onMount(() => { lerPartida<T>(id).then((g) => { guardada = g ?? null; }).catch(() => {}).finally(() => { lida = true; }); });
  $effect(() => {
    const g = agora();
    if (!lida) return;
    if (g) { tinha = true; void salvarPartida(id, g).catch(() => {}); return; }
    // Saiu da partida (acabou ou a pessoa pediu outra): só então a guardada some.
    if (tinha) { tinha = false; untrack(() => (guardada = null)); void apagarPartida(id).catch(() => {}); }
  });
  return {
    /** Para o PreJogo: continua a partida guardada, se houver. */
    get continuar(): (() => void) | undefined {
      const g = guardada;
      return g ? () => retomar(structuredClone(g)) : undefined;
    },
  };
}
