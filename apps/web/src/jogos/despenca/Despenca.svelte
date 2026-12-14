<script lang="ts">
  /*
   * Despenca (14/12/2026, Arcade): blocos que caem, com nome e visual próprios. Controles de toque no
   * próprio poço, com o eixo travado no começo do gesto (um arrasto de lado não desce a peça sem querer):
   *  - arrastar para os lados: a peça segue o dedo, uma coluna por casa arrastada;
   *  - arrastar para baixo: desce junto com o dedo; deslizar rápido para baixo: cai direto;
   *  - toque curto: gira no sentido horário; deslizar para cima: guarda a peça.
   * Embaixo, botões para quem prefere: Guardar, girar para cada lado e Cair.
   */
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova, type Aleatorio } from '@ja/contrato';
  import { ALTURA_ESCONDIDA, COLUNAS, LINHAS, TIPOS, avancar, cairDireto, casa, celulas, descer, fantasma, girar, guardar, mover, novoDespenca, velocidadeAtual, type EstadoDespenca, type EventoDespenca, type Tipo } from '@ja/nucleo-acao/despenca';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'despenca';
  const s = new Sessao<Record<string, never>, EstadoDespenca>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Encaixe as peças e feche linhas' }];
  const COMO = [
    'As peças caem no poço. Encaixe-as para completar linhas inteiras, que somem. A partida acaba quando a pilha chega ao topo.',
    'No poço: arraste para os lados e a peça vai junto, uma coluna por casa; arraste para baixo para descer mais rápido; deslize rápido para baixo e ela cai direto. Um toque curto gira a peça; deslizar para cima guarda a peça para depois (uma troca por peça).',
    'Os botões embaixo fazem o mesmo: Guardar, girar para um lado ou para o outro e Cair. No teclado: setas, Z e X para girar, espaço para cair e C para guardar.',
    'A sombra mostra onde a peça vai parar, e as três próximas ficam à direita. Fechar 1, 2, 3 ou 4 linhas de uma vez vale 100, 300, 500 ou 800 pontos, vezes a velocidade. A cada 10 linhas, as peças caem mais rápido.',
  ];

  let jogo: EstadoDespenca | null = null;
  let aleatorio: Aleatorio = criarAleatorio(sementeNova());
  let placar = $state({ pontos: 0, linhas: 0, velocidade: 0 });
  let pausado = $state(false);
  let recorde = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let lado = $state<HTMLCanvasElement>();
  let cores: string[] = [];
  let corBorda = '#444';

  function escolher() {
    void s.comecar('classico', 'Despenca', () => ({ quebra: {}, estado: novoDespenca(criarAleatorio(sementeNova())) }));
  }

  $effect(() => {
    const e = s.estado, fase = s.fase;
    untrack(() => {
      if (fase === 'jogo' && e && !jogo) {
        jogo = structuredClone($state.snapshot(e)) as EstadoDespenca;
        aleatorio = criarAleatorio(sementeNova());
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
    const v = velocidadeAtual(jogo);
    if (placar.pontos !== jogo.pontos || placar.linhas !== jogo.linhas || placar.velocidade !== v) placar = { pontos: jogo.pontos, linhas: jogo.linhas, velocidade: v };
  }
  function guardarPartida() { if (jogo) s.mudar(structuredClone(jogo), false); }

  function eventos(ev: EventoDespenca[]) {
    if (!jogo || !ev.length) return;
    if (ev.includes('quatro')) sentir('vitoria');
    else if (ev.includes('linha')) sentir('peca');
    else if (ev.includes('travou')) vibrar(10);
    sincronizar();
    if (jogo.fim) { sentir('erro'); guardarPartida(); void s.terminar('derrota'); }
  }
  const ativo = () => !!jogo && !pausado && !s.terminou && !jogo.fim;
  const acao = {
    esquerda: () => { if (ativo() && mover(jogo!, -1)) vibrar(4); },
    direita: () => { if (ativo() && mover(jogo!, 1)) vibrar(4); },
    horario: () => { if (ativo() && girar(jogo!, 1)) vibrar(6); },
    antihorario: () => { if (ativo() && girar(jogo!, -1)) vibrar(6); },
    descer: () => { if (ativo() && descer(jogo!)) sincronizar(); },
    cair: () => { if (ativo()) eventos(cairDireto(jogo!, aleatorio)); },
    guardar: () => { if (ativo() && guardar(jogo!, aleatorio)) vibrar(10); },
  };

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
    const dt = Math.min(t - anterior, 100);
    anterior = t;
    if (ativo()) eventos(avancar(jogo, dt, aleatorio));
    desenhar();
    quadro = requestAnimationFrame(laco);
  }

  const FAMILIAS: Record<Tipo, string> = { I: 'teal', O: 'gold', T: 'violet', S: 'emerald', Z: 'wine', J: 'abyssal', L: 'orange' };
  function lerCores() {
    if (!tela) return;
    const st = getComputedStyle(tela);
    cores = TIPOS.map((t) => st.getPropertyValue(`--primitive-color-${FAMILIAS[t]}-action`).trim() || '#888');
    corBorda = st.getPropertyValue('--borda').trim() || '#444';
  }
  function bloco(ctx: CanvasRenderingContext2D, x: number, y: number, cor: string, alfa = 1) {
    ctx.globalAlpha = alfa;
    ctx.fillStyle = cor;
    ctx.beginPath(); ctx.roundRect(x + 0.06, y + 0.06, 0.88, 0.88, 0.16); ctx.fill();
    // Brilho em cima, para dar volume sem imitar o visual de ninguém.
    ctx.globalAlpha = alfa * 0.22;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.roundRect(x + 0.16, y + 0.14, 0.68, 0.18, 0.08); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function ajustar(c: HTMLCanvasElement) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; lerCores(); }
    return dpr;
  }
  function desenhar() {
    if (!tela || !jogo) return;
    const ctx = tela.getContext('2d');
    if (!ctx) return;
    const dpr = ajustar(tela);
    const k = (tela.clientWidth * dpr) / COLUNAS;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, COLUNAS, LINHAS);
    ctx.strokeStyle = corBorda;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let x = 1; x < COLUNAS; x++) { ctx.moveTo(x, 0); ctx.lineTo(x, LINHAS); }
    for (let y = 1; y < LINHAS; y++) { ctx.moveTo(0, y); ctx.lineTo(COLUNAS, y); }
    ctx.stroke();
    ctx.globalAlpha = 1;
    for (let y = 0; y < LINHAS; y++) for (let x = 0; x < COLUNAS; x++) {
      const v = casa(jogo, x, y);
      if (v) bloco(ctx, x, y, cores[v - 1]);
    }
    const p = jogo.peca;
    if (p && !jogo.fim) {
      const cor = cores[TIPOS.indexOf(p.tipo)];
      const f = fantasma(jogo)!;
      ctx.strokeStyle = cor;
      ctx.lineWidth = 0.08;
      for (const [cx, cy] of celulas(f.tipo, f.r)) {
        const y = f.y + cy - ALTURA_ESCONDIDA;
        if (y >= 0) { ctx.beginPath(); ctx.roundRect(f.x + cx + 0.1, y + 0.1, 0.8, 0.8, 0.14); ctx.stroke(); }
      }
      for (const [cx, cy] of celulas(p.tipo, p.r)) {
        const y = p.y + cy - ALTURA_ESCONDIDA;
        if (y >= 0) bloco(ctx, p.x + cx, y, cor);
      }
    }
    desenharLado();
  }
  /** Coluna da direita: peça guardada em cima e as três próximas embaixo. */
  function desenharLado() {
    if (!lado || !jogo) return;
    const ctx = lado.getContext('2d');
    if (!ctx) return;
    const dpr = ajustar(lado);
    const k = (lado.clientWidth * dpr) / 4;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, 4, 40);
    const mini = (t: Tipo, topo: number, escala: number, alfa: number) => {
      const c = celulas(t, 0);
      const xs = c.map(([x]) => x), ys = c.map(([, y]) => y);
      const w = Math.max(...xs) - Math.min(...xs) + 1, h = Math.max(...ys) - Math.min(...ys) + 1;
      ctx.save();
      ctx.translate(2 - (w * escala) / 2, topo + (2 - h) * escala * 0.5);
      ctx.scale(escala, escala);
      for (const [x, y] of c) bloco(ctx, x - Math.min(...xs), y - Math.min(...ys), cores[TIPOS.indexOf(t)], alfa);
      ctx.restore();
    };
    // Rótulos em HTML, por cima (texto em canvas com escala fracionária sai quebrado).
    if (jogo.guardada) mini(jogo.guardada, 1, 0.8, jogo.trocou ? 0.4 : 1);
    jogo.proximas.slice(0, 3).forEach((t, i) => mini(t, 4 + i * 2.2, i === 0 ? 0.8 : 0.62, 1));
  }

  // Gestos no poço, com o eixo decidido nos primeiros pixels.
  let gesto: { id: number; x0: number; y0: number; t0: number; eixo: '' | 'x' | 'y'; usadoX: number; usadoY: number; hist: [number, number][] } | null = null;
  function tamCasa() { return tela ? tela.getBoundingClientRect().width / COLUNAS : 30; }
  function baixo(ev: PointerEvent) {
    if (!tela || !jogo) return;
    ev.preventDefault();
    if (pausado) { pausado = false; return; }
    tela.setPointerCapture(ev.pointerId);
    gesto = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), eixo: '', usadoX: 0, usadoY: 0, hist: [[performance.now(), ev.clientY]] };
  }
  function moverDedo(ev: PointerEvent) {
    const g = gesto;
    if (!g || ev.pointerId !== g.id || !jogo) return;
    const dx = ev.clientX - g.x0, dy = ev.clientY - g.y0, c = tamCasa();
    g.hist.push([performance.now(), ev.clientY]);
    if (g.hist.length > 8) g.hist.shift();
    if (!g.eixo && Math.hypot(dx, dy) > Math.min(12, c * 0.4)) g.eixo = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (g.eixo === 'x') {
      // Uma coluna a cada 0,85 casa arrastada: a peça acompanha o dedo.
      const alvo = Math.trunc(dx / (c * 0.85));
      while (g.usadoX < alvo) { acao.direita(); g.usadoX++; }
      while (g.usadoX > alvo) { acao.esquerda(); g.usadoX--; }
    } else if (g.eixo === 'y' && dy > 0) {
      const alvo = Math.trunc(dy / c);
      while (g.usadoY < alvo) { acao.descer(); g.usadoY++; }
    }
  }
  function cima(ev: PointerEvent) {
    const g = gesto;
    if (!g || ev.pointerId !== g.id) return;
    gesto = null;
    const agora = performance.now(), dy = ev.clientY - g.y0, c = tamCasa();
    if (!g.eixo) { if (agora - g.t0 < 350) acao.horario(); return; }
    if (g.eixo !== 'y') return;
    // Velocidade nos últimos ~100 ms.
    const antigo = g.hist.find(([t]) => agora - t <= 110) ?? g.hist[0];
    const vel = (ev.clientY - antigo[1]) / Math.max(1, agora - antigo[0]);
    if (dy < -c * 1.2 && vel < -0.4) acao.guardar();
    else if (dy > c * 1.2 && vel > 0.9) acao.cair();
  }

  function tecla(ev: KeyboardEvent) {
    if (s.fase !== 'jogo' || !jogo) return;
    const m: Record<string, () => void> = {
      ArrowLeft: acao.esquerda, ArrowRight: acao.direita, ArrowDown: acao.descer, ArrowUp: acao.horario,
      x: acao.horario, z: acao.antihorario, ' ': acao.cair, c: acao.guardar,
    };
    const f = m[ev.key];
    if (f) { ev.preventDefault(); f(); }
    if (ev.key === 'p') pausar();
  }
  function pausar() {
    if (!jogo || s.terminou) return;
    pausado = !pausado;
    if (pausado) guardarPartida();
  }
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && jogo && !pausado && !s.terminou) { pausado = true; guardarPartida(); } };
  const aoTema = new MutationObserver(() => lerCores());

  onMount(async () => {
    document.addEventListener('visibilitychange', aoEsconder);
    aoTema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-familia', 'data-superficie'] });
    await s.carregar();
  });
  onDestroy(() => {
    if (jogo && !jogo.fim) guardarPartida();
    pararLaco();
    aoTema.disconnect();
    document.removeEventListener('visibilitychange', aoEsconder);
    s.destruir();
  });
