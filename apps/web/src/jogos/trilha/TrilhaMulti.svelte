<script lang="ts">
  /** Tabuleiro da Trilha no multiplayer: tocar na peça e no destino, ou arrastar (como no jogo local). */
  import { LIGACOES, PONTOS, destinos, fase, removiveis } from '@ja/nucleo-tabuleiro/trilha';
  import type { AcaoTrilha, EstadoTrilhaMulti } from '@ja/multi/jogos';
  import { deslizarPecas } from '../../lib/jogo/deslize.svelte.ts';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado: e, assento, minhaVez, agir }: PropsTabuleiro<EstadoTrilhaMulti, EstadoTrilhaMulti, AcaoTrilha> = $props();
  const eu = $derived(assento + 1);
  let selecionada = $state(-1);
  const alvos = $derived(minhaVez && selecionada >= 0 ? destinos(e, selecionada) : []);
  const tirar = $derived(minhaVez && e.removendo ? new Set(removiveis(e)) : new Set<number>());
  const pecas = (j: number) => e.casas.filter((c) => c === j).length + e.mao[j - 1];
  const dica = $derived.by(() => {
    if (!minhaVez) return '';
    if (e.removendo) return 'Moinho! Toque numa peça do outro para tirar.';
    const f = fase(e);
    return f === 'colocar' ? `Coloque uma peça (${e.mao[e.vez - 1]} na mão).` : f === 'voar' ? 'Com 3 peças, você pode voar para qualquer ponto.' : 'Mova uma peça para um ponto vizinho.';
  });
  $effect(() => { if (!minhaVez) selecionada = -1; });

  function tocar(i: number) {
    if (engolirClique || !minhaVez) return;
    if (e.removendo) { agir({ tipo: 'remover', i }); return; }
    if (fase(e) === 'colocar') { agir({ tipo: 'colocar', i }); return; }
    if (e.casas[i] === eu) { selecionada = selecionada === i ? -1 : i; return; }
    if (selecionada >= 0) { agir({ tipo: 'mover', de: selecionada, para: i }); selecionada = -1; }
  }

  let svg = $state<SVGSVGElement>();
  let arrasto = $state<{ de: number; x: number; y: number; x0: number; y0: number; moveu: boolean; id: number } | null>(null);
  let engolirClique = false;
  let soltou = false;
  const desliza = deslizarPecas({ casas: () => e.casas, lado: (p: number) => p, parado: () => soltou,
    svg: { peca: (r, i) => r.querySelectorAll('.ja-trilha-ponto')[i]?.querySelector('.ja-trilha-peca'), ponto: (i) => PONTOS[i] } });
  function pontoSvg(ev: PointerEvent): [number, number] {
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg!.getScreenCTM()!.inverse());
    return [p.x, p.y];
  }
  function pontoPerto(x: number, y: number, alcance: number): number {
    let melhor = -1, menor = alcance;
    PONTOS.forEach(([px, py], i) => { const d = Math.hypot(px - x, py - y); if (d < menor) { menor = d; melhor = i; } });
    return melhor;
  }
  function aoPressionar(ev: PointerEvent) {
    if (!minhaVez || e.removendo || fase(e) === 'colocar') return;
    const [x, y] = pontoSvg(ev);
    const i = pontoPerto(x, y, 0.45);
    if (i < 0 || e.casas[i] !== eu) return;
    arrasto = { de: i, x, y, x0: x, y0: y, moveu: false, id: ev.pointerId };
  }
  function aoMover(ev: PointerEvent) {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const [x, y] = pontoSvg(ev);
    const moveu = arrasto.moveu || Math.hypot(x - arrasto.x0, y - arrasto.y0) > 0.25;
    if (moveu && !arrasto.moveu) { svg!.setPointerCapture(ev.pointerId); selecionada = arrasto.de; }
    arrasto = { ...arrasto, x, y, moveu };
  }
  function aoSoltar(ev: PointerEvent) {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const { de, x, y, moveu } = arrasto;
    arrasto = null;
    if (!moveu) return;
    engolirClique = true;
    soltou = true;
    setTimeout(() => { engolirClique = false; soltou = false; }, 0);
    const para = pontoPerto(x, y, 0.55);
    if (para >= 0 && para !== de && destinos(e, de).includes(para)) { selecionada = -1; agir({ tipo: 'mover', de, para }); }
  }
</script>

<p class="ja-dica ja-dica-curta">Você: {pecas(eu)} peças · Outro: {pecas(3 - eu)} peças</p>
<Status texto={dica} />
<div class="ja-centro">
  <svg bind:this={svg} {@attach desliza} class="ja-tab ja-trilha" onpointerdown={aoPressionar} onpointermove={aoMover} onpointerup={aoSoltar} onpointercancel={() => (arrasto = null)} viewBox="-0.6 -0.6 7.2 7.2" role="group" aria-label="Tabuleiro da trilha">
    {#each LIGACOES as [a, b], k (k)}<line x1={PONTOS[a][0]} y1={PONTOS[a][1]} x2={PONTOS[b][0]} y2={PONTOS[b][1]} />{/each}
    {#each PONTOS as [x, y], i (i)}
      {const c = $derived(e.casas[i])}
      <g role="button" tabindex="-1" aria-label="Ponto {i + 1}{c ? (c === eu ? ', sua peça' : ', peça do outro') : ''}" onclick={() => tocar(i)} onkeydown={(ev) => ev.key === 'Enter' && tocar(i)} class="ja-trilha-ponto" data-alvo={alvos.includes(i) || undefined} data-tirar={tirar.has(i) || undefined} data-selecionada={selecionada === i || undefined}>
        <circle cx={x} cy={y} r="0.42" class="ja-toque" />
        {#if c}<circle cx={x} cy={y} r="0.3" class="ja-trilha-peca ja-j{c}" opacity={arrasto?.moveu && arrasto.de === i ? 0.35 : 1} />{:else}<circle cx={x} cy={y} r="0.1" class="ja-trilha-vazio" />{/if}
      </g>
    {/each}
    {#if arrasto?.moveu}<circle cx={arrasto.x} cy={arrasto.y} r="0.34" class="ja-trilha-peca ja-j{eu}" pointer-events="none" />{/if}
  </svg>
</div>
