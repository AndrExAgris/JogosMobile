<script lang="ts">
  /** Tabuleiro do Ludo (15 × 15), o mesmo no jogo local e no multiplayer. */
  import { CHEGADA, SEGURAS, absoluta, type EstadoLudo } from '@ja/nucleo-tabuleiro/ludo';

  interface Props {
    e: EstadoLudo;
    /** Peões que podem andar agora (da cor da vez). */
    movs: Set<number>;
    /** Toque num peão da cor da vez; sem isso, o tabuleiro só mostra. */
    aoMover?: (k: number) => void;
    nomesCor: string[];
  }
  let { e, movs, aoMover, nomesCor }: Props = $props();
  const corVez = $derived(e.cores[e.vez]);
  const mover = (k: number) => { if (movs.has(k)) aoMover?.(k); };

  // Trilha de 52 casas (linha, coluna) no tabuleiro 15×15, começando na saída da cor 0.
  const TRILHA: [number, number][] = [
    ...[1, 2, 3, 4, 5].map((c) => [6, c]), ...[5, 4, 3, 2, 1, 0].map((l) => [l, 6]), [0, 7],
    ...[0, 1, 2, 3, 4, 5].map((l) => [l, 8]), ...[9, 10, 11, 12, 13, 14].map((c) => [6, c]), [7, 14],
    ...[14, 13, 12, 11, 10, 9].map((c) => [8, c]), ...[9, 10, 11, 12, 13, 14].map((l) => [l, 8]), [14, 7],
    ...[14, 13, 12, 11, 10, 9].map((l) => [l, 6]), ...[5, 4, 3, 2, 1, 0].map((c) => [8, c]), [7, 0], [6, 0],
  ] as [number, number][];
  const RETA: [number, number][][] = [
    [1, 2, 3, 4, 5].map((c) => [7, c]), [1, 2, 3, 4, 5].map((l) => [l, 7]),
    [13, 12, 11, 10, 9].map((c) => [7, c]), [13, 12, 11, 10, 9].map((l) => [l, 7]),
  ] as [number, number][][];
  const BASE: [number, number][] = [[1, 1], [1, 10], [10, 10], [10, 1]];
  const CENTRO: [number, number][] = [[7, 6.2], [6.2, 7], [7, 7.8], [7.8, 7]];

  function posicao(cor: number, rel: number, k: number): [number, number] {
    if (rel < 0) { const [l, c] = BASE[cor]; return [l + 1 + (k >> 1) * 2, c + 1 + (k & 1) * 2]; }
    if (rel === CHEGADA) return CENTRO[cor];
    if (rel > 50) return RETA[cor][rel - 51];
    return TRILHA[absoluta(cor, rel)];
  }

</script>

<svg class="ja-tab ja-ludo" viewBox="0 0 15 15" role="group" aria-label="Tabuleiro do Ludo">
  {#each BASE as [l, c], cor (cor)}<rect x={c - 1} y={l - 1} width="6" height="6" rx="0.4" class="ja-ludo-base ja-cor-{cor}" />{/each}
  {#each TRILHA as [l, c], i (i)}
    <rect x={c + 0.04} y={l + 0.04} width="0.92" height="0.92" rx="0.12" class="ja-ludo-casa" data-saida={[0, 13, 26, 39].indexOf(i) >= 0 ? [0, 13, 26, 39].indexOf(i) : undefined} />
    {#if SEGURAS.includes(i) && ![0, 13, 26, 39].includes(i)}<text x={c + 0.5} y={l + 0.55} class="ja-ludo-estrela">★</text>{/if}
  {/each}
  {#each RETA as reta, cor (cor)}{#each reta as [l, c], k (k)}<rect x={c + 0.04} y={l + 0.04} width="0.92" height="0.92" rx="0.12" class="ja-ludo-reta ja-cor-{cor}" />{/each}{/each}
  <rect x="6" y="6" width="3" height="3" class="ja-ludo-meio" />
  {#each e.cores as cor (cor)}
    {#each e.peoes[cor] as rel, k (k)}
      {const [l, c] = $derived(posicao(cor, rel, k))}
      {const pode = $derived(cor === corVez && movs.has(k) && !!aoMover && e.vencedor === null)}
      <g class="ja-cor-{cor}" role="button" tabindex={pode ? 0 : -1} aria-label="Peão {k + 1} {nomesCor[cor]}" onclick={() => cor === corVez && mover(k)} onkeydown={(ev) => ev.key === 'Enter' && cor === corVez && mover(k)}>
        <circle cx={c + 0.5} cy={l + 0.5} r="0.38" class="ja-ludo-peao" data-pode={pode || undefined} />
        <text x={c + 0.5} y={l + 0.52} class="ja-ludo-num">{k + 1}</text>
      </g>
    {/each}
  {/each}
</svg>