</script>

<svelte:window onkeydown={tecla} />

<Casca fimNeutro sessao={s} titulo="Despenca" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Despenca" semRelogio semDesfazer
  tituloFim={s.recorde ? 'Novo recorde!' : 'Fim de jogo'}
  textoFim={`${placar.pontos.toLocaleString('pt-BR')} pontos, ${placar.linhas} ${placar.linhas === 1 ? 'linha' : 'linhas'}.`}>
  {#snippet faixa()}
    <span class="ja-placar-item"><span class="ja-numero">{placar.pontos.toLocaleString('pt-BR')}</span> pontos</span>
  {/snippet}
  {#snippet centro()}
    <span class="ja-placar-item"><span class="ja-numero">{placar.linhas}</span> linhas · vel. {placar.velocidade + 1}</span>
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pausar}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} /><span>{pausado ? 'Continuar' : 'Pausar'}</span>
    </button>
    <span class="ja-arcade-recorde">Recorde {Math.max(recorde, placar.pontos).toLocaleString('pt-BR')}</span>
  {/snippet}
  <div class="ja-arcade">
    <div class="ja-despenca">
      <div class="ja-despenca-poco">
        <canvas bind:this={tela} class="ja-arcade-tela" aria-label="Poço do Despenca: arraste para mover, toque para girar, deslize para baixo para cair"
          onpointerdown={baixo} onpointermove={moverDedo} onpointerup={cima} onpointercancel={() => (gesto = null)} oncontextmenu={(e) => e.preventDefault()}></canvas>
        {#if pausado && !s.terminou}<span class="ja-arcade-aviso">Pausado: toque para continuar</span>{/if}
      </div>
      <div class="ja-despenca-lado">
        <canvas bind:this={lado} aria-label="Peça guardada e próximas peças"></canvas>
        <span style="top: 0">Guardada</span>
        <span style="top: 28.6%">Próximas</span>
      </div>
    </div>
    <div class="ja-despenca-botoes">
      <button class="botao" type="button" aria-label="Guardar a peça" onpointerdown={(e) => { e.preventDefault(); acao.guardar(); }}><Icone nome="transfer" /></button>
      <button class="botao" type="button" aria-label="Girar para a esquerda" onpointerdown={(e) => { e.preventDefault(); acao.antihorario(); }}><Icone nome="rotate" /></button>
      <button class="botao" type="button" aria-label="Girar para a direita" onpointerdown={(e) => { e.preventDefault(); acao.horario(); }}><Icone nome="rotate-clockwise" /></button>
      <button class="botao botao-primario" type="button" aria-label="Cair direto" onpointerdown={(e) => { e.preventDefault(); acao.cair(); }}><Icone nome="arrow-bar-to-down" /></button>
    </div>
  </div>
</Casca>
