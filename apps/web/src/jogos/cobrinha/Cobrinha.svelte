<script lang="ts">
  /*
   * Cobrinha (14/12/2026, Arcade; voltou a pedido do André, agora "caprichada"). Sempre o mesmo jogo:
   * sem níveis, fases ou desbloqueios. O desenho anda entre um passo e outro a cada quadro (movimento
   * contínuo), a rodinha vira já no toque e, quando a virada chega depois da metade do intervalo, o passo
   * é adiantado para a curva sair na hora.
   */
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova, type Aleatorio } from '@ja/contrato';
  import { ADIANTAR, COLUNAS, LINHAS, intervalo, novaCobrinha, passo, virar, type Direcao, type EstadoCobrinha } from '@ja/nucleo-acao/cobrinha';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';
  import Rodinha from './Rodinha.svelte';

  const ID = 'cobrinha';
  const s = new Sessao<Record<string, never>, EstadoCobrinha>(ID, { tempoReal: true, semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [
    { id: 'classico', titulo: 'Com paredes', descricao: 'Bater na borda acaba a partida' },
    { id: 'sem-paredes', titulo: 'Sem paredes', descricao: 'Sair por um lado volta pelo outro' },
  ];
  const COMO = [
    'Guie a cobrinha até a comida. Cada comida vale 1 ponto, aumenta a cobra uma casa e deixa o passo um pouco mais rápido.',
    'Com paredes, bater na borda ou no próprio corpo acaba a partida. Sem paredes, sair por um lado faz a cobra aparecer do lado oposto, e só o próprio corpo é perigoso. Dá para seguir o próprio rabo, porque ele sai do lugar no mesmo passo.',
    'Dois controles, à escolha no botão embaixo do campo. Deslizar: passe o dedo na direção que quiser, no campo ou na área de baixo; dá para encadear viradas sem levantar o dedo. Rodinha: a direção muda no instante do toque, e dá para deslizar de uma seta para outra.',
    'Duas viradas rápidas seguidas (para fazer um "U") ficam guardadas. A partida começa no primeiro movimento. Sair do app pausa sozinho.',
  ];

  let jogo: EstadoCobrinha | null = null;
  let aleatorio: Aleatorio = criarAleatorio(sementeNova());
  let pontos = $state(0);
  let esperando = $state(true);
  let pausado = $state(false);
  let recorde = $state(0);
  let tela = $state<HTMLCanvasElement>();
  let cores: Record<string, string> = {};
  /** Hora (performance.now) do último passo. */
  let ultimoPasso = 0;

  function escolher(id: string) {
    const sem = id === 'sem-paredes';
    void s.comecar(sem ? 'sem-paredes' : 'classico', sem ? 'Sem paredes' : 'Com paredes', () => ({ quebra: {}, estado: novaCobrinha(criarAleatorio(sementeNova()), sem) }));
  }

  // Esquema de controle (15/12/2026): Deslizar (padrão, como nos Snake de celular mais bem avaliados) ou
  // Rodinha. Guardado no aparelho.
  const CHAVE_CONTROLE = 'ja-cobrinha-controle';
  let controle = $state<'deslizar' | 'rodinha'>((() => { try { return localStorage.getItem(CHAVE_CONTROLE) === 'rodinha' ? 'rodinha' : 'deslizar'; } catch { return 'deslizar'; } })());
  function trocarControle() {
    controle = controle === 'deslizar' ? 'rodinha' : 'deslizar';
    try { localStorage.setItem(CHAVE_CONTROLE, controle); } catch { /* sem armazenamento */ }
  }
  // Deslizar: basta o dedo andar LIMIAR px; a direção é a do eixo dominante. A origem passa para o ponto
  // atual a cada virada, então dá para fazer um "U" sem levantar o dedo.
  const LIMIAR = 22;
  let deslize: { id: number; x: number; y: number } | null = null;
  function deslizeBaixo(ev: PointerEvent) {
    if (controle !== 'deslizar' || s.terminou) return;
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    deslize = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  }
  function deslizeMover(ev: PointerEvent) {
    if (!deslize || ev.pointerId !== deslize.id) return;
    const dx = ev.clientX - deslize.x, dy = ev.clientY - deslize.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < LIMIAR) return;
    const d: Direcao = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : dy > 0 ? 'baixo' : 'cima';
    deslize.x = ev.clientX; deslize.y = ev.clientY;
    aoVirar(d);
  }
  function deslizeCima(ev: PointerEvent) { if (deslize && ev.pointerId === deslize.id) deslize = null; }

  $effect(() => {
    const e = s.estado, fase = s.fase;
    untrack(() => {
      if (fase === 'jogo' && e && !jogo) {
        jogo = structuredClone($state.snapshot(e)) as EstadoCobrinha;
        jogo.fila = [];
        jogo.anterior = jogo.corpo.map((c) => [...c] as [number, number]);
        aleatorio = criarAleatorio(sementeNova());
        pontos = jogo.pontos;
        esperando = true;
        pausado = false;
        void lerEstatisticas(ID).then((t) => (recorde = t[s.variante]?.melhorPontuacao ?? 0));
        comecarLaco();
      }
      if (fase !== 'jogo') { jogo = null; pararLaco(); }
    });
  });

  function guardar() { if (jogo) s.mudar(structuredClone(jogo), false); }

  function darPasso(agora: number) {
    if (!jogo) return;
    const ev = passo(jogo, aleatorio);
    ultimoPasso = agora;
    if (ev === 'comeu') { pontos = jogo.pontos; sentir('peca'); }
    if (jogo.fim) {
      sentir(ev === 'bateu' ? 'erro' : 'vitoria');
      guardar();
      void s.terminar(ev === 'bateu' ? 'derrota' : 'vitoria');
    }
  }

  function aoVirar(d: Direcao) {
    if (!jogo || s.terminou) return;
    const agora = performance.now();
    if (pausado) { pausado = false; ultimoPasso = agora; }
    if (esperando) {
      esperando = false;
      if (virar(jogo, d) || d === jogo.direcao) darPasso(agora);
      return;
    }
    if (!virar(jogo, d)) return;
    // Virada depois da metade do intervalo: o passo sai agora, para a curva acompanhar o dedo.
    if (jogo.fila.length === 1 && agora - ultimoPasso >= intervalo(jogo) * ADIANTAR) darPasso(agora);
  }

  let quadro = 0, rodando = false;
  function comecarLaco() {
    if (rodando) return;
    rodando = true;
    quadro = requestAnimationFrame(laco);
  }
  function pararLaco() { rodando = false; cancelAnimationFrame(quadro); }
  function laco(t: number) {
    if (!rodando || !jogo) return;
    if (!esperando && !pausado && !s.terminou && !jogo.fim) {
      // Mais de um passo atrasado (aba travou): anda no máximo dois por quadro.
      let n = 0;
      while (t - ultimoPasso >= intervalo(jogo) && n < 2 && !jogo.fim) { darPasso(ultimoPasso + intervalo(jogo)); n++; }
      if (t - ultimoPasso > intervalo(jogo)) ultimoPasso = t;
    }
    const p = esperando || pausado || jogo.fim ? 1 : Math.min(1, (t - ultimoPasso) / intervalo(jogo));
    desenhar(p, t);
    quadro = requestAnimationFrame(laco);
  }

  function lerCores() {
    if (!tela) return;
    const st = getComputedStyle(tela);
    for (const c of ['primaria', 'texto', 'superficie', 'borda', 'fundo', 'erro', 'texto-2']) cores[c] = st.getPropertyValue(`--${c}`).trim() || '#888';
    cores.comida = st.getPropertyValue('--primitive-color-wine-action').trim() || '#c33';
    cores.corpo = st.getPropertyValue('--primitive-color-emerald-action').trim() || '#3a6';
  }

  function desenhar(p: number, t: number) {
    if (!tela || !jogo) return;
    const ctx = tela.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = tela.clientWidth, h = tela.clientHeight;
    if (tela.width !== Math.round(w * dpr) || tela.height !== Math.round(h * dpr)) { tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr); lerCores(); }
    const c = (w * dpr) / COLUNAS;
    ctx.setTransform(c, 0, 0, c, 0, 0);
    ctx.clearRect(0, 0, COLUNAS, LINHAS);
    // Grade discreta em xadrez.
    ctx.fillStyle = cores.borda;
    ctx.globalAlpha = 0.18;
    for (let y = 0; y < LINHAS; y++) for (let x = (y % 2); x < COLUNAS; x += 2) ctx.fillRect(x, y, 1, 1);
    ctx.globalAlpha = 1;
    // Comida, pulsando.
    const pulso = 0.32 + 0.04 * Math.sin(t / 160);
    ctx.fillStyle = cores.comida;
    ctx.beginPath(); ctx.arc(jogo.comida[0] + 0.5, jogo.comida[1] + 0.5, pulso, 0, Math.PI * 2); ctx.fill();
    // Corpo: um tubo pelos centros das casas, com a cabeça e o rabo andando entre os passos.
    const a = jogo.anterior, k = jogo.corpo;
    const lerp = (u: [number, number], v: [number, number]) => [u[0] + (v[0] - u[0]) * p + 0.5, u[1] + (v[1] - u[1]) * p + 0.5];
    // Sem paredes, um passo pode atravessar a borda: os pontos são "desembrulhados" (cada um fica a uma casa
    // do anterior) e o tubo é desenhado também deslocado de uma grade inteira, para aparecer dos dois lados.
    const perto = (u: [number, number], v: [number, number]): [number, number] => {
      if (!jogo!.semParedes) return v;
      let [x, y] = v;
      while (x - u[0] > 1) x -= COLUNAS; while (u[0] - x > 1) x += COLUNAS;
      while (y - u[1] > 1) y -= LINHAS; while (u[1] - y > 1) y += LINHAS;
      return [x, y];
    };
    const pts: number[][] = [lerp(a[0], perto(a[0], k[0]))];
    let ult: [number, number] = a[0];
    for (const c of a.slice(0, -1)) { ult = perto(ult, c); pts.push([ult[0] + 0.5, ult[1] + 0.5]); }
    if (a.length >= 2) pts.push(lerp(perto(ult, a[a.length - 1]), ult));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = jogo.fim && s.terminou === 'derrota' ? cores.erro : cores.corpo;
    ctx.lineWidth = 0.72;
    const copias = jogo.semParedes ? [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [i * COLUNAS, j * LINHAS])) : [[0, 0]];
    const d = jogo.direcao;
    const [dx, dy] = d === 'cima' ? [0, -1] : d === 'baixo' ? [0, 1] : d === 'esquerda' ? [-1, 0] : [1, 0];
    for (const [ox, oy] of copias) {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + ox, y + oy) : ctx.moveTo(x + ox, y + oy)));
      ctx.stroke();
      // Olhos na direção do movimento.
      const [hx, hy] = [pts[0][0] + ox, pts[0][1] + oy];
      ctx.fillStyle = cores.fundo;
      for (const lado of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(hx + dx * 0.12 + dy * 0.17 * lado, hy + dy * 0.12 + dx * 0.17 * lado, 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = jogo.fim && s.terminou === 'derrota' ? cores.erro : cores.corpo;
    }
  }

  function tecla(ev: KeyboardEvent) {
    if (s.fase !== 'jogo') return;
    const mapa: Record<string, Direcao> = { ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esquerda', ArrowRight: 'direita', w: 'cima', s: 'baixo', a: 'esquerda', d: 'direita' };
    const d = mapa[ev.key];
    if (d) { ev.preventDefault(); aoVirar(d); }
    if (ev.key === 'p') pausar();
  }
  function pausar() {
    if (!jogo || esperando || s.terminou) return;
    pausado = !pausado;
    if (pausado) guardar();
    else ultimoPasso = performance.now();
  }
  // Ajuda ou confirmação por cima do campo: pausa (24/12/2026; antes o jogo seguia atrás da janela).
  $effect(() => { if (s.coberta) untrack(() => { if (jogo && !pausado) pausar(); }); });
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && jogo && !esperando && !pausado && !s.terminou) { pausado = true; guardar(); } };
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

