<script lang="ts">
  /** Pontinhos no multiplayer (mesma grade do jogo local). */
  import type { EstadoPontinhos } from '@ja/nucleo-tabuleiro/pontinhos';
  import type { AcaoPontinhos } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import TabuleiroPontinhos from './TabuleiroPontinhos.svelte';

  let { estado, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoPontinhos, EstadoPontinhos, AcaoPontinhos> = $props();
  const iniciais = $derived(nomes.map((n) => n.trim().charAt(0).toUpperCase() || '?'));
</script>

<Status texto={terminou ? `${estado.pontos[0]} × ${estado.pontos[1]} caixas` : `${nomes[0]} ${estado.pontos[0]} × ${estado.pontos[1]} ${nomes[1]}. ${minhaVez ? 'Sua vez.' : 'Vez do outro.'}`} />
<TabuleiroPontinhos e={estado} ativo={minhaVez && !terminou} aoTocar={(r) => agir({ r })} {iniciais} />
