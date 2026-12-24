<script lang="ts">
  /** Tabuleiro do Reversi no multiplayer. */
  import { lancesReversi, placarReversi } from '@ja/nucleo-tabuleiro/reversi';
  import type { AcaoReversi, EstadoReversiMulti } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado, assento, minhaVez, agir, terminou }: PropsTabuleiro<EstadoReversiMulti, EstadoReversiMulti, AcaoReversi> = $props();
  const lances = $derived(minhaVez && !terminou ? new Set(lancesReversi(estado)) : new Set<number>());
  const placar = $derived(placarReversi(estado));
  const passou = $derived(estado.passou && !terminou ? (estado.vez === assento + 1 ? 'O outro jogador não tinha lance: jogue de novo.' : 'Você não tinha lance: a vez continua com o outro.') : '');
</script>

<Status texto={passou || `Peças: ${placar[assento === 1 ? 1 : 0]} suas, ${placar[assento === 1 ? 0 : 1]} do outro.`} />
<div class="ja-centro">
  <div class="ja-tab ja-tab-grade" style="--ja-colunas:8" data-espera={!minhaVez || undefined}>
    {#each estado.casas as c, i (i)}
      <button type="button" class="ja-tab-casa ja-reversi-casa" data-ultimo={estado.ultimo === i || undefined}
        aria-label="Casa {i + 1}{c ? `, jogador ${c}` : lances.has(i) ? ', pode jogar' : ''}" onclick={() => lances.has(i) && agir({ i })}>
        {#if c}{#key c}<span class="ja-disco ja-disco-vira ja-j{c}"></span>{/key}{:else if lances.has(i)}<span class="ja-alvo-ponto"></span>{/if}
      </button>
    {/each}
  </div>
</div>
