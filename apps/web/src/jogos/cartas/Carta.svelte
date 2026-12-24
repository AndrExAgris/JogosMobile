<script lang="ts">
  /** Carta do baralho padrão, com a arte do Assistente de Tabuleiro (o índice grande aparece nas mesas estreitas). */
  import { NAIPES, VALORES, nomeCarta, vermelha, type Carta } from '@ja/nucleo-cartas/baralho';
  import { arteCoringa, artePadrao, versoPadrao } from '../../lib/cartas/artes.ts';

  interface Props {
    carta?: Carta | null;
    selecionada?: boolean;
    livre?: boolean;
    vazia?: string;
    /** Acesa pela dica. */
    dica?: boolean;
    aoTocar?: () => void;
    rotulo?: string;
  }
  let { carta, selecionada = false, livre = true, vazia = '', dica = false, aoTocar, rotulo }: Props = $props();
</script>

{#if carta}
  <button
    type="button"
    class="ja-carta"
    data-aberta={carta.aberta || undefined}
    data-vermelha={(carta.aberta && vermelha(carta)) || undefined}
    data-selecionada={selecionada || undefined}
    data-bloqueada={(!livre && carta.aberta) || undefined}
    data-dica={dica || undefined}
    aria-label={rotulo ?? (carta.v === 0 && carta.aberta ? 'curinga' : nomeCarta(carta))}
    onclick={aoTocar}
  >
    <img class="ja-carta-arte" src={!carta.aberta ? versoPadrao() : carta.v === 0 ? arteCoringa(carta.n === 1) : artePadrao(carta.n, carta.v)} alt="" draggable="false" />
    {#if carta.aberta && carta.v > 0}<span class="ja-carta-indice" aria-hidden="true">{VALORES[carta.v]}<span>{NAIPES[carta.n]}</span></span>{/if}
  </button>
{:else}
  <button type="button" class="ja-carta ja-carta-vazia" data-dica={dica || undefined} aria-label={rotulo ?? 'Espaço vazio'} onclick={aoTocar}>{vazia}</button>
{/if}
