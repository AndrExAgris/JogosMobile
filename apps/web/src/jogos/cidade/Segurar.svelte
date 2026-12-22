<script lang="ts">
  /** Botão que só age depois de segurado por `ms` (o preenchimento mostra o progresso). Para o host avançar fases sem toque acidental. */
  import { Icone } from '@ja/ui';

  interface Props { texto: string; icone: string; aoConcluir: () => void; ms?: number; principal?: boolean }
  let { texto, icone, aoConcluir, ms = 1000, principal = true }: Props = $props();

  let progresso = $state(0);
  let inicio = 0, quadro = 0;
  function passo(t: number) {
    progresso = Math.min(1, (t - inicio) / ms);
    if (progresso >= 1) { parar(); if (navigator.vibrate) navigator.vibrate(30); aoConcluir(); return; }
    quadro = requestAnimationFrame(passo);
  }
  function baixo(ev: PointerEvent) {
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    inicio = performance.now();
    if (navigator.vibrate) navigator.vibrate(10);
    quadro = requestAnimationFrame(passo);
  }
  function parar() { cancelAnimationFrame(quadro); progresso = 0; }
  $effect(() => () => cancelAnimationFrame(quadro));
</script>

<button class={['botao', 'ja-botao-alto', 'ja-botao-largo', 'ja-segurar', principal && 'botao-primario']} type="button" style="--p: {progresso}"
  onpointerdown={baixo} onpointerup={parar} onpointercancel={parar} onpointerleave={parar} oncontextmenu={(e) => e.preventDefault()}
  onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); aoConcluir(); } }}>
  <Icone nome={icone} /><span>{progresso > 0 ? 'Continue segurando…' : texto}</span>
</button>
