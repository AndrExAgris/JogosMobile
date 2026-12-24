<script lang="ts">
  /** Fundação: a carta de cima, com a anterior por baixo (aparece enquanto a nova chega ou sai). */
  import { NAIPES, type Carta as TipoCarta } from '@ja/nucleo-cartas/baralho';
  import { artePadrao } from '../../lib/cartas/artes.ts';
  import Carta from './Carta.svelte';
  import { idCarta } from './mesa.svelte.ts';

  interface Props { cartas: TipoCarta[]; i: number; selecionada?: boolean; dica?: boolean; aoTocar: () => void }
  let { cartas, i, selecionada = false, dica = false, aoTocar }: Props = $props();
  const topo = $derived(cartas[cartas.length - 1]);
  const baixo = $derived(cartas[cartas.length - 2]);
  const lugar = $derived(JSON.stringify({ tipo: 'fundacao', i }));
</script>

<div class="ja-base" data-para={lugar} data-dica={dica || undefined}>
  {#if baixo}<span class="ja-carta" aria-hidden="true"><img class="ja-carta-arte" src={artePadrao(baixo.n, baixo.v)} alt="" draggable="false" /></span>
  {:else}<Carta vazia={NAIPES[i]} rotulo="Fundação vazia" {aoTocar} />{/if}
  {#if topo}
    {#key idCarta(topo)}<div class="ja-na-pilha" style="top:0" data-carta={idCarta(topo)} data-de={lugar}><Carta carta={topo} {selecionada} {aoTocar} /></div>{/key}
  {/if}
</div>
