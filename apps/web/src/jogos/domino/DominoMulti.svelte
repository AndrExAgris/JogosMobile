<script lang="ts">
  /** Dominó em rede: a mesma mesa do jogo local, vista do assento de cada aparelho. */
  import type { AcaoDomino, EstadoDomino, VisaoDomino } from '@ja/nucleo-tabuleiro/domino';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import MesaDomino from './MesaDomino.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoDomino, VisaoDomino, AcaoDomino> = $props();
</script>

<MesaDomino e={visao} eu={assento} {nomes} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
