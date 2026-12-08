<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { LADO, acabou, cabeEmAlgumLugar, colocarBloco, novoBlocos, previa, type EstadoBlocos, type Forma } from '@ja/nucleo-grade/blocos';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Status from '../../lib/jogo/Status.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { vibrar, sentir } from '../../lib/jogo/partida.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = 'blocos';
  const s = new Sessao<Record<string, never>, EstadoBlocos>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [{ id: 'classico', titulo: 'Nova partida', descricao: 'Grade 9 × 9 com quadrados 3 × 3' }];
  const COMO = [
    'Arraste as peças de baixo para a grade. Quando as três forem encaixadas, chegam outras três.',
    'Complete uma linha, uma coluna ou um dos quadrados 3 × 3 para fazer ele sumir e ganhar pontos. Limpar vários de uma vez vale mais, e limpar em jogadas seguidas dá bônus de sequência.',
    'A peça fica embaixo do dedo, no ponto em que você a pegou, e vai para as casas que ela cobre quando você solta. O que vai sumir fica destacado; peça apagada não cabe ali.',
    'A partida acaba quando nenhuma das peças que sobraram cabe na grade. As peças não giram.',
  ];
  const e = $derived(s.estado);
  let recorde = $state(0);
  let aviso = $state('');
  let sumindo = $state<Set<number>>(new Set());
  let grade = $state<HTMLDivElement>();

  function escolher() {
    void s.comecar('classico', 'Blocos', () => ({ quebra: {}, estado: novoBlocos(sementeNova()) }));
  }

  const tamanho = (f: Forma) => [Math.max(...f.map(([x]) => x)) + 1, Math.max(...f.map(([, y]) => y)) + 1];

  // Arrastar: a própria peça segue o dedo (o ponto em que foi pegada fica embaixo dele), sem sombra na grade;
  // ao soltar, vai para as casas que ela está cobrindo.
  let arrasto = $state<{ k: number; x: number; y: number; id: number; fx: number; fy: number } | null>(null);
  let medida = $state({ esq: 0, topo: 0, passo: 0, casa: 0 });
  function medir() {
    // Mede pela própria grade (padding e gap), para a peça voando ter as casas do mesmo tamanho e passo das da grade.
    const r = grade!.getBoundingClientRect();
    const cs = getComputedStyle(grade!);
    const pad = parseFloat(cs.paddingLeft) || 0, gap = parseFloat(cs.columnGap) || 0;
    const casa = (r.width - 2 * pad - (LADO - 1) * gap) / LADO;
    medida = { esq: r.left + pad, topo: r.top + pad, passo: casa + gap, casa };
  }
  const forma = $derived(arrasto && e ? e.mao[arrasto.k]?.forma ?? null : null);
  /**
   * Posição da peça: o ponto em que foi pegada fica sob o dedo. Sobre a grade, ela encaixa na posição
   * válida mais próxima (até uma casa de distância); sem nenhuma, fica no lugar mais perto, em vermelho.
   */
  const posicao = $derived.by(() => {
    if (!arrasto || !forma || !e) return null;
    const [w, h] = tamanho(forma);
    const p = medida.passo;
    const esq = arrasto.x - arrasto.fx * w * p, topo = arrasto.y - arrasto.fy * h * p;
    const gx = (esq - medida.esq) / p, gy = (topo - medida.topo) / p;
    const sobre = gx > -w + 0.5 && gy > -h + 0.5 && gx < LADO - 0.5 && gy < LADO - 0.5;
    if (!sobre) return { esq, topo, cx: -99, cy: -99, sobre: false };
    let melhor: { cx: number; cy: number; d: number } | null = null;
    for (let cy = Math.floor(gy) - 1; cy <= Math.ceil(gy) + 1; cy++) for (let cx = Math.floor(gx) - 1; cx <= Math.ceil(gx) + 1; cx++) {
      const d = (cx - gx) ** 2 + (cy - gy) ** 2;
      if (d <= 1.3 && (!melhor || d < melhor.d) && previa(e.grade, forma, cx, cy)) melhor = { cx, cy, d };
    }
    const cx = melhor?.cx ?? Math.round(gx), cy = melhor?.cy ?? Math.round(gy);
    return { esq: medida.esq + cx * p, topo: medida.topo + cy * p, cx, cy, sobre: true };
  });
  const alvo = $derived(e && forma && posicao?.sobre ? previa(e.grade, forma, posicao.cx, posicao.cy) : null);

  /** Leva o elemento para o body: um ancestral com transform faria o position: fixed contar a partir dele. */
  function noCorpo(no: HTMLElement) {
    document.body.appendChild(no);
    return { destroy: () => no.remove() };
  }
  function pegar(ev: PointerEvent, k: number) {
    if (!e?.mao[k] || s.terminou || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    ev.preventDefault();
    medir();
    // Ponto da peça (de 0 a 1) em que o dedo encostou, medido pelos blocos desenhados (o botão é maior
    // que o desenho, pela folga de toque); fora do desenho, vale o ponto mais perto dele.
    const blocos = [...(ev.currentTarget as HTMLElement).querySelectorAll('span')].map((b) => b.getBoundingClientRect());
    const r = { left: Math.min(...blocos.map((b) => b.left)), top: Math.min(...blocos.map((b) => b.top)), width: 0, height: 0 };
    r.width = Math.max(...blocos.map((b) => b.right)) - r.left;
    r.height = Math.max(...blocos.map((b) => b.bottom)) - r.top;
    const fr = (v: number) => Math.min(1, Math.max(0, v));
    arrasto = { k, x: ev.clientX, y: ev.clientY, id: ev.pointerId, fx: fr((ev.clientX - r.left) / r.width), fy: fr((ev.clientY - r.top) / r.height) };
    vibrar(8);
  }
  function mover(ev: PointerEvent) {
    if (arrasto && ev.pointerId === arrasto.id) arrasto = { ...arrasto, x: ev.clientX, y: ev.clientY };
  }
  function soltar(ev: PointerEvent) {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const k = arrasto.k, pos = posicao, valido = !!alvo;
    if (pos?.sobre && !valido) sentir('erro');
    arrasto = null;
    if (pos && valido) colocar(k, pos.cx, pos.cy);
  }

  function colocar(k: number, x: number, y: number) {
    if (!e) return;
    const r = colocarBloco(e, k, x, y);
    if (!r) return;
    s.mudar(r.estado, false);
    if (r.grupos) {
      vibrar([20, 30, 20]);
      sumindo = new Set(r.limpas);
      setTimeout(() => (sumindo = new Set()), 320);
      aviso = `+${r.ganho} pontos${r.grupos > 1 ? ` · ${r.grupos} de uma vez` : ''}${r.estado.sequencia > 1 ? ` · sequência ${r.estado.sequencia}` : ''}`;
    } else {
      sentir('peca');
      aviso = '';
    }
    if (acabou(r.estado)) setTimeout(() => void s.terminar('derrota'), 450);
  }

  onMount(() => s.carregar());
  $effect(() => {
    if (s.fase === 'jogo') void lerEstatisticas(ID).then((t) => (recorde = t['classico']?.melhorPontuacao ?? 0));
  });
  onDestroy(() => s.destruir());
</script>

<svelte:window onpointermove={mover} onpointerup={soltar} onpointercancel={() => (arrasto = null)} onresize={() => grade && medir()} />

<Casca fimNeutro sessao={s} titulo="Blocos" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Blocos" semRelogio semDesfazer
  tituloFim={s.recorde ? 'Novo recorde!' : 'Sem espaço'} textoFim={e ? `${e.pontos.toLocaleString('pt-BR')} pontos.` : ''}>
  {#snippet faixa()}{#if e}<span class="ja-placar-item"><span class="ja-numero">{e.pontos.toLocaleString('pt-BR')}</span> pontos</span>{/if}{/snippet}
  {#snippet centro()}{#if e}<span class="ja-placar-item">Recorde <span class="ja-numero">{Math.max(recorde, e.pontos).toLocaleString('pt-BR')}</span></span>{/if}{/snippet}
  {#if e}
    <Status texto={aviso} />
    <div class="ja-centro">
      <div class="ja-blocos" bind:this={grade} role="grid" aria-label="Grade dos blocos">
        {#each e.grade as c, i (i)}
          <span class="ja-blocos-casa {c ? `ja-cor-${c}` : ''}" data-cheia={c || undefined}
            data-limpa={alvo?.limpas.has(i) || undefined}
            data-sumindo={sumindo.has(i) || undefined}
            data-caixa={(Math.floor(i / LADO / 3) + Math.floor((i % LADO) / 3)) % 2 || undefined}></span>
        {/each}
      </div>
    </div>
    <div class="ja-blocos-mao" role="group" aria-label="Peças">
      {#each e.mao as p, k (k)}
        <div class="ja-blocos-vaga">
          {#if p}
            {@const [w, h] = tamanho(p.forma)}
            <button type="button" class="ja-blocos-peca ja-cor-{p.cor}" style="--w:{w};--h:{h}" data-arrastando={arrasto?.k === k || undefined} data-presa={!cabeEmAlgumLugar(e.grade, p.forma) || undefined}
              aria-label="Peça de {p.forma.length} {p.forma.length === 1 ? 'bloco' : 'blocos'}" onpointerdown={(ev) => pegar(ev, k)}>
              {#each p.forma as [x, y], j (j)}<span style="--x:{x};--y:{y}"></span>{/each}
            </button>
          {/if}
        </div>
      {/each}
    </div>
    {#if arrasto && forma && posicao}
      {@const p = e.mao[arrasto.k]}
      <div use:noCorpo class="ja-blocos-voando ja-cor-{p?.cor}" data-fora={!posicao.sobre || undefined} data-nao-cabe={(posicao.sobre && !alvo) || undefined}
        style="left:{posicao.esq}px;top:{posicao.topo}px;--passo:{medida.passo}px;--casa:{medida.casa}px" aria-hidden="true">
        {#each forma as [x, y], j (j)}<span style="--x:{x};--y:{y}"></span>{/each}
      </div>
    {/if}
  {/if}
</Casca>
