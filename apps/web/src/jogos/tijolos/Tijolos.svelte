<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { ALTURA, FASES, GEOMETRIA, LARGURA, avancar, lancar, moverRaquete, novoBreakout, type EstadoBreakout, type Nivel } from '@ja/nucleo-acao/breakout';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'tijolos';
  const s = new Sessao<{ nivel: Nivel }, EstadoBreakout>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Bola lenta, raquete larga, 5 vidas' },
    { id: 'medio', titulo: 'Médio', descricao: '3 vidas' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Bola rápida, raquete curta' },
  ];
  const COMO = [
    'Derrube todos os tijolos com a bola, sem deixá-la cair. São 5 fases, cada uma um pouco mais rápida.',
    'Arraste o dedo em qualquer lugar do campo: a raquete segue o dedo de um lado para o outro. Toque para soltar a bola.',
    'O ângulo da bola depende de onde ela bate na raquete: no meio sobe reto, nas pontas sai bem inclinada.',
    'Os tijolos com borda grossa aguentam duas batidas. Os de cima valem mais, e cada vida que sobra no fim de uma fase dá 100 pontos.',
  ];

  let jogo: EstadoBreakout | null = null;
  /** Cópia para a interface (pontos, vidas, fase), atualizada só quando muda. */
  let placar = $state({ pontos: 0, vidas: 0, fase: 1, presa: true });
  let pausado = $state(false);
  let recorde = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let cores: Record<string, string> = {};

  function escolher(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { nivel: id as Nivel }, estado: novoBreakout(id as Nivel) }));
  }

  $effect(() => {
    const e = s.estado, fase = s.fase;
    untrack(() => {
      if (fase === 'jogo' && e && !jogo) {
        jogo = structuredClone($state.snapshot(e)) as EstadoBreakout;
        // Ao retomar, a bola volta para a raquete.
        if (!jogo.bola.presa) jogo = { ...moverRaquete({ ...jogo, bola: { ...jogo.bola, presa: true } }, jogo.raquete.x) };
        sincronizar();
        void lerEstatisticas(ID).then((t) => (recorde = t[s.variante]?.melhorPontuacao ?? 0));
        comecarLaco();
      }
      if (fase !== 'jogo') { jogo = null; pararLaco(); }
    });
  });

  function sincronizar() {
    if (!jogo) return;
    if (placar.pontos !== jogo.pontos || placar.vidas !== jogo.vidas || placar.fase !== jogo.fase || placar.presa !== jogo.bola.presa) {
      placar = { pontos: jogo.pontos, vidas: jogo.vidas, fase: jogo.fase, presa: jogo.bola.presa };
    }
  }
  function guardar() {
    if (jogo) s.mudar(structuredClone(jogo), false);
  }

  let quadro = 0, anterior = 0, rodando = false;
  function comecarLaco() {
    if (rodando) return;
    rodando = true;
    anterior = performance.now();
    quadro = requestAnimationFrame(laco);
  }
  function pararLaco() { rodando = false; cancelAnimationFrame(quadro); }
  function laco(t: number) {
    if (!rodando || !jogo) return;
    const dt = Math.min((t - anterior) / 1000, 0.05);
    anterior = t;
    if (!pausado && !s.terminou) {
      const ev = avancar(jogo, dt);
      if (ev.length) {
        if (ev.includes('quebrou')) sentir('peca');
        else if (ev.includes('tijolo') || ev.includes('raquete')) vibrar(8);
        if (ev.includes('perdeu')) { sentir('erro'); guardar(); }
        if (ev.includes('fase')) { sentir('vitoria'); guardar(); }
        sincronizar();
        if (jogo.fim) { guardar(); void s.terminar(jogo.fim); }
      }
    }
    desenhar();
    quadro = requestAnimationFrame(laco);
  }

  function lerCores() {
    if (!tela) return;
    const st = getComputedStyle(tela);
    for (const c of ['wine', 'orange', 'violet', 'abyssal', 'teal', 'emerald', 'fern']) {
      cores[c] = st.getPropertyValue(`--primitive-color-${c}-action`).trim() || '#888';
    }
    for (const c of ['primaria', 'texto', 'superficie', 'borda', 'secundaria', 'fundo']) {
      cores[c] = st.getPropertyValue(`--${c}`).trim() || '#888';
    }
  }
  const LINHAS = ['wine', 'orange', 'violet', 'abyssal', 'teal', 'emerald', 'fern'];

  function desenhar() {
    if (!tela || !jogo) return;
    const ctx = tela.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = tela.clientWidth, h = tela.clientHeight;
    if (tela.width !== Math.round(w * dpr)) { tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr); lerCores(); }
    const k = (w * dpr) / LARGURA;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, LARGURA, ALTURA);
    for (const t of jogo.tijolos) {
      ctx.fillStyle = cores[LINHAS[t.linha % LINHAS.length]];
      ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 3); ctx.fill();
      if (t.vida > 1) {
        ctx.strokeStyle = cores.texto; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(t.x + 1.5, t.y + 1.5, t.w - 3, t.h - 3, 2); ctx.stroke();
      }
    }
    const r = jogo.raquete;
    ctx.fillStyle = cores.primaria;
    ctx.beginPath(); ctx.roundRect(r.x - r.w / 2, GEOMETRIA.Y_RAQUETE, r.w, GEOMETRIA.ALT_RAQUETE, 4); ctx.fill();
    ctx.fillStyle = cores.texto;
    ctx.beginPath(); ctx.arc(jogo.bola.x, jogo.bola.y, GEOMETRIA.RAIO, 0, Math.PI * 2); ctx.fill();
  }

  // Toque: a raquete segue o dedo; um toque curto (sem arrastar) solta a bola.
  let dedo: { id: number; x0: number; arrastou: boolean } | null = null;
  function xLogico(ev: PointerEvent) {
    const r = tela!.getBoundingClientRect();
    return ((ev.clientX - r.left) / r.width) * LARGURA;
  }
  function baixo(ev: PointerEvent) {
    if (!jogo || !tela) return;
    dedo = { id: ev.pointerId, x0: ev.clientX, arrastou: false };
    tela.setPointerCapture(ev.pointerId);
    if (pausado) pausado = false;
  }
  function mover(ev: PointerEvent) {
    if (!jogo || !dedo || ev.pointerId !== dedo.id) return;
    if (Math.abs(ev.clientX - dedo.x0) > 6) dedo.arrastou = true;
    jogo = moverRaquete(jogo, xLogico(ev));
  }
  function cima(ev: PointerEvent) {
    if (!jogo || !dedo || ev.pointerId !== dedo.id) return;
    if (!dedo.arrastou) { jogo = lancar(jogo); sincronizar(); }
    dedo = null;
  }
  function tecla(ev: KeyboardEvent) {
    if (s.fase !== 'jogo' || !jogo) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'a') { jogo = moverRaquete(jogo, jogo.raquete.x - 22); ev.preventDefault(); }
    if (ev.key === 'ArrowRight' || ev.key === 'd') { jogo = moverRaquete(jogo, jogo.raquete.x + 22); ev.preventDefault(); }
    if (ev.key === ' ' || ev.key === 'ArrowUp') { jogo = lancar(jogo); sincronizar(); ev.preventDefault(); }
    if (ev.key === 'p') pausar();
  }
  function pausar() {
    pausado = !pausado;
    if (pausado) guardar();
  }
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && jogo && !pausado) { pausado = true; guardar(); } };
  const aoTema = new MutationObserver(() => lerCores());

  onMount(async () => {
    document.addEventListener('visibilitychange', aoEsconder);
    aoTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-familia', 'data-superficie'] });
    await s.carregar();
  });
  onDestroy(() => {
    guardar();
    pararLaco();
    aoTema.disconnect();
    document.removeEventListener('visibilitychange', aoEsconder);
    s.destruir();
  });
