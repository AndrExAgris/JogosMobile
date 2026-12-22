<script lang="ts">
  /** Pedra de dominó em SVG, só com cores do sistema. Deitada: as metades lado a lado. */
  let { a, b, deitada = false, oculta = false }: { a: number; b: number; deitada?: boolean; oculta?: boolean } = $props();
  const PONTOS: Record<number, [number, number][]> = {
    0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]],
  };
</script>

<svg class={['ja-pedra-domino', deitada && 'ja-pedra-deitada']} viewBox={deitada ? '0 0 20 10' : '0 0 10 20'} aria-hidden="true">
  <rect x="0.4" y="0.4" width={deitada ? 19.2 : 9.2} height={deitada ? 9.2 : 19.2} rx="1.4" class={oculta ? 'ja-pedra-verso' : 'ja-pedra-face'} />
  {#if !oculta}
    {#if deitada}<line x1="10" y1="1.6" x2="10" y2="8.4" class="ja-pedra-meio" />{:else}<line x1="1.6" y1="10" x2="8.4" y2="10" class="ja-pedra-meio" />{/if}
    {#each [a, b] as v, k (k)}
      {#each PONTOS[v] as [x, y], n (n)}
        {const px = $derived(2.3 + x * 2.7)}
        {const py = $derived(2.3 + y * 2.7)}
        <circle class="ja-pedra-ponto" cx={deitada ? px + k * 10 : px} cy={deitada ? py : py + k * 10} r="0.95" />
      {/each}
    {/each}
  {/if}
</svg>
