<script lang="ts">
  /** Truco em rede: a mesma mesa do jogo local, vista do assento de cada aparelho. */
  import type { AcaoTruco, EstadoTruco, VisaoTruco } from '@ja/nucleo-cartas/truco';
  import type { PropsTabuleiro } from '../../../lib/multi/tabuleiros.ts';
  import MesaTruco from './MesaTruco.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoTruco, VisaoTruco, AcaoTruco> = $props();
</script>

<MesaTruco e={visao} eu={assento} {nomes} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
