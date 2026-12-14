<script lang="ts">
  /*
   * Pinball (14/12/2026, Arcade): uma mesa, 3 bolas. Controles pensados para o celular em pé: a tela é
   * dividida ao meio; tocar e segurar na metade esquerda levanta o flipper esquerdo, na direita o direito
   * (os dois ao mesmo tempo funcionam, cada dedo é acompanhado). Com a bola no lançador, segurar na
   * metade direita puxa a mola (quanto mais tempo, mais forte, até 1 s) e soltar lança.
   * A física roda no núcleo com subpassos; aqui só se desenha e se lê o toque.
   */
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { ALTURA, CURSO_MOLA, GEOMETRIA, LANCADOR, LARGURA, PAREDES, PORTA, RAIO, avancar, flipperAlto, novoPinball, pontaFlipper, puxar, type EstadoPinball } from '@ja/nucleo-acao/pinball';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'pinball';
  const s = new Sessao<Record<string, never>, EstadoPinball>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Uma mesa, 3 bolas' }];
  const COMO = [
    'Mantenha a bola na mesa com os flippers e some pontos. São 3 bolas; quando a bola cai entre os flippers, vem a próxima.',
    'Toque e segure na metade esquerda da tela para levantar o flipper esquerdo, e na metade direita para o direito. Dá para usar os dois ao mesmo tempo. Rebater com a ponta do flipper manda a bola mais longe.',
    'Para lançar, segure na metade direita da tela com a bola no lançador (embaixo, à direita) e solte: quanto mais tempo segurar, mais forte.',
    'Bumpers (os círculos) valem 100, os estilingues acima dos flippers 10. Acender as três luzes do alto vale 1.000 e sobe o multiplicador (até 5×), que volta a 1× quando a bola cai.',
  ];

  let jogo: EstadoPinball | null = null;
  let placar = $state({ pontos: 0, bolas: 3, multiplicador: 1, noLancador: true });
  let pausado = $state(false);
  let recorde = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let cores: Record<string, string> = {};

  function escolher() {
    void s.comecar('classico', 'Pinball', () => ({ quebra: {}, estado: novoPinball() }));
  }

  $effect(() => {
    const e = s.estado, fase = s.fase;
    untrack(() => {
      if (fase === 'jogo' && e && !jogo) {
        jogo = structuredClone($state.snapshot(e)) as EstadoPinball;
        // Ao retomar, a bola volta ao lançador (não dá para guardar a bola no meio do voo).
        if (!jogo.noLancador) { jogo.noLancador = true; jogo.naMesa = false; jogo.bola = { x: LANCADOR[0], y: LANCADOR[1], vx: 0, vy: 0 }; }
        jogo.puxando = false; jogo.carga = 0;
        jogo.flippers.forEach((f) => (f.alto = false));
        pausado = false;
        sincronizar();
        void lerEstatisticas(ID).then((t) => (recorde = t[s.variante]?.melhorPontuacao ?? 0));
        comecarLaco();
      }
      if (fase !== 'jogo') { jogo = null; pararLaco(); }
    });
  });

  function sincronizar() {
    if (!jogo) return;
    const p = placar;
    if (p.pontos !== jogo.pontos || p.bolas !== jogo.bolas || p.multiplicador !== jogo.multiplicador || p.noLancador !== jogo.noLancador) {
      placar = { pontos: jogo.pontos, bolas: jogo.bolas, multiplicador: jogo.multiplicador, noLancador: jogo.noLancador };
    }
  }
  function guardar() { if (jogo) s.mudar(structuredClone(jogo), false); }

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
        if (ev.includes('luzes')) sentir('vitoria');
        else if (ev.includes('bumper')) vibrar(14);
        else if (ev.includes('estilingue')) vibrar(10);
        if (ev.includes('perdeu')) { sentir('erro'); guardar(); }
        sincronizar();
        if (jogo.fim) { guardar(); void s.terminar('derrota'); }
      } else if (placar.noLancador !== jogo.noLancador) sincronizar();
    }
    desenhar();
    quadro = requestAnimationFrame(laco);
  }

  function lerCores() {
    if (!tela) return;
    const st = getComputedStyle(tela);
    for (const c of ['primaria', 'texto', 'texto-2', 'superficie', 'borda', 'fundo', 'secundaria']) cores[c] = st.getPropertyValue(`--${c}`).trim() || '#888';
    for (const c of ['teal', 'gold', 'wine', 'violet', 'orange']) cores[c] = st.getPropertyValue(`--primitive-color-${c}-action`).trim() || '#888';
  }

  function desenhar() {
    if (!tela || !jogo) return;
    const ctx = tela.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(tela.clientWidth * dpr), h = Math.round(tela.clientHeight * dpr);
    if (tela.width !== w || tela.height !== h) { tela.width = w; tela.height = h; lerCores(); }
    const k = w / LARGURA;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, LARGURA, ALTURA);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Luzes do alto.
    for (const l of jogo.luzes) {
      ctx.fillStyle = l.acesa ? cores.gold : cores.borda;
      ctx.beginPath(); ctx.arc(l.x, l.y, 7, 0, Math.PI * 2); ctx.fill();
    }
    // Estilingues: triângulos preenchidos.
    ctx.fillStyle = cores.violet;
    for (const tri of [[[62, 455], [100, 540], [62, 515]], [[306, 455], [268, 540], [306, 515]]]) {
      ctx.beginPath(); tri.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    }
    // Paredes.
    ctx.strokeStyle = cores['texto-2'];
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const sg of PAREDES) { ctx.moveTo(sg.a[0], sg.a[1]); ctx.lineTo(sg.b[0], sg.b[1]); }
    ctx.stroke();
    if (jogo.naMesa) {
      ctx.strokeStyle = cores.borda;
      ctx.beginPath(); ctx.moveTo(PORTA.a[0], PORTA.a[1]); ctx.lineTo(PORTA.b[0], PORTA.b[1]); ctx.stroke();
    }
    // Bumpers.
    for (const b of jogo.bumpers) {
      ctx.fillStyle = b.aceso > 0 ? cores.gold : cores.teal;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = cores.fundo;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    // Mola do lançador.
    const yMola = LANCADOR[1] + RAIO + jogo.carga * CURSO_MOLA * (jogo.noLancador ? 1 : 0);
    ctx.strokeStyle = cores.wine;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) { const y = yMola + ((700 - yMola) * i) / 6; ctx.lineTo(i % 2 ? 368 : 380, y); }
    ctx.stroke();
    // Flippers.
    ctx.strokeStyle = cores.primaria;
    for (const f of jogo.flippers) {
      const [tx, ty] = pontaFlipper(f);
      ctx.lineWidth = GEOMETRIA.LARG_FLIPPER * 2;
      ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(tx, ty); ctx.stroke();
    }
    // Bola.
    ctx.fillStyle = cores.texto;
    ctx.beginPath(); ctx.arc(jogo.bola.x, jogo.bola.y, RAIO, 0, Math.PI * 2); ctx.fill();
  }

  // Toque: metade esquerda e direita da área do jogo, com vários dedos.
  const dedos = new Map<number, 0 | 1>();
  let area = $state<HTMLDivElement>();
  function atualizarFlippers() {
    if (!jogo) return;
    const ladoEsq = [...dedos.values()].includes(0), ladoDir = [...dedos.values()].includes(1);
    if (jogo.noLancador) {
      flipperAlto(jogo, 0, ladoEsq);
      // Com a bola no lançador, a metade direita puxa a mola.
      const ev = puxar(jogo, ladoDir);
      if (ev === 'lancou') { vibrar(20); sincronizar(); }
      flipperAlto(jogo, 1, false);
      return;
    }
    if (jogo.flippers[0].alto !== ladoEsq && ladoEsq) vibrar(6);
    if (jogo.flippers[1].alto !== ladoDir && ladoDir) vibrar(6);
    flipperAlto(jogo, 0, ladoEsq);
    flipperAlto(jogo, 1, ladoDir);
  }
  function baixo(ev: PointerEvent) {
    if (!jogo || !area || s.terminou) return;
    ev.preventDefault();
    if (pausado) { pausado = false; anterior = performance.now(); return; }
    area.setPointerCapture(ev.pointerId);
    const r = area.getBoundingClientRect();
    dedos.set(ev.pointerId, ev.clientX - r.left < r.width / 2 ? 0 : 1);
    atualizarFlippers();
  }
  function cima(ev: PointerEvent) {
    if (!dedos.has(ev.pointerId)) return;
    dedos.delete(ev.pointerId);
    atualizarFlippers();
  }
  const teclas = new Set<string>();
  function tecla(ev: KeyboardEvent, desce: boolean) {
    if (s.fase !== 'jogo' || !jogo) return;
    const lado = ['ArrowLeft', 'z', 'a'].includes(ev.key) ? 0 : ['ArrowRight', '/', 'l', 'ArrowDown', ' '].includes(ev.key) ? 1 : -1;
    if (ev.key === 'p' && desce) { pausar(); return; }
    if (lado < 0) return;
    ev.preventDefault();
    const id = -1 - lado;
    if (desce && !teclas.has(ev.key)) { teclas.add(ev.key); dedos.set(id, lado as 0 | 1); atualizarFlippers(); }
    if (!desce) { teclas.delete(ev.key); dedos.delete(id); atualizarFlippers(); }
  }
  function pausar() {
    if (!jogo || s.terminou) return;
    pausado = !pausado;
    dedos.clear();
    atualizarFlippers();
    if (pausado) guardar();
    else anterior = performance.now();
  }
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && jogo && !pausado && !s.terminou) { pausado = true; dedos.clear(); atualizarFlippers(); guardar(); } };
  const aoTema = new MutationObserver(() => lerCores());

  onMount(async () => {
    document.addEventListener('visibilitychange', aoEsconder);
    aoTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-familia', 'data-superficie'] });
    await s.carregar();
  });
  onDestroy(() => {
    if (jogo && !jogo.fim) guardar();
    pararLaco();
    aoTema.disconnect();
    document.removeEventListener('visibilitychange', aoEsconder);
    s.destruir();
  });
