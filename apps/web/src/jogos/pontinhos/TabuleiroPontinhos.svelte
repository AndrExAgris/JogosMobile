<script lang="ts">
  /** Grade dos Pontinhos (SVG), usada no jogo local e no multiplayer. Riscos com área de toque larga. */
  import type { EstadoPontinhos } from '@ja/nucleo-tabuleiro/pontinhos';

  let { e, ativo, aoTocar, iniciais = ['1', '2'] }: { e: EstadoPontinhos; ativo: boolean; aoTocar: (r: number) => void; iniciais?: string[] } = $props();
  const L = $derived(e.largura);
  const A = $derived(e.altura);
  const H = $derived((A + 1) * L);
  /** Pontas de cada risco, em unidades da grade. */
  function pontas(r: number): [number, number, number, number] {
    if (r < H) { const y = Math.floor(r / L), x = r % L; return [x, y, x + 1, y]; }
    const k = r - H, y = Math.floor(k / (L + 1)), x = k % (L + 1);
    return [x, y, x, y + 1];
  }
</script>

<div class="ja-centro">
  <svg class="ja-tab ja-pontinhos" viewBox="-0.4 -0.4 {L + 0.8} {A + 0.8}" role="group" aria-label="Pontinhos, {L} por {A} caixas" data-ativo={ativo || undefined}>
    {#each e.caixas as c, b (b)}
      {#if c}
        <g class="ja-j{c}">
          <rect class="ja-pontinhos-caixa" x={(b % L) + 0.08} y={Math.floor(b / L) + 0.08} width="0.84" height="0.84" rx="0.08" />
          <text class="ja-pontinhos-letra" x={(b % L) + 0.5} y={Math.floor(b / L) + 0.53}>{iniciais[c - 1]}</text>
        </g>
      {/if}
    {/each}
    {#each e.riscos as dono, r (r)}
      {const [x1, y1, x2, y2] = $derived(pontas(r))}
      <g role="button" tabindex="-1" aria-label="Risco {r + 1}{dono ? ', traçado' : ''}" class="ja-pontinhos-risco" data-livre={(!dono && ativo) || undefined}
        onclick={() => !dono && ativo && aoTocar(r)} onkeydown={(ev) => ev.key === 'Enter' && !dono && ativo && aoTocar(r)}>
        <line class="ja-pontinhos-toque" {x1} {y1} {x2} {y2} />
        {#if dono}<line class="ja-pontinhos-linha ja-j{dono}" data-ultimo={e.ultimo === r || undefined} {x1} {y1} {x2} {y2} />
        {:else}<line class="ja-pontinhos-guia" {x1} {y1} {x2} {y2} />{/if}
      </g>
    {/each}
    {#each Array((L + 1) * (A + 1)) as _, k (k)}<circle class="ja-pontinhos-ponto" cx={k % (L + 1)} cy={Math.floor(k / (L + 1))} r="0.09" />{/each}
  </svg>
</div>
