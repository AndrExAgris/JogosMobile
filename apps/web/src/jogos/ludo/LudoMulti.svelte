<script lang="ts">
  /** Ludo em rede: cada aparelho joga com a sua cor; o dado sai da semente da partida. */
  import { Icone } from '@ja/ui';
  import { CHEGADA, movimentosLudo } from '@ja/nucleo-tabuleiro/ludo';
  import type { AcaoLudo, EstadoLudoMulti } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import Status from '../../lib/jogo/Status.svelte';
  import TabuleiroLudo from './TabuleiroLudo.svelte';

  let { estado: e, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoLudoMulti, EstadoLudoMulti, AcaoLudo> = $props();
  const NOMES_COR = ['Laranja', 'Teal', 'Roxo', 'Lima'];
  const movs = $derived(minhaVez && e.dado !== null ? new Set(movimentosLudo(e)) : new Set<number>());
  const nome = (i: number) => (i === assento ? 'Você' : nomes[i] ?? `Jogador ${i + 1}`);
  const aviso = $derived.by(() => {
    if (terminou) return '';
    if (e.passou) return `${e.passou.de === assento ? 'Você tirou' : `${nome(e.passou.de)} tirou`} ${e.passou.valor}, sem movimento: a vez passou.`;
    return '';
  });
</script>

<div class="ja-mentiroso-mesa" aria-label="Cores">
  {#each e.cores as cor, i (cor)}
    <span class="etiqueta ja-cor-{cor}" data-cor={i === e.vez && !terminou ? 'primaria' : undefined}>{nome(i)}: {e.saiu.includes(i) ? 'saiu' : `${NOMES_COR[cor]} ${e.peoes[cor].filter((p) => p === CHEGADA).length}/4`}</span>
  {/each}
</div>
<div class="ja-centro">
  <TabuleiroLudo {e} {movs} aoMover={minhaVez ? (k) => agir({ peao: k }) : undefined} nomesCor={NOMES_COR} />
</div>
<Status texto={aviso} />
<div class="ja-ur-dados">
  {#if e.dado !== null}<span class="ja-ur-dado ja-dado-grande">{e.dado}</span>{/if}
  <button class="botao botao-primario" type="button" disabled={!minhaVez || e.dado !== null || terminou} onclick={() => agir({ lancar: true })}>
    <Icone nome="dice" /><span>{!minhaVez ? `Vez de ${nome(e.vez)}` : e.dado !== null ? `Você é ${NOMES_COR[e.cores[assento]]}: toque num peão` : `Você é ${NOMES_COR[e.cores[assento]]}: lançar o dado`}</span>
  </button>
</div>
