<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { ALTURA, GEOMETRIA, LARGURA, avancar, lancar, moverRaquete, novoBreakout, type EstadoBreakout } from '@ja/nucleo-acao/breakout';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/sensacao.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'tijolos';
  // Arcade (14/12/2026): sempre o mesmo jogo, sem níveis nem fases; a parede é sorteada a cada partida.
  const s = new Sessao<Record<string, never>, EstadoBreakout>(ID, { tempoReal: true, semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Parede sorteada, 3 vidas' }];
  const COMO = [
    'Derrube todos os tijolos com a bola, sem deixá-la cair. Cada partida tem uma parede diferente, e você tem 3 vidas.',
    'Arraste o dedo na faixa embaixo da raquete (ou em qualquer lugar do campo): a raquete anda o quanto o dedo anda, sem pular para onde você tocou, então o dedo nunca cobre a raquete. Toque para soltar a bola.',
    'O ângulo da bola depende de onde ela bate na raquete: no meio sobe reto, nas pontas sai bem inclinada.',
    'Os tijolos com borda grossa aguentam duas batidas. Os de cima valem mais, e cada vida que sobra quando a parede cai dá 100 pontos.',
  ];

  let jogo: EstadoBreakout | null = null;
  /** Cópia para a interface (pontos, vidas, fase), atualizada só quando muda. */
  let placar = $state({ pontos: 0, vidas: 0, presa: true });
  let pausado = $state(false);
  let recorde = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let cores: Record<string, string> = {};

  function escolher() {
    void s.comecar('classico', 'Quebra-Tijolos', () => ({ quebra: {}, estado: novoBreakout(criarAleatorio(sementeNova())) }));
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
    if (placar.pontos !== jogo.pontos || placar.vidas !== jogo.vidas || placar.presa !== jogo.bola.presa) {
      placar = { pontos: jogo.pontos, vidas: jogo.vidas, presa: jogo.bola.presa };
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
      const antes = jogo.tijolos.slice();
      const ev = avancar(jogo, dt);
      if (ev.length) {
        if (ev.includes('quebrou')) {
          sentir('peca');
          for (const x of antes) if (!jogo.tijolos.includes(x)) sumindo.push({ ...x, t0: t });
        }
        else if (ev.includes('tijolo') || ev.includes('raquete')) vibrar(8);
        if (ev.includes('perdeu')) { sentir('erro'); guardar(); }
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
  /** Tijolos que acabaram de cair: crescem um pouco e somem. */
  let sumindo: { x: number; y: number; w: number; h: number; linha: number; t0: number }[] = [];
  const SUMIR = 200;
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
    const agora = performance.now();
    sumindo = sumindo.filter((x) => agora - x.t0 < SUMIR);
    for (const x of sumindo) {
      const p = Math.max(0, (agora - x.t0) / SUMIR), g = p * 5;
      ctx.globalAlpha = (1 - p) * 0.7;
      ctx.fillStyle = cores[LINHAS[x.linha % LINHAS.length]];
      ctx.beginPath(); ctx.roundRect(x.x - g, x.y - g, x.w + 2 * g, x.h + 2 * g, 4); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const r = jogo.raquete;
    ctx.fillStyle = cores.primaria;
    ctx.beginPath(); ctx.roundRect(r.x - r.w / 2, GEOMETRIA.Y_RAQUETE, r.w, GEOMETRIA.ALT_RAQUETE, 4); ctx.fill();
    ctx.fillStyle = cores.texto;
    ctx.beginPath(); ctx.arc(jogo.bola.x, jogo.bola.y, GEOMETRIA.RAIO, 0, Math.PI * 2); ctx.fill();
  }

  // Toque (15/12/2026, como nos Breakout de celular): a raquete anda o quanto o dedo anda (movimento
  // relativo, com um pequeno ganho para chegar às bordas sem atravessar a tela), em qualquer lugar do campo
  // ou na faixa livre embaixo dela, onde o dedo não cobre nada. Um toque curto, sem arrastar, solta a bola.
  const GANHO = 1.2;
  let dedo: { id: number; x0: number; ultimo: number; arrastou: boolean } | null = null;
  let campo = $state<HTMLDivElement>();
  function baixo(ev: PointerEvent) {
    if (!jogo || !campo) return;
    if (dedo) return; // um dedo de cada vez
    ev.preventDefault();
    dedo = { id: ev.pointerId, x0: ev.clientX, ultimo: ev.clientX, arrastou: false };
    campo.setPointerCapture(ev.pointerId);
    if (pausado) pausado = false;
  }
  function mover(ev: PointerEvent) {
    if (!jogo || !dedo || !tela || ev.pointerId !== dedo.id) return;
    if (Math.abs(ev.clientX - dedo.x0) > 6) dedo.arrastou = true;
    const dx = ((ev.clientX - dedo.ultimo) / tela.getBoundingClientRect().width) * LARGURA * GANHO;
    dedo.ultimo = ev.clientX;
    if (dx) jogo = moverRaquete(jogo, jogo.raquete.x + dx);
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
  // Ajuda ou confirmação por cima do campo: pausa (24/12/2026; antes o jogo seguia atrás da janela).
  $effect(() => { if (s.coberta) untrack(() => { if (jogo && !pausado && !s.terminou && !jogo.bola.presa) pausar(); }); });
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

<Casca fimNeutro sessao={s} titulo="Quebra-Tijolos" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Quebra-Tijolos" semRelogio semDesfazer
  tituloFim={s.recorde ? 'Novo recorde!' : s.terminou === 'vitoria' ? 'Parede no chão!' : 'Fim de jogo'}
  textoFim={s.terminou === 'vitoria' ? `Com ${placar.vidas} ${placar.vidas === 1 ? 'vida sobrando' : 'vidas sobrando'}.` : ''}>
  {#snippet faixa()}
    <button class="botao botao-icone tij-pausa" type="button" disabled={!!s.terminou} onclick={pausar} aria-label={pausado ? 'Continuar' : 'Pausar'}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} />
    </button>
    <span class="ja-placar-item"><span class="ja-numero">{placar.pontos.toLocaleString('pt-BR')}</span> pontos</span>
  {/snippet}
  {#snippet centro()}
    <span class="ja-placar-item"><span class="tij-vidas" aria-label="{placar.vidas} vidas">{#each { length: placar.vidas } as _, i (i)}<Icone nome="heart" preenchido pequeno />{/each}</span></span>
  {/snippet}
  <div class="ja-centro">
    <div class="tij-campo" bind:this={campo} role="application" aria-label="Campo do Quebra-Tijolos: arraste para mover a raquete, toque para soltar a bola"
      onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={() => (dedo = null)} oncontextmenu={(e) => e.preventDefault()}>
      <canvas bind:this={tela} class="tij-tela"></canvas>
      <div class="tij-faixa" aria-hidden="true">
        <span class="tij-pegador"><Icone nome="arrows-horizontal" /></span>
        <span class="tij-recorde">Recorde {Math.max(recorde, placar.pontos).toLocaleString('pt-BR')}</span>
      </div>
      {#if pausado && !s.terminou}<span class="tij-aviso">Pausado: toque para continuar</span>
      {:else if placar.presa && !s.terminou}<span class="tij-aviso">Toque para soltar a bola</span>{/if}
    </div>
  </div>
</Casca>

<style>
  .tij-campo {
    --w: min(calc(100vw - 2 * var(--grade-margem-compacta)), calc((var(--altura-tela, 100dvh) - 250px) * 0.75), 480px);
    position: relative; width: var(--w); touch-action: none; user-select: none; -webkit-user-select: none;
    border-radius: var(--raio-painel); overflow: hidden; box-shadow: inset 0 0 0 2px var(--borda);
    background: linear-gradient(color-mix(in oklab, var(--texto) 4%, var(--superficie)), var(--superficie) 85%, color-mix(in oklab, var(--fundo) 50%, var(--superficie)));
  }
  .tij-tela { display: block; width: 100%; aspect-ratio: 3 / 4; touch-action: none; }
  /* Faixa livre para o dedo, ainda dentro do campo, logo abaixo da raquete. */
  .tij-faixa {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; height: 84px;
    border-top: 1px dashed var(--borda); color: var(--texto-2);
  }
  .tij-pegador { display: inline-flex; opacity: 0.7; }
  .tij-pausa { margin-right: var(--e-2); }
  .tij-aviso {
    position: absolute; left: 50%; top: 62%; translate: -50% 0; pointer-events: none; white-space: nowrap;
    padding: 6px 12px; border-radius: var(--raio-controle); background: color-mix(in oklab, var(--fundo) 85%, transparent);
    font: 600 0.9rem/1.3 var(--font-interface); color: var(--texto);
  }
  .tij-vidas { display: inline-flex; gap: 2px; vertical-align: -2px; color: var(--erro); }
  .tij-recorde { color: var(--texto-2); font: 500 13px/1 var(--font-interface); }
</style>
