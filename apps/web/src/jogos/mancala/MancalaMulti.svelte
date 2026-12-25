<script lang="ts">
  /** Tabuleiro da Mancala no multiplayer: a fileira de quem usa este aparelho fica embaixo. */
  import type { EstadoMancala } from '@ja/nucleo-tabuleiro/mancala';
  import type { AcaoMancala } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import TabuleiroMancala from './TabuleiroMancala.svelte';

  let { estado, assento, minhaVez, agir, nomes }: PropsTabuleiro<EstadoMancala, EstadoMancala, AcaoMancala> = $props();
</script>

<TabuleiroMancala {estado} embaixo={assento === 1 ? 1 : 0} podeJogar={minhaVez} aoJogar={(casa) => agir({ casa })} {nomes} />
