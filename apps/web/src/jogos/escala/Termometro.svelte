<script lang="ts">
  /**
   * Escala do Termômetro: barra com gradiente do frio (azul, à esquerda) ao quente (vermelho, à direita),
   * com "−" na ponta azul e "+" na vermelha (14/12/2026: saiu o bulbo), uma frase em cada ponta, o alvo
   * (faixas 1-2-3-4-3-2-1) quando visível e as marcas dos palpites. A raiz é `.ja-termometro` (a `.ja-termo`
   * é do jogo Termo).
   * Interativa: tocar ou arrastar na barra move o palpite.
   */
  import { FAIXA } from '@ja/nucleo-trivia/escala';

  interface Marca { valor: number; rotulo: string; minha?: boolean }
  interface Props {
    esquerda: string;
    direita: string;
    alvo?: number | null;
    palpite?: number | null;
    marcas?: Marca[];
    interativo?: boolean;
    aoMudar?: (v: number) => void;
  }
  let { esquerda, direita, alvo = null, palpite = null, marcas = [], interativo = false, aoMudar }: Props = $props();
  let barra = $state<HTMLDivElement>();
  let arrastando = false;

  function valorEm(x: number): number {
    const r = barra!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (x - r.left) / r.width));
  }
  function baixo(e: PointerEvent) {
    if (!interativo) return;
    arrastando = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    aoMudar?.(valorEm(e.clientX));
  }
  function mover(e: PointerEvent) { if (arrastando) aoMudar?.(valorEm(e.clientX)); }
  function cima() { arrastando = false; }
  function tecla(e: KeyboardEvent) {
    if (!interativo) return;
    const passo = e.shiftKey ? 0.1 : 0.01;
    if (e.key === 'ArrowLeft') { e.preventDefault(); aoMudar?.(Math.max(0, (palpite ?? 0.5) - passo)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); aoMudar?.(Math.min(1, (palpite ?? 0.5) + passo)); }
  }
  // Faixas do alvo: 1, 2, 3, 4, 3, 2, 1 (cada uma com largura FAIXA), cortadas nas pontas.
  const faixas = $derived(alvo === null ? [] : [1, 2, 3, 4, 3, 2, 1].map((p, k) => {
    const ini = alvo! - FAIXA * 3.5 + k * FAIXA;
    const a = Math.max(0, ini), b = Math.min(1, ini + FAIXA);
    return { p, a, b };
  }).filter((f) => f.b > f.a));
</script>

<div class="ja-termometro">
  <div class="ja-termo-pontas"><span>{esquerda}</span><span>{direita}</span></div>
  <div class="ja-termo-tubo">
    <span class="ja-termo-sinal" aria-hidden="true">−</span>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="ja-termo-barra" bind:this={barra} data-interativo={interativo || undefined}
      role={interativo ? 'slider' : 'img'} tabindex={interativo ? 0 : undefined}
      aria-label={interativo ? `Palpite entre ${esquerda || 'frio'} e ${direita || 'quente'}` : `Escala de ${esquerda || 'frio'} a ${direita || 'quente'}`}
      aria-valuemin={interativo ? 0 : undefined} aria-valuemax={interativo ? 100 : undefined} aria-valuenow={interativo ? Math.round((palpite ?? 0.5) * 100) : undefined}
      onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={cima} onkeydown={tecla}>
      {#each faixas as f, k (k)}
        <span class="ja-termo-faixa" data-p={f.p} style="left: {f.a * 100}%; width: {(f.b - f.a) * 100}%">{f.b - f.a > FAIXA * 0.6 ? f.p : ''}</span>
      {/each}
      {#each marcas as m, k (k)}
        <span class="ja-termo-marca" data-minha={m.minha || undefined} style="left: {m.valor * 100}%"><b>{m.rotulo}</b></span>
      {/each}
      {#if palpite !== null}
        <span class="ja-termo-marca ja-termo-palpite" style="left: {palpite * 100}%" aria-hidden="true"><b>?</b></span>
      {/if}
    </div>
    <span class="ja-termo-sinal" aria-hidden="true">+</span>
  </div>
</div>