</script>

<svelte:window onkeydown={(e) => tecla(e, true)} onkeyup={(e) => tecla(e, false)} />

<Casca fimNeutro sessao={s} titulo="Pinball" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Pinball" semRelogio semDesfazer
  tituloFim={s.recorde ? 'Novo recorde!' : 'Fim de jogo'}
  textoFim={`${placar.pontos.toLocaleString('pt-BR')} pontos.`}>
  {#snippet faixa()}
    <span class="ja-placar-item"><span class="ja-numero">{placar.pontos.toLocaleString('pt-BR')}</span> pontos</span>
  {/snippet}
  {#snippet centro()}
    <span class="ja-placar-item">Bola <span class="ja-numero">{Math.min(3, 4 - placar.bolas)}</span> de 3{placar.multiplicador > 1 ? ` · ${placar.multiplicador}×` : ''}</span>
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pausar}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} /><span>{pausado ? 'Continuar' : 'Pausar'}</span>
    </button>
    <span class="ja-arcade-recorde">Recorde {Math.max(recorde, placar.pontos).toLocaleString('pt-BR')}</span>
  {/snippet}
  <div class="ja-arcade">
    <div class="ja-pinball" bind:this={area} role="application" aria-label="Mesa do Pinball: segure à esquerda ou à direita para os flippers"
      onpointerdown={baixo} onpointerup={cima} onpointercancel={cima} oncontextmenu={(e) => e.preventDefault()}>
      <canvas bind:this={tela} class="ja-arcade-tela"></canvas>
      {#if pausado && !s.terminou}<span class="ja-arcade-aviso">Pausado: toque para continuar</span>
      {:else if placar.noLancador && !s.terminou}<span class="ja-arcade-aviso ja-pinball-dica">Segure à direita e solte para lançar</span>{/if}
    </div>
  </div>
</Casca>
