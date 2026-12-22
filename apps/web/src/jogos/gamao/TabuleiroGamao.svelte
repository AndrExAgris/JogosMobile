<script lang="ts">
  /**
   * Tabuleiro do Gamão, deitado, com a casa de quem olha embaixo à direita (claras ou escuras).
   * Toque numa pilha sua (ou na barra) e depois no destino destacado (ou na bandeja, para tirar).
   */
  import { BARRA, FORA, type EstadoGamao, type Jogador, type Movimento } from '@ja/nucleo-tabuleiro/gamao';

  interface Props { e: EstadoGamao; eu: Jogador; movs: Movimento[]; aoMover: (m: Movimento) => void }
  let { e, eu, movs, aoMover }: Props = $props();

  const W = 300, H = 236, BAND = 26, BAR = 18, CASA = (W - BAND - BAR) / 12, R = 9.6, MEIO = H / 2;
  let sel = $state<number | null>(null);
  $effect(() => { void movs; if (sel !== null && !movs.some((m) => m.de === sel)) sel = null; });

  /** Coluna (0 a 11, da esquerda) e se fica embaixo, para quem olha. */
  function lugar(i: number): { x: number; baixo: boolean } {
    const d = eu === 0 ? i : 23 - i;
    const baixo = d < 12;
    const col = baixo ? 11 - d : d - 12;
    return { x: (col < 6 ? col * CASA : BAR + col * CASA) + CASA / 2, baixo };
  }
  const XBAR = 6 * CASA + BAR / 2;

  const origens = $derived(new Set(movs.map((m) => m.de)));
  const destinos = $derived(sel === null ? new Map<number, Movimento>() : new Map(movs.filter((m) => m.de === sel).sort((a, b) => b.dado - a.dado).map((m) => [m.para, m])));

  function tocarPonto(i: number) {
    if (sel !== null && destinos.has(i)) { aoMover(destinos.get(i)!); sel = null; return; }
    sel = origens.has(i) ? (sel === i ? null : i) : null;
  }
  function tocarBandeja() { if (sel !== null && destinos.has(FORA)) { aoMover(destinos.get(FORA)!); sel = null; } }
  function tocarBarra() { if (origens.has(BARRA)) sel = sel === BARRA ? null : BARRA; }

  /** Centros das peças de uma pilha (aperta quando passa de 5). */
  function pilha(n: number, baixo: boolean): number[] {
    const passo = n > 5 ? (5 * 2 * R - 2 * R) / (n - 1) : 2 * R;
    return Array.from({ length: n }, (_, k) => (baixo ? H - R - 1 - k * passo : R + 1 + k * passo));
  }
  const cor = (v: number) => (v > 0 ? 0 : 1);
  const usados = $derived.by(() => {
    // Quais dados do lançamento já foram usados (para apagar o desenho).
    const resta = [...e.dados];
    const dupla = e.lancados[0] === e.lancados[1];
    const lista = dupla ? [e.lancados[0], e.lancados[0], e.lancados[0], e.lancados[0]] : e.lancados;
    return lista.map((d) => { const k = resta.indexOf(d); if (k >= 0) { resta.splice(k, 1); return false; } return true; });
  });
  const PONTOS_DADO: Record<number, [number, number][]> = {
    1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
    5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  };
</script>

