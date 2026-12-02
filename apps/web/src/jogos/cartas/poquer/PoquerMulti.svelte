<script lang="ts">
  /** Pôquer em rede: a mesma mesa do jogo local, vista do assento de cada aparelho. */
  import type { AcaoPoquer, EstadoPoquer, VisaoPoquer } from '@ja/nucleo-cartas/poquer';
  import type { PropsTabuleiro } from '../../../lib/multi/tabuleiros.ts';
  import MesaPoquer from './MesaPoquer.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoPoquer, VisaoPoquer, AcaoPoquer> = $props();
</script>

<MesaPoquer e={visao} eu={assento} {nomes} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
