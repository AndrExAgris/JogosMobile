<script lang="ts">
  /** Tabuleiro do Jogo Real de Ur no multiplayer; cada um vê a própria fileira embaixo. */
  import { Icone } from '@ja/ui';
  import { FIM, casaUr, movimentosUr } from '@ja/nucleo-tabuleiro/ur';
  import type { AcaoUr, EstadoUrMulti } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado: e, assento, minhaVez, agir, terminou }: PropsTabuleiro<EstadoUrMulti, EstadoUrMulti, AcaoUr> = $props();
  const eu = $derived((assento === 1 ? 1 : 0) as 0 | 1);
  const movs = $derived(minhaVez && !terminou ? new Set(movimentosUr(e)) : new Set<number>());
  const linhas = $derived(eu === 1 ? [2, 1, 0] : [0, 1, 2]);
  function pecaEm(l: number, c: number): { j: 0 | 1; k: number } | null {
    for (const j of [0, 1] as const) for (let k = 0; k < 7; k++) {
      const pos = casaUr(j, e.pecas[j][k]);
      if (pos && pos[0] === l && pos[1] === c) return { j, k };
    }
    return null;
  }
  const existe = (l: number, c: number) => l === 1 || c < 4 || c > 5;
  const roseta = (l: number, c: number) => (l !== 1 && (c === 0 || c === 6)) || (l === 1 && c === 3);
  const aviso = $derived.by(() => {
    if (terminou) return '';
    if (e.passou) return `${e.passou.de === eu ? 'Você tirou' : 'O outro tirou'} ${e.passou.total}${e.passou.total ? ', sem movimento possível' : ''}: a vez passou.`;
    if (minhaVez && e.dado !== null) return `Saiu ${e.dado}. Toque numa peça destacada para mover.`;
    return '';
  });
</script>

<Status texto={aviso} />
{#each [1 - eu, eu] as j (j)}
  {const fora = $derived(e.pecas[j].map((p, k) => ({ p, k })).filter((x) => x.p === 0))}
  <div class="ja-ur-fora" aria-label="Peças fora {j === eu ? 'suas' : 'do outro'}">
    {#each fora as f (f.k)}
      <button type="button" class="ja-ur-peca ja-j{j + 1}" disabled={j !== eu || !movs.has(f.k)} aria-label="Peça fora" onclick={() => agir({ peca: f.k })}></button>
    {/each}
    {#if !fora.length}<span class="ui-pequeno texto-2">Sem peças fora</span>{/if}
    <span class="ui-pequeno texto-2">{e.pecas[j].filter((p) => p === FIM).length}/7 no fim</span>
  </div>
  {#if j !== eu}
    <div class="ja-centro">
      <div class="ja-ur" role="group" aria-label="Tabuleiro de Ur" data-espera={!minhaVez || undefined}>
        {#each linhas as l (l)}
          {#each Array(8) as _, c (c)}
            {#if existe(l, c)}
              {const p = $derived(pecaEm(l, c))}
              <div class="ja-ur-casa" data-roseta={roseta(l, c) || undefined}>
                {#if roseta(l, c)}<Icone nome="rosette" />{/if}
                {#if p}<button type="button" class="ja-ur-peca ja-j{p.j + 1}" disabled={p.j !== eu || !movs.has(p.k)} data-pode={(p.j === eu && movs.has(p.k)) || undefined} aria-label="Peça {p.j === eu ? 'sua' : 'do outro'}" onclick={() => agir({ peca: p.k })}></button>{/if}
              </div>
            {:else}
              <span></span>
            {/if}
          {/each}
        {/each}
      </div>
    </div>
  {/if}
{/each}
<div class="ja-ur-dados">
  {#each e.dados as d, i (i)}<span class="ja-ur-dado" data-um={d || undefined}>{d}</span>{/each}
  {#if !terminou}
    <button class="botao botao-primario" type="button" disabled={!minhaVez || e.dado !== null} onclick={() => agir({ lancar: true })}><Icone nome="dice" /><span>{minhaVez && e.dado !== null ? `Saiu ${e.dado}: mova uma peça` : 'Lançar dados'}</span></button>
  {/if}
</div>
