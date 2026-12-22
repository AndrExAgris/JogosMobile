<script lang="ts">
  /** Ficha de cassino desenhada em SVG; a cor vem do valor (paleta .ja-cor-N do app). */
  interface Props { valor: number; pequena?: boolean }
  let { valor, pequena = false }: Props = $props();
  const COR: Record<number, number> = { 1: 9, 5: 0, 10: 5, 25: 1, 50: 2, 100: 4, 500: 6 };
</script>

<svg class={['ja-ficha', `ja-cor-${COR[valor] ?? 9}`, pequena && 'ja-ficha-pequena']} viewBox="0 0 40 40" aria-hidden="true">
  <circle cx="20" cy="20" r="19" class="ja-ficha-borda" />
  {#each [0, 45, 90, 135, 180, 225, 270, 315] as a (a)}<rect x="18" y="1.5" width="4" height="7" rx="1" class="ja-ficha-listra" transform="rotate({a} 20 20)" />{/each}
  <circle cx="20" cy="20" r="12.5" class="ja-ficha-miolo" />
  <text x="20" y="20.5" class="ja-ficha-valor">{valor}</text>
</svg>
