<script lang="ts">
  import { untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { PAISES, caminhoSvg } from '@ja/geo/paises';

  interface Props {
    /** Classe de destaque por país (ex.: 'segredo', 'perto-3'). */
    destaques?: Record<string, string>;
    /** Caixa de visão [x, y, largura, altura] em graus (x = longitude, y = −latitude). */
    visao?: [number, number, number, number];
    pontos?: { lat: number; lon: number; classe: string }[];
    /** Permite aproximar (pinça, roda do mouse ou botões) e arrastar. */
    zoom?: boolean;
  }
  let { destaques = {}, visao = [-170, -84, 345, 145], pontos = [], zoom = true }: Props = $props();
  const caminhos = PAISES.filter((p) => p.temForma).map((p) => ({ id: p.id, d: caminhoSvg(p.id) }));

  /*
   * A área do mapa é quase quadrada (maior que o mapa-múndi, que é largo): o mundo inteiro cabe na
   * largura e, aproximando, o mapa passa a ocupar a área toda. A visão é guardada pelo centro e pela
   * largura em graus; a altura sai da proporção da área na tela.
   */
  let svg = $state<SVGSVGElement>();
  let proporcao = $state(0.9);
  let cx = $state(0), cy = $state(0), w = $state(360);
  function inteiro() {
    const [bx, by, bw, bh] = visao;
    // O mundo (ou a região pedida) inteiro à vista: cabe na largura ou na altura, o que vier primeiro.
    w = Math.max(bw, bh / proporcao);
    cx = bx + bw / 2;
    cy = by + bh / 2;
  }
  $effect(() => { void visao; untrack(inteiro); });
  const minimo = $derived(Math.max(visao[2], visao[3] / proporcao));
  const ampliado = $derived(w < minimo * 0.98);
  const vista = $derived.by((): [number, number, number, number] => {
    const h = w * proporcao;
    return [cx - w / 2, cy - h / 2, w, h];
  });

  function limitar() {
    const [bx, by, bw, bh] = visao;
    w = Math.min(minimo, Math.max(minimo / 14, w));
    const h = w * proporcao;
    cx = w >= bw ? bx + bw / 2 : Math.min(bx + bw - w / 2, Math.max(bx + w / 2, cx));
    cy = h >= bh ? by + bh / 2 : Math.min(by + bh - h / 2, Math.max(by + h / 2, cy));
  }
  /** Aproxima por `f` mantendo fixo o ponto (px, py) da tela (o centro, sem ponto). */
  function aproximar(f: number, px?: number, py?: number) {
    const r = svg!.getBoundingClientRect();
    const fx = px === undefined ? 0.5 : (px - r.left) / r.width;
    const fy = py === undefined ? 0.5 : (py - r.top) / r.height;
    const [vx, vy, vw, vh] = vista;
    const mx = vx + fx * vw, my = vy + fy * vh;
    w = Math.min(minimo, Math.max(minimo / 14, w / f));
    const nh = w * proporcao;
    cx = mx - fx * w + w / 2;
    cy = my - fy * nh + nh / 2;
    limitar();
  }

  const toques = new Map<number, { x: number; y: number }>();
  let distanciaInicial = 0;
  function aoPressionar(e: PointerEvent) {
    if (!zoom) return;
    toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    svg!.setPointerCapture(e.pointerId);
    if (toques.size === 2) {
      const [a, b] = [...toques.values()];
      distanciaInicial = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }
  function aoMover(e: PointerEvent) {
    const antes = toques.get(e.pointerId);
    if (!antes) return;
    const agora = { x: e.clientX, y: e.clientY };
    if (toques.size === 1) {
      toques.set(e.pointerId, agora);
      if (!ampliado) return;
      const k = w / svg!.getBoundingClientRect().width;
      cx -= (agora.x - antes.x) * k;
      cy -= (agora.y - antes.y) * k;
      limitar();
    } else if (toques.size === 2) {
      toques.set(e.pointerId, agora);
      const [a, b] = [...toques.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (distanciaInicial > 0) aproximar(d / distanciaInicial, (a.x + b.x) / 2, (a.y + b.y) / 2);
      distanciaInicial = d;
    }
  }
  function aoSoltar(e: PointerEvent) {
    toques.delete(e.pointerId);
    distanciaInicial = 0;
  }
  function aoRolar(e: WheelEvent) {
    if (!zoom) return;
    e.preventDefault();
    aproximar(e.deltaY < 0 ? 1.25 : 1 / 1.25, e.clientX, e.clientY);
  }
  $effect(() => {
    if (!svg) return;
    const ro = new ResizeObserver(() => {
      const r = svg!.getBoundingClientRect();
      if (!r.width) return;
      const antes = ampliado;
      proporcao = r.height / r.width;
      if (antes) limitar(); else inteiro();
    });
    ro.observe(svg);
    return () => ro.disconnect();
  });
</script>

<div class="ja-mapa-area">
  <svg
    bind:this={svg}
   
    class={['ja-mapa', zoom && 'ja-mapa-zoom']}
    viewBox={vista.join(' ')}
    preserveAspectRatio="xMidYMid slice"
    role="img"
    aria-label="Mapa-múndi"
    onpointerdown={aoPressionar}
    onpointermove={aoMover}
    onpointerup={aoSoltar}
    onpointercancel={aoSoltar}
    onwheel={aoRolar}
  >
    {#each caminhos as c (c.id)}<path d={c.d} class="ja-mapa-pais {destaques[c.id] ?? ''}" />{/each}
    {#each pontos as p, k (k)}<circle cx={p.lon} cy={-p.lat} r={Math.max(0.5, vista[2] / 120)} class="ja-mapa-ponto {p.classe}" />{/each}
  </svg>
  {#if zoom}
    <div class="ja-mapa-botoes">
      <button class="botao botao-icone" type="button" aria-label="Aproximar" title="Aproximar" onclick={() => aproximar(1.5)}><Icone nome="zoom-in" /></button>
      <button class="botao botao-icone" type="button" aria-label="Afastar" title="Afastar" onclick={() => aproximar(1 / 1.5)}><Icone nome="zoom-out" /></button>
      {#if ampliado}<button class="botao botao-icone" type="button" aria-label="Mapa inteiro" title="Mapa inteiro" onclick={inteiro}><Icone nome="zoom-reset" /></button>{/if}
    </div>
  {/if}
</div>
