<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { cheia, novaCobra, passo, virar, type Dir, type EstadoCobra } from '@ja/nucleo-acao/cobrinha';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'cobrinha';
  const L = 15, A = 18;
  const s = new Sessao<{ ms: number }, EstadoCobra>(ID, { semRelogio: true, pontuacao: (e) => e.comidas });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Devagar' },
    { id: 'medio', titulo: 'Médio', descricao: 'Velocidade normal' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Rápida' },
  ];
  const VELOCIDADE: Record<string, number> = { facil: 170, medio: 120, dificil: 80 };
  const COMO = [
    'Leve a cobra até a comida: cada comida vale um ponto e faz a cobra crescer uma casa.',
    'Deslize o dedo no tabuleiro para virar, ou use as setas abaixo dele (no computador, as setas do teclado ou W A S D).',
    'Bater no próprio corpo acaba a partida. Nas paredes também, a não ser com a opção "Paredes atravessam": aí a cobra sai de um lado e entra pelo outro.',
    'Ela começa parada: toque no tabuleiro ou numa seta para sair andando. O botão Pausar (ou sair do app) para tudo.',
  ];

  let atravessa = $state((() => { try { return localStorage.getItem('ja-cobrinha-atravessa') === '1'; } catch { return false; } })());
  /** Estado vivo: muda a cada passo; a sessão só é avisada nas comidas e ao pausar (salvar a cada passo pesaria). */
  let jogo = $state<EstadoCobra | null>(null);
  let andando = $state(false);
  let recorde = $state(0);

  function escolher(id: string) {
    try { localStorage.setItem('ja-cobrinha-atravessa', atravessa ? '1' : ''); } catch { /* sem armazenamento */ }
    const nome = `${OPCOES.find((o) => o.id === id)!.titulo}${atravessa ? ', paredes atravessam' : ''}`;
    void s.comecar(id, nome, () => ({ quebra: { ms: VELOCIDADE[id] }, estado: novaCobra(L, A, atravessa, sementeNova()) }));
  }

  // O estado salvo (ao retomar, ao começar) vira o estado vivo, sempre parado.
  $effect(() => {
    const e = s.estado, fase = s.fase;
    untrack(() => {
      if (fase === 'jogo' && e && (!jogo || !andando)) jogo = e;
      if (fase !== 'jogo') { jogo = null; andando = false; }
    });
  });
  $effect(() => {
    if (s.fase === 'jogo' && s.variante) void lerEstatisticas(ID).then((t) => (recorde = t[s.variante]?.melhorPontuacao ?? 0));
  });

  let quadro = 0, acumulado = 0, anterior = 0;
  function laco(t: number) {
    if (!andando || !jogo || !s.quebra) return;
    acumulado += Math.min(t - anterior, 250);
    anterior = t;
    while (acumulado >= s.quebra.ms && jogo && !jogo.morta) {
      acumulado -= s.quebra.ms;
      const comidas = jogo.comidas;
      jogo = passo(jogo);
      if (jogo.morta) { morrer(); return; }
      if (jogo.comidas > comidas) {
        sentir('peca');
        s.mudar($state.snapshot(jogo) as EstadoCobra, false);
        if (cheia(jogo)) { andando = false; void s.terminar('vitoria'); return; }
      }
    }
    quadro = requestAnimationFrame(laco);
  }
  function andar() {
    if (andando || !jogo || s.terminou) return;
    andando = true;
    acumulado = 0;
    anterior = performance.now();
    quadro = requestAnimationFrame(laco);
  }
  function pausar() {
    if (!andando) return;
    andando = false;
    cancelAnimationFrame(quadro);
    if (jogo) s.mudar($state.snapshot(jogo) as EstadoCobra, false);
  }
  function morrer() {
    andando = false;
    sentir('derrota');
    if (jogo) s.mudar($state.snapshot(jogo) as EstadoCobra, false);
    void s.terminar('derrota');
  }
  function ir(d: Dir) {
    if (!jogo || s.terminou) return;
    jogo = virar(jogo, d);
    andar();
  }

  let inicio: { x: number; y: number; id: number } | null = null;
  function baixo(ev: PointerEvent) { inicio = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; }
  function mover(ev: PointerEvent) {
    if (!inicio || ev.pointerId !== inicio.id) return;
    const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    ir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : dy > 0 ? 'baixo' : 'cima');
    // Continua deslizando sem tirar o dedo: cada novo trecho vale uma virada.
    inicio = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
  }
  function cima(ev: PointerEvent) {
    if (inicio && ev.pointerId === inicio.id && !andando) andar();
    inicio = null;
  }
  function tecla(ev: KeyboardEvent) {
    if (s.fase !== 'jogo') return;
    const d = ({ ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esquerda', ArrowRight: 'direita', w: 'cima', s: 'baixo', a: 'esquerda', d: 'direita' } as Record<string, Dir>)[ev.key];
    if (d) { ev.preventDefault(); ir(d); }
    if (ev.key === ' ' || ev.key === 'p') { ev.preventDefault(); if (andando) pausar(); else andar(); }
  }
  const aoEsconder = () => { if (document.visibilityState === 'hidden') pausar(); };

  onMount(async () => {
    document.addEventListener('visibilitychange', aoEsconder);
    await s.carregar();
  });
  onDestroy(() => {
    pausar();
    cancelAnimationFrame(quadro);
    document.removeEventListener('visibilitychange', aoEsconder);
    s.destruir();
  });

  const xy = (i: number) => `--x:${i % L};--y:${Math.floor(i / L)}`;
</script>

<svelte:window onkeydown={tecla} />

<Casca sessao={s} titulo="Cobrinha" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Velocidade" semRelogio semDesfazer
  tituloExtras="Extra" resumoExtras={atravessa ? 'Paredes atravessam' : 'Paredes fecham'}
  tituloFim={s.terminou === 'vitoria' ? 'Encheu o tabuleiro!' : s.recorde ? 'Novo recorde!' : 'Fim de jogo'}
  textoFim={jogo ? `${jogo.comidas} ${jogo.comidas === 1 ? 'comida' : 'comidas'}.` : ''}>
  {#snippet depoisDaEscolha()}
    <label class="ja-regra">
      <span class="escolha"><input type="checkbox" bind:checked={atravessa} /></span>
      <span class="linha-texto"><span class="linha-titulo">Paredes atravessam</span><span class="linha-descricao">A cobra sai de um lado e entra pelo outro</span></span>
    </label>
  {/snippet}
  {#snippet faixa()}
    {#if jogo}<span class="ja-placar-item"><span class="ja-numero">{jogo.comidas}</span> {jogo.comidas === 1 ? 'comida' : 'comidas'}</span>{/if}
  {/snippet}
  {#snippet centro()}
    {#if jogo}<span class="ja-placar-item">Recorde <span class="ja-numero">{Math.max(recorde, jogo.comidas)}</span></span>{/if}
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={() => (andando ? pausar() : andar())}>
      <Icone nome={andando ? 'player-pause' : 'player-play'} /><span>{andando ? 'Pausar' : 'Andar'}</span>
    </button>
  {/snippet}
  {#if jogo}
    <div class="ja-centro">
      <div class="cobra-campo" data-paredes={jogo.atravessa ? 'abertas' : 'fechadas'} style="--l:{L};--a:{A}" role="application" aria-label="Tabuleiro da cobrinha: deslize para virar"
        onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={() => (inicio = null)}>
        {#if jogo.comida >= 0}<span class="cobra-comida" style={xy(jogo.comida)}></span>{/if}
        {#each jogo.corpo as c, k (k)}
          <span class="cobra-parte" data-cabeca={k === 0 || undefined} data-dir={k === 0 ? jogo.dir : undefined} style="{xy(c)};--k:{Math.min(k, 30)}"></span>
        {/each}
        {#if !andando && !s.terminou}
          <span class="cobra-aviso">{jogo.comidas || jogo.corpo.length > 3 ? 'Pausado: toque para continuar' : 'Toque ou deslize para começar'}</span>
        {/if}
      </div>
    </div>
    <div class="cobra-setas" aria-label="Setas">
      <button class="botao" type="button" style="grid-area:c" aria-label="Para cima" onclick={() => ir('cima')}><Icone nome="arrow-up" /></button>
      <button class="botao" type="button" style="grid-area:e" aria-label="Para a esquerda" onclick={() => ir('esquerda')}><Icone nome="arrow-left" /></button>
      <button class="botao" type="button" style="grid-area:d" aria-label="Para a direita" onclick={() => ir('direita')}><Icone nome="arrow-right" /></button>
      <button class="botao" type="button" style="grid-area:b" aria-label="Para baixo" onclick={() => ir('baixo')}><Icone nome="arrow-down" /></button>
    </div>
  {/if}
</Casca>

<style>
  .cobra-campo {
    --casa: min(calc((100vw - 2 * var(--grade-margem-compacta)) / var(--l)), calc((var(--altura-tela, 100dvh) - 360px) / var(--a)), 26px);
    position: relative; width: calc(var(--casa) * var(--l)); height: calc(var(--casa) * var(--a));
    border-radius: var(--raio-painel); touch-action: none; user-select: none; -webkit-user-select: none; overflow: hidden;
    /* Quadriculado leve, como um gramado de jogo antigo, nas cores do tema. */
    background:
      repeating-conic-gradient(color-mix(in oklab, var(--texto) 5%, transparent) 0 25%, transparent 0 50%) 0 0 / calc(var(--casa) * 2) calc(var(--casa) * 2),
      var(--superficie);
    box-shadow: inset 0 0 0 2px var(--borda);
  }
  .cobra-campo[data-paredes="fechadas"] { box-shadow: inset 0 0 0 3px color-mix(in oklab, var(--texto) 45%, var(--superficie)); }
  .cobra-parte, .cobra-comida {
    position: absolute; left: 0; top: 0; width: var(--casa); height: var(--casa);
    transform: translate(calc(var(--x) * var(--casa)), calc(var(--y) * var(--casa)));
  }
  .cobra-parte::before {
    content: ''; position: absolute; inset: 1px; border-radius: calc(var(--casa) * 0.3);
    background: color-mix(in oklab, var(--primaria) calc(100% - var(--k) * 1.6%), var(--superficie));
  }
  .cobra-parte[data-cabeca] { z-index: 1; }
  .cobra-parte[data-cabeca]::before { background: var(--primaria); border-radius: calc(var(--casa) * 0.4); box-shadow: 0 0 0 1px var(--primaria-texto); }
  /* Olhos, virados para onde a cobra vai. */
  .cobra-parte[data-cabeca]::after {
    content: ''; position: absolute; width: 18%; height: 18%; border-radius: 50%; left: 41%; top: 41%;
    background: var(--primaria-sobre); box-shadow: calc(var(--casa) * -0.2) 0 0 0 var(--primaria-sobre), calc(var(--casa) * 0.2) 0 0 0 var(--primaria-sobre);
    translate: 0 calc(var(--casa) * -0.12);
  }
  .cobra-parte[data-dir="baixo"]::after { translate: 0 calc(var(--casa) * 0.12); }
  .cobra-parte[data-dir="esquerda"]::after, .cobra-parte[data-dir="direita"]::after {
    box-shadow: 0 calc(var(--casa) * -0.2) 0 0 var(--primaria-sobre), 0 calc(var(--casa) * 0.2) 0 0 var(--primaria-sobre);
  }
  .cobra-parte[data-dir="esquerda"]::after { translate: calc(var(--casa) * -0.12) 0; }
  .cobra-parte[data-dir="direita"]::after { translate: calc(var(--casa) * 0.12) 0; }
  .cobra-comida::before {
    content: ''; position: absolute; inset: 18%; border-radius: 50%; background: var(--secundaria);
    box-shadow: 0 0 0 2px color-mix(in oklab, var(--secundaria) 35%, transparent);
    animation: cobra-pulsa 1s ease-in-out infinite alternate;
  }
  @keyframes cobra-pulsa { to { scale: 0.8; } }
  .cobra-aviso {
    position: absolute; inset: auto 8px 8px; z-index: 2; padding: 6px 10px; border-radius: var(--raio-controle); text-align: center;
    background: color-mix(in oklab, var(--fundo) 85%, transparent); color: var(--texto); font: 600 0.9rem/1.3 var(--font-interface);
  }
  .cobra-setas {
    display: grid; grid-template-areas: '. c .' 'e . d' '. b .'; grid-template-columns: repeat(3, 56px); grid-template-rows: repeat(3, 44px);
    gap: 4px; justify-content: center; margin: 8px auto 0;
  }
  .cobra-setas .botao { padding: 0; justify-content: center; min-height: 0; }
</style>
