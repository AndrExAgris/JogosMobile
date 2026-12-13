<script lang="ts">
  /**
   * Quadro do Dois Eixos: horizontal (menor à esquerda, maior à direita) e vertical (menor embaixo, maior
   * em cima), com grade leve, o ponto-alvo com os anéis de 4, 3, 2 e 1 ponto quando visível e as marcas.
   * Tocar ou arrastar move o palpite. Coordenadas de 0 a 1 (y = 1 em cima).
   */
  import { RAIOS } from '@ja/nucleo-trivia/escala';

  type Ponto = { x: number; y: number };
  interface Marca { valor: Ponto; rotulo: string; minha?: boolean }
  interface Props {
    x: { menor: string; maior: string };
    y: { menor: string; maior: string };
    alvo?: Ponto | null;
    palpite?: Ponto | null;
    marcas?: Marca[];
    interativo?: boolean;
    aoMudar?: (p: Ponto) => void;
  }
  let { x, y, alvo = null, palpite = null, marcas = [], interativo = false, aoMudar }: Props = $props();
  let area = $state<HTMLDivElement>();
  let arrastando = false;
  function em(e: PointerEvent): Ponto {
    const r = area!.getBoundingClientRect();
    const c = (v: number) => Math.min(1, Math.max(0, v));
    return { x: c((e.clientX - r.left) / r.width), y: c(1 - (e.clientY - r.top) / r.height) };
  }
  function baixo(e: PointerEvent) {
    if (!interativo) return;
    arrastando = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    aoMudar?.(em(e));
  }
  function mover(e: PointerEvent) { if (arrastando) aoMudar?.(em(e)); }
  function tecla(e: KeyboardEvent) {
    if (!interativo) return;
    const p = palpite ?? { x: 0.5, y: 0.5 }, d = e.shiftKey ? 0.1 : 0.02, c = (v: number) => Math.min(1, Math.max(0, v));
    const mov: Record<string, Ponto> = { ArrowLeft: { x: c(p.x - d), y: p.y }, ArrowRight: { x: c(p.x + d), y: p.y }, ArrowUp: { x: p.x, y: c(p.y + d) }, ArrowDown: { x: p.x, y: c(p.y - d) } };
    if (mov[e.key]) { e.preventDefault(); aoMudar?.(mov[e.key]); }
  }
</script>

<!-- Rótulos dos eixos dentro do quadro, nas bordas (no celular em pé não sobra espaço dos lados). -->
<div class="ja-eixos">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="ja-eixos-quadro" bind:this={area} data-interativo={interativo || undefined}
    role={interativo ? 'application' : 'img'} tabindex={interativo ? 0 : undefined}
    aria-label="Quadro: {x.menor || 'esquerda'} a {x.maior || 'direita'} e {y.menor || 'embaixo'} a {y.maior || 'em cima'}"
    onpointerdown={baixo} onpointermove={mover} onpointerup={() => (arrastando = false)} onpointercancel={() => (arrastando = false)} onkeydown={tecla}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path class="ja-eixos-grade" d="M25 0V100M75 0V100M0 25H100M0 75H100" />
      <path class="ja-eixos-eixo" d="M50 2V98M2 50H98" />
      <path class="ja-eixos-seta" d="M47 5L50 1.5L53 5M47 95L50 98.5L53 95M5 47L1.5 50L5 53M95 47L98.5 50L95 53" />
      {#if alvo}
        {#each [...RAIOS].reverse() as r, k (k)}
          <circle class="ja-eixos-anel" data-p={k + 1} cx={alvo.x * 100} cy={(1 - alvo.y) * 100} r={r * 100} />
        {/each}
        <circle class="ja-eixos-alvo" cx={alvo.x * 100} cy={(1 - alvo.y) * 100} r="1.6" />
      {/if}
    </svg>
    {#if y.maior}<span class="ja-eixos-rotulo ja-eixos-cima">{y.maior}</span>{/if}
    {#if y.menor}<span class="ja-eixos-rotulo ja-eixos-baixo">{y.menor}</span>{/if}
    {#if x.menor}<span class="ja-eixos-rotulo ja-eixos-esq">{x.menor}</span>{/if}
    {#if x.maior}<span class="ja-eixos-rotulo ja-eixos-dir">{x.maior}</span>{/if}
    {#each marcas as m, k (k)}
      <span class="ja-eixos-marca" data-minha={m.minha || undefined} style="left: {m.valor.x * 100}%; top: {(1 - m.valor.y) * 100}%"><b>{m.rotulo}</b></span>
    {/each}
    {#if palpite}
      <span class="ja-eixos-marca ja-eixos-palpite" style="left: {palpite.x * 100}%; top: {(1 - palpite.y) * 100}%" aria-hidden="true"><b>?</b></span>
    {/if}
  </div>
</div>
