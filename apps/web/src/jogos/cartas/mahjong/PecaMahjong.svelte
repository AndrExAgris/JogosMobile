<script lang="ts">
  /** Uma peça de Mahjong: corpo desenhado no CSS e a face do conjunto CC0. `tipo` < 0: peça virada. */
  import { artePeca, nomePeca } from '../../../lib/mahjong/pecas.ts';
  let { tipo, tamanho = 'normal' }: { tipo: number; tamanho?: 'mini' | 'pequena' | 'normal' } = $props();
</script>

<span class="ja-mj-peca" data-tamanho={tamanho} data-virada={tipo < 0 || undefined} title={tipo >= 0 ? nomePeca(tipo) : undefined}>
  {#if tipo >= 0}<img src={artePeca(tipo)} alt={nomePeca(tipo)} draggable="false" />{/if}
</span>