<svg class="gamao" viewBox="0 0 {W} {H}" role="application" aria-label="Tabuleiro do Gamão">
  <rect class="gamao-mesa" x="0" y="0" width={W - BAND} height={H} rx="6" />
  {#each { length: 24 } as _, i (i)}
    {const p = $derived(lugar(i))}
    <path class="gamao-ponto" data-tom={i % 2} data-destino={destinos.has(i) || undefined}
      d={p.baixo ? `M${p.x - CASA / 2 + 0.6} ${H}L${p.x} ${H - 98}L${p.x + CASA / 2 - 0.6} ${H}z` : `M${p.x - CASA / 2 + 0.6} 0L${p.x} 98L${p.x + CASA / 2 - 0.6} 0z`} />
  {/each}
  <rect class="gamao-barra" x={6 * CASA} y="0" width={BAR} height={H} />
  <rect class="gamao-bandeja" x={W - BAND + 2} y="0" width={BAND - 2} height={H} rx="5" data-destino={destinos.has(FORA) || undefined} />
  <!-- Peças nos pontos -->
  {#each e.pontos as v, i (i)}
    {#if v}
      {const p = $derived(lugar(i))}
      {const ys = $derived(pilha(Math.abs(v), p.baixo))}
      {#each ys as y, k (k)}
        <circle class="gamao-peca" data-cor={cor(v)} data-sel={(sel === i && k === ys.length - 1) || undefined} data-pode={(origens.has(i) && k === ys.length - 1 && sel === null) || undefined} cx={p.x} cy={y} r={R} />
      {/each}
      {#if Math.abs(v) > 5}<text class="gamao-conta" data-cor={cor(v)} x={p.x} y={ys.at(-1)}>{Math.abs(v)}</text>{/if}
    {/if}
  {/each}
  <!-- Barra: as minhas embaixo, as do outro em cima -->
  {#each [0, 1] as j (j)}
    {#if e.barra[j]}
      {const meu = $derived(j === eu)}
      {#each { length: Math.min(e.barra[j], 4) } as _, k (k)}
        <circle class="gamao-peca" data-cor={j} data-sel={(meu && sel === BARRA && k === 0) || undefined} data-pode={(meu && origens.has(BARRA) && sel === null && k === 0) || undefined}
          cx={XBAR} cy={meu ? MEIO + 22 + k * 2 * R : MEIO - 22 - k * 2 * R} r={R} />
      {/each}
      {#if e.barra[j] > 1}<text class="gamao-conta" data-cor={j} x={XBAR} y={meu ? MEIO + 22 : MEIO - 22}>{e.barra[j]}</text>{/if}
    {/if}
  {/each}
  <!-- Bandeja: peças tiradas, em fatias -->
  {#each [0, 1] as j (j)}
    {#each { length: e.fora[j] } as _, k (k)}
      <rect class="gamao-fatia" data-cor={j} x={W - BAND + 5} width={BAND - 8} height="5" rx="1.5" y={j === eu ? H - 7 - k * 6.4 : 2 + k * 6.4} />
    {/each}
  {/each}
  <!-- Dados do lançamento, na metade direita -->
  {#if e.lancados.length && e.vencedor === null}
    {#each usados as usado, k (k)}
      {const d = $derived(e.lancados[0] === e.lancados[1] ? e.lancados[0] : e.lancados[k])}
      {const cx = $derived(6 * CASA + BAR + 3 * CASA + (k - (usados.length - 1) / 2) * 24)}
      <g class="gamao-dado" data-usado={usado || undefined} data-cor={e.vez}>
        <rect x={cx - 9.5} y={MEIO - 9.5} width="19" height="19" rx="4" />
        {#each PONTOS_DADO[d] as [dx, dy], q (q)}<circle cx={cx + dx * 5} cy={MEIO + dy * 5} r="1.9" />{/each}
      </g>
    {/each}
  {/if}
  <!-- Áreas de toque -->
  {#each { length: 24 } as _, i (i)}
    {const p = $derived(lugar(i))}
    <rect class="gamao-toque" x={p.x - CASA / 2} y={p.baixo ? MEIO : 0} width={CASA} height={MEIO} role="button" tabindex="-1" aria-label="Ponto {eu === 0 ? i + 1 : 24 - i}" onclick={() => tocarPonto(i)} onkeydown={() => {}} />
  {/each}
  <rect class="gamao-toque" x={6 * CASA} y={MEIO} width={BAR} height={MEIO} role="button" tabindex="-1" aria-label="Barra" onclick={tocarBarra} onkeydown={() => {}} />
  <rect class="gamao-toque" x={W - BAND} y="0" width={BAND} height={H} role="button" tabindex="-1" aria-label="Tirar peça" onclick={tocarBandeja} onkeydown={() => {}} />
</svg>

<style>
  .gamao { width: min(calc(100vw - 2 * var(--grade-margem-compacta)), 620px); height: auto; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  .gamao-mesa { fill: color-mix(in oklab, var(--primitive-color-copper-action, var(--primaria)) 16%, var(--superficie)); stroke: var(--borda); stroke-width: 1; }
  .gamao-ponto[data-tom="0"] { fill: color-mix(in oklab, var(--primaria) 70%, var(--superficie)); }
  .gamao-ponto[data-tom="1"] { fill: color-mix(in oklab, var(--secundaria) 60%, var(--superficie)); }
  .gamao-ponto[data-destino] { stroke: var(--texto); stroke-width: 1.6; stroke-dasharray: 3 2; filter: brightness(1.15); }
  .gamao-barra { fill: color-mix(in oklab, var(--texto) 20%, var(--superficie)); }
  .gamao-bandeja { fill: color-mix(in oklab, var(--texto) 8%, var(--superficie)); stroke: var(--borda); stroke-width: 1; }
  .gamao-bandeja[data-destino] { stroke: var(--texto); stroke-width: 1.6; stroke-dasharray: 3 2; }
  .gamao-peca { stroke-width: 1.2; transition: cx 0.18s ease-out, cy 0.18s ease-out; }
  .gamao-peca[data-cor="0"] { fill: var(--ja-branca); stroke: color-mix(in oklab, var(--ja-preta) 45%, var(--ja-branca)); }
  .gamao-peca[data-cor="1"] { fill: var(--ja-preta); stroke: color-mix(in oklab, var(--ja-branca) 35%, var(--ja-preta)); }
  .gamao-peca[data-pode] { stroke: var(--primaria-texto); stroke-width: 2.2; }
  .gamao-peca[data-sel] { stroke: var(--primaria); stroke-width: 3; }
  .gamao-conta { font: 700 9px var(--font-interface); text-anchor: middle; dominant-baseline: central; pointer-events: none; }
  .gamao-conta[data-cor="0"] { fill: var(--ja-preta); }
  .gamao-conta[data-cor="1"] { fill: var(--ja-branca); }
  .gamao-fatia[data-cor="0"] { fill: var(--ja-branca); stroke: color-mix(in oklab, var(--ja-preta) 40%, var(--ja-branca)); stroke-width: 0.6; }
  .gamao-fatia[data-cor="1"] { fill: var(--ja-preta); }
  .gamao-dado rect { stroke-width: 1; }
  .gamao-dado[data-cor="0"] rect { fill: var(--ja-branca); stroke: var(--ja-preta); }
  .gamao-dado[data-cor="0"] circle { fill: var(--ja-preta); }
  .gamao-dado[data-cor="1"] rect { fill: var(--ja-preta); stroke: var(--ja-branca); }
  .gamao-dado[data-cor="1"] circle { fill: var(--ja-branca); }
  .gamao-dado[data-usado] { opacity: 0.3; }
  .gamao-toque { fill: transparent; cursor: pointer; outline: none; }
</style>
