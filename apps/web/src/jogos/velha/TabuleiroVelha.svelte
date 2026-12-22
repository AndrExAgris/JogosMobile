<script lang="ts">
  /** Tabuleiro do Jogo da Velha (clássico ou 3 × 3 tabuleiros), usado no jogo local e no multiplayer. */
  import { lancesVelha, type EstadoVelha } from '@ja/nucleo-tabuleiro/velha';

  let { e, ativo, aoTocar }: { e: EstadoVelha; ativo: boolean; aoTocar: (i: number) => void } = $props();
  const livres = $derived(new Set(ativo ? lancesVelha(e) : []));
  const nomeCasa = (c: number) => `${['cima', 'meio', 'baixo'][Math.floor(c / 3)]}, ${['esquerda', 'centro', 'direita'][c % 3]}`;
</script>

{#snippet marca(p: number)}
  <svg class="ja-velha-marca ja-j{p}" viewBox="0 0 10 10" aria-hidden="true">
    {#if p === 1}<path d="M2.4 2.4L7.6 7.6M7.6 2.4L2.4 7.6" />{:else}<circle cx="5" cy="5" r="3" />{/if}
  </svg>
{/snippet}

{#snippet casa(i: number, rotulo: string)}
  {const v = $derived(e.casas[i])}
  <button type="button" class="ja-velha-casa" disabled={!livres.has(i)} data-ultima={e.ultima === i || undefined}
    data-destaque={(e.modo === 'classico' && e.linha.includes(i)) || undefined}
    aria-label="{rotulo}{v ? (v === 1 ? ', X' : ', O') : ''}" onclick={() => aoTocar(i)}>
    {#if v}{@render marca(v)}{/if}
  </button>
{/snippet}

<div class="ja-centro">
  {#if e.modo === 'classico'}
    <div class="ja-tab ja-velha" role="grid" aria-label="Jogo da Velha">
      {#each Array(9) as _, i (i)}{@render casa(i, nomeCasa(i))}{/each}
    </div>
  {:else}
    <div class="ja-tab ja-velha ja-velha-supremo" role="grid" aria-label="Jogo da Velha, 3 por 3 tabuleiros">
      {#each Array(9) as _, t (t)}
        {const g = $derived(e.ganhos[t])}
        <div class="ja-velha-peq" data-vale={(ativo && !g && (e.proximo < 0 || e.proximo === t)) || undefined}
          data-fechado={g || undefined} data-destaque={e.linha.includes(t) || undefined}>
          {#each Array(9) as _, c (c)}{@render casa(t * 9 + c, `Tabuleiro ${nomeCasa(t)}, casa ${nomeCasa(c)}`)}{/each}
          {#if g === 1 || g === 2}<span class="ja-velha-grande">{@render marca(g)}</span>{/if}
        </div>
      {/each}
    </div>
  {/if}
</div>
