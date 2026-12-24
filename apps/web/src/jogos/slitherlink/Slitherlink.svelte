<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { casasComErro, lados, nArestas, pontas, resolveu, TAMANHO, type NivelSlither, type Slither } from '@ja/nucleo-grade/slitherlink';
  import { trajeto } from '../../lib/jogo/trajeto.ts';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { DicaPedida } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { vibrar } from '../../lib/sensacao.ts';

  interface Estado { marcas: number[] }
  const s = new Sessao<Slither, Estado>('slitherlink', { venceu: (q, e) => resolveu(q, e.marcas) });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: '5 × 5, com mais números' },
    { id: 'medio', titulo: 'Médio', descricao: '7 × 7' },
    { id: 'dificil', titulo: 'Difícil', descricao: '10 × 10' },
  ];
  const COMO = [
    'Desenhe um único laço fechado ligando os pontos pelas linhas da grade. O laço não pode se cruzar nem se dividir.',
    'Cada número diz quantos dos quatro lados daquela casa fazem parte do laço. Casas sem número podem ter qualquer quantidade.',
    'Toque num lado para pôr ou tirar uma linha; arraste de ponto em ponto para desenhar várias de uma vez. Segure num lado para marcá-lo com X (ali não passa linha).',
    'Para começar: um 0 tem os quatro lados vazios; um 3 no canto da grade tem as duas linhas do canto; dois 3 vizinhos têm a linha entre eles e as duas paralelas a ela.',
    'Travou? A dica marca um lado e diz se a linha passa ali.',
  ];

  const q = $derived(s.quebra);
  const e = $derived(s.estado);
  const U = 10; // unidade do desenho (lado da casa)
  const M = 4; // margem

  function escolher(id: string) {
    const n = TAMANHO[id as NivelSlither];
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, async () => {
      const p = await gerarNoFundo<Slither>('slitherlink', () => [n, n, sementeNova(), id]);
      return { quebra: p, estado: { marcas: new Array(nArestas(n, n)).fill(0) } };
    });
  }

  const erros = $derived(q && e ? new Set(casasComErro(q, e.marcas)) : new Set<number>());
  const linhasDaCasa = (c: number) => (q && e ? lados(q.l, q.a, c).reduce((t, x) => t + (e.marcas[x] === 1 ? 1 : 0), 0) : 0);
  function seg(eIdx: number) {
    const [p1, p2] = pontas(q!.l, q!.a, eIdx);
    const L = q!.l + 1;
    return { x1: M + (p1 % L) * U, y1: M + Math.floor(p1 / L) * U, x2: M + (p2 % L) * U, y2: M + Math.floor(p2 / L) * U };
  }

  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    if (!q || !e || s.terminou) return;
    const errado = e.marcas.findIndex((m, i) => (m === 1 && !q.solucao[i]) || (m === 2 && q.solucao[i]));
    if (errado >= 0) { dica.mostrar(errado, e.marcas[errado] === 1 ? 'A linha não passa por este lado.' : 'Este lado tem X, mas a linha passa aqui.'); return; }
    // Continua de onde já tem linha; senão, começa ao lado do maior número.
    const faltam = q.solucao.map((_, i) => i).filter((i) => q.solucao[i] && e.marcas[i] !== 1);
    const pontos = new Set(e.marcas.flatMap((m, i) => (m === 1 ? pontas(q.l, q.a, i) : [])));
    const nota = (i: number) => (pontas(q.l, q.a, i).some((p) => pontos.has(p)) ? 10 : 0) + Math.max(0, ...q.pistas.map((p, c) => (p > 0 && lados(q.l, q.a, c).includes(i) ? p : 0)));
    const melhor = faltam.sort((a, b) => nota(b) - nota(a))[0];
    if (melhor !== undefined) dica.mostrar(melhor, 'A linha passa por este lado.');
  }

  function marcar(idx: number, valor: number, guardar: boolean) {
    if (!e || s.terminou || e.marcas[idx] === valor) return;
    const marcas = [...e.marcas];
    marcas[idx] = valor;
    s.mudar({ marcas }, guardar);
  }

  // Gestos: toque alterna a linha; segurar marca X; arrastar desenha de ponto em ponto.
  let svg = $state<SVGSVGElement>();
  let gesto: { id: number; x: number; y: number; ponto: number; modo: null | 1 | 0; arrastou: boolean; segurou: boolean; timer: ReturnType<typeof setTimeout> } | null = null;
  /** Onde o dedo estava no evento anterior (na unidade do desenho). */
  let dedo: [number, number] = [0, 0];
  function local(ev: PointerEvent) {
    const r = svg!.getBoundingClientRect();
    const k = (q!.l * U + 2 * M) / r.width;
    return { x: (ev.clientX - r.left) * k - M, y: (ev.clientY - r.top) * k - M };
  }
  function arestaPerto(x: number, y: number): number {
    const l = q!.l, a = q!.a;
    const fx = x / U, fy = y / U;
    let melhor = -1, dist = 0.42;
    // Horizontais: perto de uma linha y inteira; verticais: perto de x inteiro.
    const yi = Math.round(fy), xi = Math.round(fx);
    if (yi >= 0 && yi <= a && fx > 0 && fx < l && Math.abs(fy - yi) < dist) { dist = Math.abs(fy - yi); melhor = yi * l + Math.floor(fx); }
    if (xi >= 0 && xi <= l && fy > 0 && fy < a && Math.abs(fx - xi) < dist) { melhor = (a + 1) * l + Math.floor(fy) * (l + 1) + xi; }
    return melhor;
  }
  function pontoPerto(x: number, y: number): number {
    const xi = Math.round(x / U), yi = Math.round(y / U);
    if (xi < 0 || yi < 0 || xi > q!.l || yi > q!.a) return -1;
    return Math.hypot(x / U - xi, y / U - yi) < 0.36 ? yi * (q!.l + 1) + xi : -1;
  }
  function arestaEntre(p1: number, p2: number): number {
    const L = q!.l + 1, l = q!.l, a = q!.a;
    const [x1, y1, x2, y2] = [p1 % L, Math.floor(p1 / L), p2 % L, Math.floor(p2 / L)];
    if (y1 === y2 && Math.abs(x1 - x2) === 1) return y1 * l + Math.min(x1, x2);
    if (x1 === x2 && Math.abs(y1 - y2) === 1) return (a + 1) * l + Math.min(y1, y2) * (l + 1) + x1;
    return -1;
  }
  function baixo(ev: PointerEvent) {
    if (!q || !e || s.terminou || gesto) return;
    const { x, y } = local(ev);
    svg!.setPointerCapture(ev.pointerId);
    dedo = [x, y];
    const g = {
      id: ev.pointerId, x, y, ponto: pontoPerto(x, y), modo: null as null | 1 | 0, arrastou: false, segurou: false,
      timer: setTimeout(() => {
        if (!gesto || gesto.arrastou) return;
        gesto.segurou = true;
        const idx = arestaPerto(gesto.x, gesto.y);
        if (idx >= 0) { vibrar(20); marcar(idx, e!.marcas[idx] === 2 ? 0 : 2, true); }
      }, 420),
    };
    gesto = g;
  }
  function mover(ev: PointerEvent) {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const { x, y } = local(ev);
    const pontos = trajeto(...dedo, x, y, U / 4);
    dedo = [x, y];
    for (const [px, py] of pontos) passar(px, py);
  }
  function passar(x: number, y: number) {
    if (!gesto || !q || !e) return;
    if (!gesto.arrastou && Math.hypot(x - gesto.x, y - gesto.y) < U * 0.3) return;
    if (!gesto.arrastou) { gesto.arrastou = true; clearTimeout(gesto.timer); if (gesto.ponto < 0) gesto.ponto = pontoPerto(gesto.x, gesto.y); }
    const p = pontoPerto(x, y);
    if (p < 0 || p === gesto.ponto) return;
    if (gesto.ponto < 0) { gesto.ponto = p; return; }
    const idx = arestaEntre(gesto.ponto, p);
    gesto.ponto = p;
    if (idx < 0) return;
    // O primeiro trecho decide: desenhar (se estava vazio) ou apagar (se já era linha).
    const primeira = gesto.modo === null;
    if (primeira) gesto.modo = e.marcas[idx] === 1 ? 0 : 1;
    marcar(idx, gesto.modo!, primeira);
    vibrar(6);
  }
  function cima(ev: PointerEvent) {
    if (!gesto || ev.pointerId !== gesto.id) return;
    clearTimeout(gesto.timer);
    if (!gesto.arrastou && !gesto.segurou && e) {
      const idx = arestaPerto(gesto.x, gesto.y);
      if (idx >= 0) { marcar(idx, e.marcas[idx] === 1 ? 0 : 1, true); vibrar(8); }
    }
    gesto = null;
  }

  function limparX() {
    if (!e) return;
    s.mudar({ marcas: e.marcas.map((m) => (m === 2 ? 0 : m)) });
  }

  onMount(async () => { await s.carregar(); });
  onDestroy(() => { if (gesto) clearTimeout(gesto.timer); s.destruir(); });
