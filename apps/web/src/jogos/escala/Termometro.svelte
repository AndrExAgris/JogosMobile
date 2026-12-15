<script lang="ts">
  /**
   * Escala do Ponto Certo (antes Termômetro). 15/12/2026, pedido do André: escala na vertical, no lado
   * esquerdo, aproveitando a altura do celular: "+" em cima (quente, vermelho) e "−" embaixo (frio, azul), com
   * uma frase de extremo no topo e a outra na base. Os botões ficam à direita, perto do meio da altura
   * (snippet `acoes`). Marcas de régua: grande em 50%, médias em 25% e 75%, pequenas nos oitavos.
   * O palpite é uma linha-marcador que se arrasta para cima e para baixo: o toque não pula o marcador para o
   * ponto tocado, ele anda o quanto o dedo anda (um toque sem querer não muda nada). Depois, "Confirmar".
   * A raiz é `.ja-termometro` (a `.ja-termo` é do jogo Termo).
   */
  import type { Snippet } from 'svelte';
  import { FAIXA } from '@ja/nucleo-trivia/escala';

  interface Marca { valor: number; rotulo: string; minha?: boolean }
  interface Props {
    /** Extremo de baixo (−). */
    esquerda: string;
    /** Extremo de cima (+). */
    direita: string;
    alvo?: number | null;
    palpite?: number | null;
    marcas?: Marca[];
    interativo?: boolean;
    aoMudar?: (v: number) => void;
    acoes?: Snippet;
  }
  let { esquerda, direita, alvo = null, palpite = null, marcas = [], interativo = false, aoMudar, acoes }: Props = $props();
  let barra = $state<HTMLDivElement>();
  let arrasto: { id: number; y: number; v: number } | null = null;

  /** Marcador mostrado ao palpitar: começa no meio. */
  const marcador = $derived(interativo ? (palpite ?? 0.5) : palpite);

  function baixo(e: PointerEvent) {
    if (!interativo || !barra) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    arrasto = { id: e.pointerId, y: e.clientY, v: palpite ?? 0.5 };
    if (palpite === null) aoMudar?.(0.5);
  }
  function mover(e: PointerEvent) {
    if (!arrasto || e.pointerId !== arrasto.id || !barra) return;
    const h = barra.getBoundingClientRect().height;
    aoMudar?.(Math.min(1, Math.max(0, arrasto.v - (e.clientY - arrasto.y) / h)));
  }
  function cima(e: PointerEvent) { if (arrasto && e.pointerId === arrasto.id) arrasto = null; }
  function tecla(e: KeyboardEvent) {
    if (!interativo) return;
    const passo = e.shiftKey ? 0.1 : 0.01;
    if (e.key === 'ArrowDown') { e.preventDefault(); aoMudar?.(Math.max(0, (palpite ?? 0.5) - passo)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); aoMudar?.(Math.min(1, (palpite ?? 0.5) + passo)); }
  }
  // Faixas do alvo: 1, 2, 3, 2, 1 (cada uma com altura FAIXA), cortadas nas pontas.
  const faixas = $derived(alvo === null ? [] : [1, 2, 3, 2, 1].map((p, k) => {
    const ini = alvo! - FAIXA * 2.5 + k * FAIXA;
    const a = Math.max(0, ini), b = Math.min(1, ini + FAIXA);
    return { p, a, b };
  }).filter((f) => f.b > f.a));
  const REGUA = [1, 2, 3, 4, 5, 6, 7].map((k) => ({ v: k / 8, t: k === 4 ? 'g' : k % 2 === 0 ? 'm' : 'p' }));
</script>

<div class="ja-termometro">
  <p class="ja-termo-frase" data-ponta="mais">{direita || 'Mais'}</p>
  <div class="ja-termo-corpo">
    <div class="ja-termo-coluna">
      <span class="ja-termo-sinal" aria-hidden="true">+</span>
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div class="ja-termo-barra" bind:this={barra} data-interativo={interativo || undefined}
        role={interativo ? 'slider' : 'img'} tabindex={interativo ? 0 : undefined} aria-orientation={interativo ? 'vertical' : undefined}
        aria-label={interativo ? `Palpite entre ${esquerda || 'menos'} (embaixo) e ${direita || 'mais'} (em cima)` : `Escala de ${esquerda || 'menos'} a ${direita || 'mais'}`}
        aria-valuemin={interativo ? 0 : undefined} aria-valuemax={interativo ? 100 : undefined} aria-valuenow={interativo ? Math.round((palpite ?? 0.5) * 100) : undefined}
        onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={cima} onkeydown={tecla}>
        {#each REGUA as r (r.v)}<span class="ja-termo-regua" data-t={r.t} style="bottom: {r.v * 100}%"></span>{/each}
        {#each faixas as f, k (k)}
          <span class="ja-termo-faixa" data-p={f.p} style="bottom: {f.a * 100}%; height: {(f.b - f.a) * 100}%">{f.b - f.a > FAIXA * 0.6 ? f.p : ''}</span>
        {/each}
        {#each marcas as m, k (k)}
          <span class="ja-termo-marca" data-minha={m.minha || undefined} style="bottom: {m.valor * 100}%"><b>{m.rotulo}</b></span>
        {/each}
        {#if marcador !== null}
          <span class="ja-termo-marcador" data-solto={palpite === null || undefined} style="bottom: {marcador * 100}%" aria-hidden="true"><b>{interativo ? '↕' : '?'}</b></span>
        {/if}
      </div>
      <span class="ja-termo-sinal" aria-hidden="true">−</span>
    </div>
    {#if acoes}<div class="ja-termo-acoes">{@render acoes()}</div>{/if}
  </div>
  <p class="ja-termo-frase" data-ponta="menos">{esquerda || 'Menos'}</p>
</div>
