<script lang="ts">
  /** Indicador de carregamento: roda girando e um texto curto. Só aparece depois de um instante (sem piscar no que é rápido). */
  let { texto = 'Carregando…' }: { texto?: string } = $props();
</script>

<div class="ja-carregando" role="status" aria-live="polite">
  <span class="ja-girando" aria-hidden="true"></span>
  <span>{texto}</span>
</div>
