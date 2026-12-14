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
  import { sentir, vibrar } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';
  import Rodinha from './Rodinha.svelte';

  const ID = 'cobrinha';
  const s = new Sessao<Record<string, never>, EstadoCobrinha>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Coma e cresça sem bater' }];
  const COMO = [
    'Guie a cobrinha até a comida. Cada comida vale 1 ponto, aumenta a cobra uma casa e deixa o passo um pouco mais rápido.',
    'Bater na parede ou no próprio corpo acaba a partida. Dá para seguir o próprio rabo, porque ele sai do lugar no mesmo passo.',
    'Use a rodinha embaixo do campo: a direção muda no instante do toque, e dá para deslizar o dedo de uma seta para outra sem levantar. Duas viradas rápidas seguidas (para fazer um "U") ficam guardadas.',
    'A partida começa no primeiro toque numa seta. Sair do app pausa sozinho.',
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

  function escolher() {
    void s.comecar('classico', 'Cobrinha', () => ({ quebra: {}, estado: novaCobrinha(criarAleatorio(sementeNova())) }));
  }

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
    if (ev === 'comeu') { pontos = jogo.pontos; vibrar(12); }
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
    const pts: number[][] = [lerp(a[0], k[0]), ...a.slice(0, -1).map(([x, y]) => [x + 0.5, y + 0.5])];
    if (a.length >= 2) pts.push(lerp(a[a.length - 1], a[a.length - 2]));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = jogo.fim && s.terminou === 'derrota' ? cores.erro : cores.corpo;
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    // Olhos na direção do movimento.
    const [hx, hy] = pts[0];
    const d = jogo.direcao;
    const [dx, dy] = d === 'cima' ? [0, -1] : d === 'baixo' ? [0, 1] : d === 'esquerda' ? [-1, 0] : [1, 0];
    ctx.fillStyle = cores.fundo;
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + dx * 0.12 + dy * 0.17 * lado, hy + dy * 0.12 + dx * 0.17 * lado, 0.09, 0, Math.PI * 2);
      ctx.fill();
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
  textoFim={`${pontos} ${pontos === 1 ? 'ponto' : 'pontos'}.`}>
  {#snippet faixa()}
    <span class="ja-placar-item"><span class="ja-numero">{pontos}</span> {pontos === 1 ? 'ponto' : 'pontos'}</span>
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou || esperando} onclick={pausar}>
      <Icone nome={pausado ? 'player-play' : 'player-pause'} /><span>{pausado ? 'Continuar' : 'Pausar'}</span>
    </button>
    <span class="ja-arcade-recorde">Recorde {Math.max(recorde, pontos)}</span>
  {/snippet}
  <div class="ja-arcade">
    <div class="ja-cobra-campo">
      <canvas bind:this={tela} class="ja-arcade-tela" aria-label="Campo da Cobrinha"></canvas>
      {#if esperando && !s.terminou}<span class="ja-arcade-aviso">Toque numa seta para começar</span>
      {:else if pausado && !s.terminou}<span class="ja-arcade-aviso">Pausado: toque numa seta</span>{/if}
    </div>
    <Rodinha {aoVirar} desabilitada={!!s.terminou} />
  </div>
</Casca>