</script>

<Casca sessao={s} titulo="Slitherlink" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Tamanho">
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!e?.marcas.includes(2) || !!s.terminou} onclick={limparX}><Icone nome="x" /><span>Tirar os X</span></button>
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
  {/snippet}
  {#if q && e}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <svg bind:this={svg} class="slither" viewBox="0 0 {q.l * U + 2 * M} {q.a * U + 2 * M}" style="--n:{q.l}" role="application" aria-label="Grade do Slitherlink {q.l} por {q.a}"
        data-fim={s.terminou ?? undefined} onpointerdown={baixo} onpointermove={mover} onpointerup={cima} onpointercancel={() => { if (gesto) clearTimeout(gesto.timer); gesto = null; }}>
        {#each q.pistas as p, c (c)}
          {#if p >= 0}
            <text class="slither-num" data-erro={erros.has(c) || undefined} data-feito={(linhasDaCasa(c) === p && !erros.has(c)) || undefined}
              x={M + (c % q.l) * U + U / 2} y={M + Math.floor(c / q.l) * U + U / 2}>{p}</text>
          {/if}
        {/each}
        {#each e.marcas as m, i (i)}
          {#if m === 1}{const g = $derived(seg(i))}<line class="slither-linha" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} />
          {:else if m === 2}{const g = $derived(seg(i))}{const cx = $derived((g.x1 + g.x2) / 2)}{const cy = $derived((g.y1 + g.y2) / 2)}
            <path class="slither-x" d="M{cx - 1.3} {cy - 1.3}l2.6 2.6m0 -2.6l-2.6 2.6" />{/if}
        {/each}
        {#if dica.casa >= 0}{const g = $derived(seg(dica.casa))}<line class="slither-dica" x1={g.x1} y1={g.y1} x2={g.x2} y2={g.y2} />{/if}
        {#each { length: (q.l + 1) * (q.a + 1) } as _, p (p)}
          <circle class="slither-ponto" cx={M + (p % (q.l + 1)) * U} cy={M + Math.floor(p / (q.l + 1)) * U} r="0.9" />
        {/each}
      </svg>
    </div>
  {/if}
</Casca>

<style>
  .slither {
    width: min(calc(100vw - 2 * var(--grade-margem-compacta)), 520px, calc(var(--altura-tela, 100dvh) - 260px));
    height: auto; touch-action: none; user-select: none; -webkit-user-select: none;
    background: var(--superficie); border-radius: var(--raio-painel); box-shadow: inset 0 0 0 1px var(--borda);
  }
  .slither-ponto { fill: var(--texto); }
  .slither-num { font: 700 5.6px var(--font-interface); text-anchor: middle; dominant-baseline: central; fill: var(--texto); }
  .slither-num[data-feito] { fill: color-mix(in oklab, var(--texto) 40%, transparent); }
  .slither-num[data-erro] { fill: var(--erro-texto); text-decoration: underline; }
  .slither-linha { stroke: var(--primaria); stroke-width: 1.6; stroke-linecap: round; }
  .slither[data-fim="vitoria"] .slither-linha { stroke: var(--sucesso); }
  .slither-dica { stroke: var(--info); stroke-width: 3; stroke-linecap: round; opacity: 0.6; }
  .slither-x { stroke: color-mix(in oklab, var(--texto) 55%, transparent); stroke-width: 0.6; stroke-linecap: round; fill: none; }
</style>
