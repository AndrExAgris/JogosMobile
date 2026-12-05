<script lang="ts">
  /** Canastra em rede (4, em duplas): a mesma mesa do jogo local, vista do assento de cada aparelho. */
  import type { AcaoCanastra, EstadoCanastra, VisaoCanastra } from '@ja/nucleo-cartas/canastra';
  import type { PropsTabuleiro } from '../../../lib/multi/tabuleiros.ts';
  import MesaCanastra from './MesaCanastra.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoCanastra, VisaoCanastra, AcaoCanastra> = $props();
</script>

<MesaCanastra e={visao} eu={assento} {nomes} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
