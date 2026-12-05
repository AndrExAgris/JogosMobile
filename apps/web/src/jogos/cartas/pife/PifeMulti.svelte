<script lang="ts">
  /** Pife em rede: a mesma mesa do jogo local, vista do assento de cada aparelho. */
  import type { AcaoPife, EstadoPife, VisaoPife } from '@ja/nucleo-cartas/pife';
  import type { PropsTabuleiro } from '../../../lib/multi/tabuleiros.ts';
  import MesaPife from './MesaPife.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoPife, VisaoPife, AcaoPife> = $props();
</script>

<MesaPife e={visao} eu={assento} {nomes} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
