<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { NIVEIS_CACA, ajustarFim, gerarCaca, marcar, quantasAchadas, segmento, venceu, type EstadoCaca, type NivelCaca } from '@ja/nucleo-palavras/caca';
  import { Icone } from '@ja/ui';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Status from '../../lib/jogo/Status.svelte';
  import { DicaPedida } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import { temasCaca } from './banco.ts';

  const ID = 'caca';
  const s = new Sessao<{ nivel: NivelCaca }, EstadoCaca>(ID, { venceu: (_q, e) => venceu(e) });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: `${NIVEIS_CACA.facil.lado} × ${NIVEIS_CACA.facil.lado}, ${NIVEIS_CACA.facil.palavras} palavras, que se cruzam, para a direita, para baixo e na diagonal` },
    { id: 'medio', titulo: 'Médio', descricao: `${NIVEIS_CACA.medio.lado} × ${NIVEIS_CACA.medio.lado}, ${NIVEIS_CACA.medio.palavras} palavras, também de trás para a frente` },
    { id: 'dificil', titulo: 'Difícil', descricao: `${NIVEIS_CACA.dificil.lado} × ${NIVEIS_CACA.dificil.lado}, ${NIVEIS_CACA.dificil.palavras} palavras, em todas as direções, com pedaços falsos` },
  ];
  const COMO = [
    'Ache na grade as palavras da lista, todas do mesmo tema. Elas estão em linha reta, sem acento nem cedilha.',
    'Arraste o dedo da primeira à última letra da palavra (ou da última à primeira). Também dá para tocar na primeira letra e depois na última.',
    'As palavras se cruzam e dividem letras. Fácil: para a direita, para baixo e na diagonal descendo. Médio: também de trás para a frente na linha e na coluna e na diagonal subindo. Difícil: em qualquer direção, com várias ao contrário e começos de palavras espalhados para enganar.',
    'Cada palavra da lista aparece uma vez só, e nenhuma outra palavra do tema está escondida na grade.',
    'Travou? A dica marca a primeira letra de uma palavra que falta.',
  ];

  const e = $derived(s.estado);
  let grade = $state<HTMLDivElement>();
  /** Casa onde o arrasto começou, ou a primeira casa tocada (modo de dois toques). */
  let inicio = $state<number | null>(null);
  let fim = $state<number | null>(null);
  let ancora = $state<number | null>(null);
  let aviso = $state('');

  function escolher(id: string) {
    const nivel = id as NivelCaca;
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => {
      const rnd = criarAleatorio(sementeNova());
      const temas = temasCaca();
      const t = temas[rnd.inteiro(temas.length)];
      return { quebra: { nivel }, estado: gerarCaca(t.tema, t.palavras, nivel, rnd) };
    });
    inicio = fim = ancora = null;
    aviso = '';
  }

  /** Casa sob o dedo, pelo retângulo da grade (o dedo pode sair da casa durante o arrasto). */
  function casaEm(ev: PointerEvent): number | null {
    if (!grade || !e) return null;
    const r = grade.getBoundingClientRect();
    const c = Math.floor(((ev.clientX - r.left) / r.width) * e.lado);
    const l = Math.floor(((ev.clientY - r.top) / r.height) * e.lado);
    if (c < 0 || l < 0 || c >= e.lado || l >= e.lado) return null;
    return l * e.lado + c;
  }

  function tentar(a: number, b: number) {
    if (!e || s.terminou) return;
    const novo = marcar(e, a, b);
    if (!novo) {
      aviso = 'Essa não é uma das palavras.';
      sentir('erro');
      return;
    }
    aviso = '';
    sentir('acerto');
    s.mudar(novo);
  }

  function apertar(ev: PointerEvent) {
    if (!e || s.terminou) return;
    const c = casaEm(ev);
    if (c === null) return;
    grade?.setPointerCapture(ev.pointerId);
    inicio = c;
    fim = c;
  }
  function mover(ev: PointerEvent) {
    if (inicio === null || !e) return;
    const c = casaEm(ev);
    if (c !== null) fim = ajustarFim(e.lado, inicio, c);
  }
  function soltar() {
    if (inicio === null || fim === null || !e) return;
    const [a, b] = [inicio, fim];
    inicio = fim = null;
    if (a !== b) { ancora = null; tentar(a, b); return; }
    // Toque sem arrastar: primeira ou segunda casa do modo de dois toques.
    if (ancora === null || ancora === a) { ancora = ancora === a ? null : a; aviso = ''; return; }
    const alvo = ajustarFim(e.lado, ancora, a);
    const de = ancora;
    ancora = null;
    tentar(de, alvo);
  }
  function cancelar() { inicio = fim = null; }

  /** Traço (em casas) de uma palavra ou da seleção atual, para o desenho por cima da grade. */
  const centro = (i: number, lado: number) => [(i % lado) + 0.5, Math.floor(i / lado) + 0.5];
  const selecao = $derived.by(() => {
    if (!e) return null;
    if (inicio !== null && fim !== null) return segmento(e.lado, inicio, fim);
    if (ancora !== null) return [ancora];
    return null;
  });
  const marcadas = $derived(new Set(selecao ?? []));

  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    if (!e || s.terminou) return;
    const k = e.achadas.findIndex((v) => !v);
    aviso = '';
    if (k >= 0) dica.mostrar(e.palavras[k].casas[0], `${e.palavras[k].texto} começa na letra marcada.`);
  }
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Caça-palavras" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível" semDesfazer
  textoFim={e ? `Você achou as ${e.palavras.length} palavras do tema ${e.tema}.` : undefined}>
  {#snippet faixa()}
    {#if e}<span class="ja-placar-item"><span class="ja-numero">{quantasAchadas(e)}</span> de {e.palavras.length}</span>{/if}
  {/snippet}
  {#if e}
    <div class="ja-centro">
      <div class="ja-caca" style="--n:{e.lado}">
        <div class="ja-caca-grade" bind:this={grade} role="grid" aria-label="Grade de letras" tabindex="-1"
          onpointerdown={apertar} onpointermove={mover} onpointerup={soltar} onpointercancel={cancelar}>
          {#each e.grade as letra, i (i)}
            <span class="ja-caca-letra" role="gridcell" data-sel={marcadas.has(i) || undefined} data-dica={dica.casa === i || undefined}>{letra}</span>
          {/each}
          <svg class="ja-caca-tracos" viewBox="0 0 {e.lado} {e.lado}" aria-hidden="true">
            {#each e.palavras as p, k (p.letras)}
              {#if e.achadas[k]}
                {const a = $derived(centro(p.casas[0], e.lado))}
                {const b = $derived(centro(p.casas.at(-1)!, e.lado))}
                <line class="ja-cor-{(k % 9) + 1}" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
              {/if}
            {/each}
            {#if selecao && selecao.length > 1}
              {const a = $derived(centro(selecao[0], e.lado))}
              {const b = $derived(centro(selecao.at(-1)!, e.lado))}
              <line class="ja-caca-atual" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            {/if}
          </svg>
        </div>
      </div>
    </div>
    <div class="ja-caca-abaixo">
      <div class="ja-caca-topo">
        <p class="ja-caca-tema">Tema: <strong>{e.tema}</strong></p>
        <button class="botao botao-pequeno" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
      </div>
      <ul class="ja-caca-lista">
        {#each e.palavras as p, k (p.letras)}
          <li data-achada={e.achadas[k] || undefined}>{p.texto}</li>
        {/each}
      </ul>
      <Status texto={aviso || dica.texto} />
    </div>
  {/if}
</Casca>

<style>
  .ja-caca { --casa: min(calc((100vw - 2 * var(--grade-margem-compacta)) / var(--n)), 40px); }
  .ja-caca-grade {
    position: relative; display: grid; grid-template-columns: repeat(var(--n), var(--casa)); grid-auto-rows: var(--casa);
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
    border-radius: var(--raio-controle); background: var(--superficie); box-shadow: inset 0 0 0 1px var(--borda); cursor: pointer;
  }
  .ja-caca-letra {
    display: grid; place-items: center; position: relative; z-index: 1;
    font: 600 calc(var(--casa) * 0.5) / 1 var(--font-interface); color: var(--texto);
  }
  .ja-caca-letra[data-sel] { color: var(--primaria-texto); font-weight: 800; }
  .ja-caca-tracos { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
  .ja-caca-tracos line { stroke: var(--peca); stroke-opacity: 0.45; stroke-width: 0.78; stroke-linecap: round; }
  .ja-caca-tracos .ja-caca-atual { stroke: var(--primaria); stroke-opacity: 0.35; }
  .ja-caca-abaixo { padding: var(--e-3) var(--grade-margem-compacta) 0; max-width: 560px; margin-inline: auto; width: 100%; box-sizing: border-box; }
  .ja-caca-tema { margin: 0 0 var(--e-2); color: var(--texto-2); font: 400 14px/20px var(--font-interface); text-align: center; }
  .ja-caca-tema strong { color: var(--texto); font-weight: 600; }
  .ja-caca-lista { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: var(--e-2); }
  .ja-caca-lista li {
    padding: 4px 10px; border-radius: var(--raio-controle); border: var(--borda-fina) solid var(--borda); background: var(--superficie);
    font: 500 15px/22px var(--font-interface); color: var(--texto);
  }
  .ja-caca-lista li[data-achada] { color: var(--texto-desabilitado); text-decoration: line-through; background: transparent; }
</style>
