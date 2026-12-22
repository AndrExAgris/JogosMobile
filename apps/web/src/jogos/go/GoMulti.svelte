<script lang="ts">
  /** Tabuleiro de Go no multiplayer, com o botão de passar. */
  import { pontuacaoGo } from '@ja/nucleo-tabuleiro/go';
  import type { AcaoGo, EstadoGoMulti } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import { vibrar } from '../../lib/sensacao.ts';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado, assento, minhaVez, agir, terminou }: PropsTabuleiro<EstadoGoMulti, EstadoGoMulti, AcaoGo> = $props();
  const L = $derived(estado.lado);
  const pontos = $derived(terminou ? pontuacaoGo(estado) : null);
  const estrelas = (lado: number) => {
    const p = lado === 9 ? [2, 6] : lado === 13 ? [3, 6, 9] : [3, 9, 15];
    return p.flatMap((a) => p.map((b) => [a, b]));
  };
  function tocar(i: number) {
    if (!minhaVez || terminou) return;
    if (agir({ i })) vibrar(60);
  }
  const aviso = $derived(terminou ? '' : estado.ultimo === 'passe' ? (minhaVez ? 'O outro passou. Se você passar também, a partida acaba.' : 'Você passou.') : '');
</script>

<Status texto={aviso || `Você: ${assento === 1 ? 'brancas' : 'pretas'} · capturas ${estado.capturas[assento === 1 ? 1 : 0]} × ${estado.capturas[assento === 1 ? 0 : 1]}`} />
<div class="ja-centro">
  <svg class="ja-tab ja-go" viewBox="-1 -1 {L + 1} {L + 1}" role="group" aria-label="Tabuleiro de Go {L} por {L}" data-espera={!minhaVez || undefined}>
    <rect x="-1" y="-1" width={L + 1} height={L + 1} class="ja-go-fundo" />
    {#each Array(L) as _, k (k)}
      <line x1="0" y1={k} x2={L - 1} y2={k} /><line x1={k} y1="0" x2={k} y2={L - 1} />
    {/each}
    {#each estrelas(L) as [a, b] (`${a}-${b}`)}<circle cx={a} cy={b} r="0.1" class="ja-go-estrela" />{/each}
    {#each estado.casas as c, i (i)}
      {const x = $derived(i % L)}
      {const y = $derived(Math.floor(i / L))}
      <g role="button" tabindex="-1" aria-label="Cruzamento {x + 1}, {y + 1}{c ? (c === 1 ? ', pedra preta' : ', pedra branca') : ''}" onclick={() => tocar(i)} onkeydown={(e) => e.key === 'Enter' && tocar(i)}>
        <rect x={x - 0.5} y={y - 0.5} width="1" height="1" class="ja-toque" />
        {#if c}
          <circle cx={x} cy={y} r="0.46" class="ja-pedra" data-cor={c} />
          {#if estado.ultimo === i}<circle cx={x} cy={y} r="0.14" class="ja-go-ultima" data-cor={c} />{/if}
        {:else if pontos?.territorio[i]}<rect x={x - 0.15} y={y - 0.15} width="0.3" height="0.3" class="ja-pedra" data-cor={pontos.territorio[i]} />{/if}
      </g>
    {/each}
  </svg>
</div>
{#if !terminou}
  <div class="ja-botoes"><button class="botao" type="button" disabled={!minhaVez} onclick={() => agir({ passar: true })}><span>Passar</span></button></div>
{/if}
