<script lang="ts">
  /** General no multiplayer: a tabela mostrada é a de quem está jogando (ou a sua, ao tocar). */
  import { Icone } from '@ja/ui';
  import { NOMES_JOGADA, ordemJogadas, pontosJogada, total } from '@ja/nucleo-dados/general';
  import type { AcaoGeneral, EstadoGeneralMulti } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import Dado from './Dado.svelte';

  let { estado: e, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoGeneralMulti, EstadoGeneralMulti, AcaoGeneral> = $props();
  /** Tabela que aparece: a de quem está jogando, a não ser que a pessoa escolha outra. */
  let escolhida = $state<number | null>(null);
  const mostrada = $derived(escolhida ?? (terminou && assento >= 0 ? assento : e.vez));
  $effect(() => { void e.vez; escolhida = null; });
  const regra = $derived(e.regra ?? 'classica');
  const ehVez = $derived(mostrada === e.vez && !terminou);
</script>

<div class="segmentado ja-segmentado-largo ja-general-tabelas" role="group" aria-label="Tabela de quem">
  {#each e.tabelas as t, j (j)}
    <button type="button" aria-pressed={mostrada === j} onclick={() => (escolhida = j)}>{nomes[j] ?? `J${j + 1}`} · {total(t)}</button>
  {/each}
</div>
<div class="ja-cartela" role="group" aria-label="Tabela de pontos de {nomes[mostrada]}">
  {#each ordemJogadas(regra) as j (j)}
    {const feito = $derived(e.tabelas[mostrada][j])}
    {const previa = $derived(ehVez && e.lancamentos > 0 && feito === undefined ? pontosJogada(e.dados, j, e.lancamentos === 1, e.regra) : null)}
    <button class="ja-cartela-casa" type="button" data-feito={feito !== undefined || undefined} data-zero={previa === 0 || undefined}
      disabled={!minhaVez || mostrada !== assento || feito !== undefined || e.lancamentos === 0} onclick={() => agir({ tipo: 'marcar', jogada: j })}>
      <span class="ja-cartela-nome">{NOMES_JOGADA[j]}</span>
      <span class="ja-cartela-valor numeros-tabulares">{#if feito !== undefined}{feito}{:else if previa !== null}<span class="ja-previa">{previa}</span>{:else}·{/if}</span>
    </button>
  {/each}
</div>
<div class="ja-cartela-total"><span>Total</span><span class="numeros-tabulares">{total(e.tabelas[mostrada])}</span></div>
{#if !terminou}
  <div class="ja-dados-base">
    <div class="ja-dados-linha ja-dados-grandes">
      {#each e.dados as d, i (i)}
        {#key e.guardados[i] ? `g${i}` : `${e.vez}-${e.contador}-${i}`}
          <Dado valor={d} guardado={e.guardados[i]} escondido={e.lancamentos === 0} rolando={e.lancamentos > 0 && !e.guardados[i]}
            aoTocar={minhaVez && e.lancamentos > 0 && e.lancamentos < 3 ? () => agir({ tipo: 'guardar', i }) : undefined} />
        {/key}
      {/each}
    </div>
    <p class="ja-dica ja-dica-curta">{!minhaVez ? `${nomes[e.vez]} está jogando` : e.lancamentos === 0 ? 'Sua vez: lance os dados' : e.lancamentos >= 3 ? 'Marque uma jogada na tabela' : 'Toque nos dados para guardar, ou marque uma jogada'}</p>
    {#if minhaVez}
      {#if mostrada !== assento}<button class="botao botao-terciario" type="button" onclick={() => (escolhida = assento)}><span>Ver a minha tabela</span></button>{/if}
      <button class="botao botao-primario ja-botao-largo ja-botao-alto" type="button" disabled={e.lancamentos >= 3} onclick={() => agir({ tipo: 'lancar' })}><Icone nome="dice" /><span>{e.lancamentos === 0 ? 'Lançar dados' : e.lancamentos >= 3 ? 'Sem lançamentos' : `Lançar de novo (${3 - e.lancamentos})`}</span></button>
    {/if}
  </div>
{/if}
