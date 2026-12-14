<script lang="ts">
  /** Carta do baralho espanhol (arte de gjenkins20, CC BY-SA 3.0); sem carta, mostra o verso. */
  import { NAIPES_TRUCO, NOME_NAIPE_TRUCO, type CartaTruco } from '@ja/nucleo-cartas/truco';
  import { arteEspanhol, versoEspanhol } from '../../../lib/cartas/artes.ts';

  interface Props { carta?: CartaTruco | null; aoTocar?: () => void; desabilitada?: boolean; destaque?: boolean; apagada?: boolean; rotulo?: string }
  let { carta = null, aoTocar, desabilitada = false, destaque = false, apagada = false, rotulo }: Props = $props();
  const nome = $derived(rotulo ?? (carta ? `${carta.v === 1 ? 'Ás' : carta.v} de ${NOME_NAIPE_TRUCO[carta.n]}` : 'Carta virada'));
</script>

{#if aoTocar}
  <button type="button" class="ja-carta ja-carta-esp" data-destaque={destaque || undefined} data-apagada={apagada || undefined} disabled={desabilitada} aria-label={nome} onclick={aoTocar}>
    <img class="ja-carta-arte" src={carta ? arteEspanhol(NAIPES_TRUCO.indexOf(carta.n), carta.v) : versoEspanhol()} alt="" draggable="false" />
  </button>
{:else}
  <span class="ja-carta ja-carta-esp" data-destaque={destaque || undefined} data-apagada={apagada || undefined} role="img" aria-label={nome}>
    <img class="ja-carta-arte" src={carta ? arteEspanhol(NAIPES_TRUCO.indexOf(carta.n), carta.v) : versoEspanhol()} alt="" draggable="false" />
  </span>
{/if}
