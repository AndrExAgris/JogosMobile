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
  import { sentir, vibrar } from '../../lib/sensacao.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'despenca';
  const s = new Sessao<Record<string, never>, EstadoDespenca>(ID, { tempoReal: true, semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Encaixe as peças e feche linhas' }];
  const COMO = [
    'As peças caem no poço. Encaixe-as para completar linhas inteiras, que somem. A partida acaba quando a pilha chega ao topo.',
    'Dois controles, à escolha no botão embaixo. Gestos: em qualquer lugar da tela de jogo (no poço ou embaixo dele, onde o dedo não cobre nada), arraste para os lados e a peça vai junto, uma coluna por vez; arraste para baixo para descer mais rápido; deslize rápido para baixo e ela cai direto. Um toque curto gira a peça (na metade esquerda para a esquerda, na direita para a direita); deslizar para cima ou tocar na caixa "Guardada" guarda a peça (uma troca por peça).',
    'Botões: setas para os lados e para baixo (segurar repete, como num controle), girar para cada lado, Cair e Guardar. No teclado: setas, Z e X para girar, espaço para cair e C para guardar.',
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
        // Partida retomada volta pausada: a peça não cai antes de a pessoa estar pronta.
        pausado = s.retomada;
        limpas = null;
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

  /** Linhas que acabaram de fechar: um clarão no lugar delas e os pontos ganhos subindo. */
  let limpas: { linhas: number[]; t0: number } | null = null;
  const CLARAO = 280;
  let ganho = $state({ n: 0, id: 0 });
  function eventos(ev: EventoDespenca[]) {
    if (!jogo || !ev.length) return;
    if (ev.includes('quatro') || ev.includes('linha')) {
      const n = jogo.limpas?.length ?? 1;
      limpas = { linhas: jogo.limpas ?? [], t0: performance.now() };
      ganho = { n: [0, 100, 300, 500, 800][n] * (Math.floor((jogo.linhas - n) / 10) + 1), id: ganho.id + 1 };
    }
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
    if (limpas) {
      const f = (performance.now() - limpas.t0) / CLARAO;
      if (f >= 1) limpas = null;
      else {
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.75 * (1 - f);
        for (const y of limpas.linhas) ctx.fillRect((COLUNAS / 2) * f, y, COLUNAS * (1 - f), 1);
        ctx.globalAlpha = 1;
      }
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

  // Esquema de controle (15/12/2026): Gestos (padrão, como no Tetris oficial de celular) ou Botões.
  const CHAVE_CONTROLE = 'ja-despenca-controle';
  let controle = $state<'gestos' | 'botoes'>((() => { try { return localStorage.getItem(CHAVE_CONTROLE) === 'botoes' ? 'botoes' : 'gestos'; } catch { return 'gestos'; } })());
  function trocarControle() {
    controle = controle === 'gestos' ? 'botoes' : 'gestos';
    try { localStorage.setItem(CHAVE_CONTROLE, controle); } catch { /* sem armazenamento */ }
  }
  // Botões com repetição ao segurar: espera DAS e depois repete a cada ARR (valores comuns dos jogos de blocos).
  const DAS = 170, ARR = 50;
  let repete: ReturnType<typeof setTimeout> | undefined;
  function segurarBotao(ev: PointerEvent, f: () => void, repetir = true) {
    ev.preventDefault();
    ev.stopPropagation();
    if (pausado) { pausado = false; return; }
    f();
    clearTimeout(repete);
    if (!repetir) return;
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    const rodar = () => { f(); repete = setTimeout(rodar, ARR); };
    repete = setTimeout(rodar, DAS);
  }
  function soltarBotao() { clearTimeout(repete); }

  // Gestos na área de jogo inteira (poço e espaço embaixo), com o eixo decidido nos primeiros pixels. Se o dedo
  // anda bem na outra direção depois, o eixo troca (dá para descer e depois ajustar para o lado sem soltar).
  let area = $state<HTMLDivElement>();
  let gesto: { id: number; x0: number; y0: number; t0: number; xIni: number; eixo: '' | 'x' | 'y'; usadoX: number; usadoY: number; hist: [number, number][]; mexeu: boolean } | null = null;
  /** Passo do arrasto: uma casa do poço, mas nunca menos de 20 px (casas pequenas deixavam a peça nervosa). */
  function tamCasa() { return Math.max(20, tela ? tela.getBoundingClientRect().width / COLUNAS : 30); }
  function baixo(ev: PointerEvent) {
    if (!area || !jogo || s.terminou) return;
    ev.preventDefault();
    if (pausado) { pausado = false; return; }
    area.setPointerCapture(ev.pointerId);
    gesto = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, t0: performance.now(), xIni: ev.clientX, eixo: '', usadoX: 0, usadoY: 0, hist: [[performance.now(), ev.clientY]], mexeu: false };
  }
  function moverDedo(ev: PointerEvent) {
    const g = gesto;
    if (!g || ev.pointerId !== g.id || !jogo) return;
    const c = tamCasa();
    let dx = ev.clientX - g.x0, dy = ev.clientY - g.y0;
    g.hist.push([performance.now(), ev.clientY]);
    if (g.hist.length > 8) g.hist.shift();
    if (!g.eixo && Math.hypot(dx, dy) > 12) { g.eixo = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; g.mexeu = true; }
    // Troca de eixo: a outra direção passou de 1,5 casa desde a última origem.
    if (g.eixo === 'y' && Math.abs(dx) > c * 1.5 && Math.abs(dx) > Math.abs(dy - g.usadoY * c)) { g.eixo = 'x'; g.x0 = ev.clientX - Math.sign(dx) * c; g.usadoX = 0; dx = ev.clientX - g.x0; }
    else if (g.eixo === 'x' && dy > c * 1.5 && dy > Math.abs(dx - g.usadoX * c)) { g.eixo = 'y'; g.y0 = ev.clientY - c; g.usadoY = 0; dy = ev.clientY - g.y0; }
    if (g.eixo === 'x') {
      // Uma coluna por casa arrastada: a peça acompanha o dedo.
      const alvo = Math.trunc(dx / c);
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
    if (!g.mexeu) {
      if (agora - g.t0 < 350) {
        // Toque: gira para o lado da metade tocada.
        const r = area!.getBoundingClientRect();
        if (g.xIni < r.left + r.width / 2) acao.antihorario(); else acao.horario();
      }
      return;
    }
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
  // Ajuda ou confirmação por cima do campo: pausa (24/12/2026; antes o jogo seguia atrás da janela).
  $effect(() => { if (s.coberta) untrack(() => { if (jogo && !pausado && !s.terminou) pausar(); }); });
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
  textoFim={`${placar.linhas} ${placar.linhas === 1 ? 'linha feita' : 'linhas feitas'}.`}>
  {#snippet faixa()}
    <button class="botao botao-icone ja-arcade-pausa" type="button" disabled={!!s.terminou} onclick={pausar} aria-label={pausado ? 'Continuar' : 'Pausar'}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} />
    </button>
    <span class="ja-placar-item"><span class="ja-numero">{placar.pontos.toLocaleString('pt-BR')}</span> pts</span>
  {/snippet}
  {#snippet centro()}
    <span class="ja-placar-item"><span class="ja-numero">{placar.linhas}</span> {placar.linhas === 1 ? 'linha' : 'linhas'} · vel. {placar.velocidade + 1}</span>
  {/snippet}
  <div class="ja-arcade" bind:this={area} role="application" aria-label="Despenca: arraste para mover, toque para girar, deslize para baixo para cair"
    onpointerdown={controle === 'gestos' ? baixo : undefined} onpointermove={moverDedo} onpointerup={cima} onpointercancel={() => (gesto = null)} oncontextmenu={(e) => e.preventDefault()}>
    <div class="ja-despenca">
      <div class="ja-despenca-poco">
        <canvas bind:this={tela} class="ja-arcade-tela" aria-hidden="true"></canvas>
        {#key ganho.id}{#if ganho.id && !s.terminou}<span class="ja-despenca-ganho" aria-hidden="true">+{ganho.n.toLocaleString('pt-BR')}</span>{/if}{/key}
        {#if pausado && !s.terminou}<span class="ja-arcade-aviso">Pausado: toque para continuar</span>{/if}
      </div>
      <div class="ja-despenca-coluna">
      <div class="ja-despenca-lado">
        <canvas bind:this={lado} aria-label="Peça guardada e próximas peças"></canvas>
        <span style="top: 0">Guardada</span>
        <span style="top: 28.6%">Próximas</span>
        <button class="ja-despenca-guarda" type="button" tabindex="-1" aria-label="Guardar a peça" onpointerdown={(e) => segurarBotao(e, acao.guardar, false)}></button>
      </div>
      <span class="ja-despenca-recorde">Recorde<br />{Math.max(recorde, placar.pontos).toLocaleString('pt-BR')}</span>
      </div>
    </div>
    {#if controle === 'botoes'}
      <div class="ja-despenca-botoes" data-esquema="botoes">
        <button class="botao" type="button" aria-label="Guardar a peça" onpointerdown={(e) => segurarBotao(e, acao.guardar, false)}><Icone nome="transfer" /></button>
        <button class="botao" type="button" aria-label="Girar para a esquerda" onpointerdown={(e) => segurarBotao(e, acao.antihorario, false)}><Icone nome="rotate" /></button>
        <button class="botao" type="button" aria-label="Girar para a direita" onpointerdown={(e) => segurarBotao(e, acao.horario, false)}><Icone nome="rotate-clockwise" /></button>
        <button class="botao botao-primario" type="button" aria-label="Cair direto" onpointerdown={(e) => segurarBotao(e, acao.cair, false)}><Icone nome="arrow-bar-to-down" /></button>
        <button class="botao ja-despenca-seta" type="button" aria-label="Para a esquerda" onpointerdown={(e) => segurarBotao(e, acao.esquerda)} onpointerup={soltarBotao} onpointercancel={soltarBotao}><Icone nome="chevron-left" /></button>
        <button class="botao ja-despenca-seta" type="button" aria-label="Descer" onpointerdown={(e) => segurarBotao(e, acao.descer)} onpointerup={soltarBotao} onpointercancel={soltarBotao}><Icone nome="chevron-down" /></button>
        <button class="botao ja-despenca-seta" type="button" aria-label="Para a direita" onpointerdown={(e) => segurarBotao(e, acao.direita)} onpointerup={soltarBotao} onpointercancel={soltarBotao}><Icone nome="chevron-right" /></button>
      </div>
    {:else}
      <div class="ja-despenca-botoes">
        <button class="botao" type="button" aria-label="Guardar a peça" onpointerdown={(e) => segurarBotao(e, acao.guardar, false)}><Icone nome="transfer" /></button>
        <button class="botao" type="button" aria-label="Girar para a esquerda" onpointerdown={(e) => segurarBotao(e, acao.antihorario, false)}><Icone nome="rotate" /></button>
        <button class="botao" type="button" aria-label="Girar para a direita" onpointerdown={(e) => segurarBotao(e, acao.horario, false)}><Icone nome="rotate-clockwise" /></button>
        <button class="botao botao-primario" type="button" aria-label="Cair direto" onpointerdown={(e) => segurarBotao(e, acao.cair, false)}><Icone nome="arrow-bar-to-down" /></button>
      </div>
    {/if}
    <button class="botao ja-cobra-troca" type="button" onclick={trocarControle} onpointerdown={(e) => e.stopPropagation()}>
      <Icone nome={controle === 'gestos' ? 'device-gamepad-2' : 'hand-move'} /><span>{controle === 'gestos' ? 'Usar botões' : 'Usar gestos'}</span>
    </button>
  </div>
</Casca>
