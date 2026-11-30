<script lang="ts">
  /*
   * Mesa de cassino reaproveitável (Vinte e Um hoje; outros jogos de banca depois): feltro que ocupa
   * a tela, banca em cima, jogador embaixo, faixa de recado no meio e a barra de ações presa ao pé
   * da tela, com botões grandes. Nada rola: tudo cabe na altura da tela.
   */
  import type { Snippet } from 'svelte';
  interface Props {
    /** Saldo mostrado no alto da mesa. */
    fichas: number;
    banca: Snippet;
    jogador: Snippet;
    /** Recado no meio do feltro (resultado da mão, pedido de aposta...). */
    recado?: Snippet;
    acoes: Snippet;
  }
  let { fichas, banca, jogador, recado, acoes }: Props = $props();
</script>

<div class="ja-cassino">
  <div class="ja-cassino-feltro">
    <div class="ja-cassino-saldo" aria-label="Saldo: {fichas} fichas"><span class="ja-cassino-moeda" aria-hidden="true"></span><strong>{fichas}</strong> fichas</div>
    <section class="ja-cassino-lugar ja-cassino-banca">{@render banca()}</section>
    <div class="ja-cassino-recado" aria-live="polite">{@render recado?.()}</div>
    <section class="ja-cassino-lugar ja-cassino-jogador">{@render jogador()}</section>
  </div>
  <div class="ja-cassino-acoes">{@render acoes()}</div>
</div>