<svelte:window onkeydown={tecla} />

<Casca fimNeutro sessao={s} titulo="Cobrinha" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Cobrinha" semRelogio semDesfazer
  tituloFim={s.recorde ? 'Novo recorde!' : 'Fim de jogo'}
  textoFim="">
  {#snippet faixa()}
    <button class="botao botao-icone ja-arcade-pausa" type="button" disabled={!!s.terminou || esperando} onclick={pausar} aria-label={pausado ? 'Continuar' : 'Pausar'}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} />
    </button>
    <span class="ja-placar-item"><span class="ja-numero">{pontos}</span> {pontos === 1 ? 'ponto' : 'pontos'}</span>
  {/snippet}
  {#snippet centro()}<span class="ja-arcade-recorde">Recorde {Math.max(recorde, pontos)}</span>{/snippet}
  <div class="ja-arcade" role="application" aria-label="Cobrinha: deslize para virar"
    onpointerdown={deslizeBaixo} onpointermove={deslizeMover} onpointerup={deslizeCima} onpointercancel={deslizeCima}>
    <div class="ja-cobra-campo" data-sem-paredes={s.variante === 'sem-paredes' || undefined}>
      <canvas bind:this={tela} class="ja-arcade-tela" aria-label="Campo da Cobrinha"></canvas>
      {#if esperando && !s.terminou}<span class="ja-arcade-aviso">{controle === 'deslizar' ? 'Deslize para começar' : 'Toque numa seta para começar'}</span>
      {:else if pausado && !s.terminou}<span class="ja-arcade-aviso">Pausado: {controle === 'deslizar' ? 'deslize' : 'toque numa seta'}</span>{/if}
    </div>
    <div class="ja-cobra-controle">
      {#if controle === 'rodinha'}
        <Rodinha {aoVirar} desabilitada={!!s.terminou} />
      {:else}
        <div class="ja-cobra-deslize" aria-hidden="true"><Icone nome="hand-move" /><span>Deslize aqui ou no campo</span></div>
      {/if}
      <button class="botao ja-cobra-troca" type="button" onclick={trocarControle} onpointerdown={(e) => e.stopPropagation()}>
        <Icone nome={controle === 'deslizar' ? 'circle-dot' : 'hand-move'} /><span>{controle === 'deslizar' ? 'Usar rodinha' : 'Usar deslize'}</span>
      </button>
    </div>
  </div>
</Casca>
