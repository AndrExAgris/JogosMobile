<script lang="ts">
  /** Tabuleiro do Quatro em Linha no multiplayer (mesmo desenho do jogo local). */
  import { COLUNAS, LINHAS, type EstadoQuatro } from '@ja/nucleo-tabuleiro/quatro';
  import type { AcaoQuatro } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado, minhaVez, agir }: PropsTabuleiro<EstadoQuatro, EstadoQuatro, AcaoQuatro> = $props();
</script>

<div class="ja-centro">
  <div class="ja-tab ja-tab-grade ja-quatro" style="--ja-colunas:{COLUNAS};--ja-linhas:{LINHAS}" data-espera={!minhaVez || undefined}>
    {#each estado.casas as c, i (i)}
      <button type="button" class="ja-tab-casa" data-destaque={estado.linhaVencedora.includes(i) || undefined} disabled={!minhaVez}
        aria-label="Coluna {(i % COLUNAS) + 1}{c ? `, peça do jogador ${c}` : ''}" onclick={() => agir({ coluna: i % COLUNAS })}>
        {#if c}<span class="ja-disco ja-disco-cai ja-j{c}" style="--queda:{Math.floor(i / COLUNAS) + 1}"></span>{:else}<span class="ja-buraco"></span>{/if}
      </button>
    {/each}
  </div>
</div>