</script>

<svelte:window onkeydown={tecla} />

<Casca fimNeutro sessao={s} titulo="Quebra-Tijolos" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível" semRelogio semDesfazer
  tituloFim={s.terminou === 'vitoria' ? (s.recorde ? 'Novo recorde!' : 'Todas as fases!') : s.recorde ? 'Novo recorde!' : 'Fim de jogo'}
  textoFim={`${placar.pontos.toLocaleString('pt-BR')} pontos, até a fase ${placar.fase} de ${FASES.length}.`}>
  {#snippet faixa()}
    <span class="ja-placar-item"><span class="ja-numero">{placar.pontos.toLocaleString('pt-BR')}</span> pontos</span>
  {/snippet}
  {#snippet centro()}
    <span class="ja-placar-item">Fase <span class="ja-numero">{placar.fase}</span> · <span class="tij-vidas" aria-label="{placar.vidas} vidas">{#each { length: placar.vidas } as _, i (i)}<Icone nome="heart" preenchido pequeno />{/each}</span></span>
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pausar}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} /><span>{pausado ? 'Continuar' : 'Pausar'}</span>
    </button>
    <span class="tij-recorde">Recorde {Math.max(recorde, placar.pontos).toLocaleString('pt-BR')}</span>
  {/snippet}
  <div class="ja-centro">
    <div class="tij-campo">
      <canvas bind:this={tela} class="tij-tela" aria-label="Campo do Quebra-Tijolos: arraste para mover a raquete, toque para soltar a bola"
        onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={() => (dedo = null)}></canvas>
      {#if pausado && !s.terminou}<span class="tij-aviso">Pausado: toque para continuar</span>
      {:else if placar.presa && !s.terminou}<span class="tij-aviso">Toque para soltar a bola</span>{/if}
    </div>
  </div>
</Casca>

<style>
  .tij-campo {
    --w: min(calc(100vw - 2 * var(--grade-margem-compacta)), calc((var(--altura-tela, 100dvh) - 250px) * 0.75), 480px);
    position: relative; width: var(--w); aspect-ratio: 3 / 4;
  }
  .tij-tela {
    display: block; width: 100%; height: 100%; border-radius: var(--raio-painel); touch-action: none;
    background: linear-gradient(color-mix(in oklab, var(--texto) 4%, var(--superficie)), var(--superficie));
    box-shadow: inset 0 0 0 2px var(--borda);
  }
  .tij-aviso {
    position: absolute; left: 50%; top: 62%; translate: -50% 0; pointer-events: none; white-space: nowrap;
    padding: 6px 12px; border-radius: var(--raio-controle); background: color-mix(in oklab, var(--fundo) 85%, transparent);
    font: 600 0.9rem/1.3 var(--font-interface); color: var(--texto);
  }
  .tij-vidas { display: inline-flex; gap: 2px; vertical-align: -2px; color: var(--erro); }
  .tij-recorde { color: var(--texto-secundario, var(--texto)); font: 500 0.9rem/1 var(--font-interface); align-self: center; }
</style>
