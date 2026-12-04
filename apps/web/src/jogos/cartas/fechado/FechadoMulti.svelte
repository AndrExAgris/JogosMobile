<script lang="ts">
  /** Pôquer Fechado em rede: a mesma mesa do jogo local, vista do assento de cada aparelho. */
  import type { AcaoFechado, EstadoFechado, VisaoFechado } from '@ja/nucleo-cartas/poquer-fechado';
  import type { PropsTabuleiro } from '../../../lib/multi/tabuleiros.ts';
  import MesaFechado from './MesaFechado.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoFechado, VisaoFechado, AcaoFechado> = $props();
</script>

<MesaFechado e={visao} eu={assento} {nomes} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
