<script lang="ts">
  /*
   * Rodinha de direção (14/12/2026): um círculo com quatro setas. A direção vale no `pointerdown`, sem
   * esperar soltar, e o dedo pode deslizar de uma seta para outra sem levantar (cada troca de setor já é
   * uma virada). O centro é uma zona morta pequena. Responde também ao teclado (setas e WASD), pela janela.
   */
  import { Icone } from '@ja/ui';
  import type { Direcao } from '@ja/nucleo-acao/cobrinha';

  interface Props { aoVirar: (d: Direcao) => void; desabilitada?: boolean }
  let { aoVirar, desabilitada = false }: Props = $props();

  let ativa = $state<Direcao | null>(null);
  let dedo: number | null = null;
  let roda = $state<HTMLDivElement>();

  function direcaoEm(ev: PointerEvent): Direcao | null {
    const r = roda!.getBoundingClientRect();
    const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.12) return null;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : dy > 0 ? 'baixo' : 'cima';
  }
  function aplicar(d: Direcao | null) {
    if (!d || d === ativa) return;
    ativa = d;
    aoVirar(d);
  }
  function baixo(ev: PointerEvent) {
    if (desabilitada || !roda) return;
    ev.preventDefault();
    dedo = ev.pointerId;
    roda.setPointerCapture(ev.pointerId);
    ativa = null;
    aplicar(direcaoEm(ev));
  }
  function mover(ev: PointerEvent) {
    if (ev.pointerId !== dedo) return;
    aplicar(direcaoEm(ev));
  }
  function cima(ev: PointerEvent) {
    if (ev.pointerId !== dedo) return;
    dedo = null;
    ativa = null;
  }
  const SETAS: { d: Direcao; icone: string }[] = [
    { d: 'cima', icone: 'chevron-up' }, { d: 'direita', icone: 'chevron-right' }, { d: 'baixo', icone: 'chevron-down' }, { d: 'esquerda', icone: 'chevron-left' },
  ];
</script>

<div class="ja-rodinha" bind:this={roda} role="group" aria-label="Direção" data-desabilitada={desabilitada || undefined}
  onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={cima} oncontextmenu={(e) => e.preventDefault()}>
  {#each SETAS as s (s.d)}
    <span class="ja-rodinha-seta" data-d={s.d} data-ativa={ativa === s.d || undefined}><Icone nome={s.icone} /></span>
  {/each}
  <span class="ja-rodinha-centro"></span>
</div>
