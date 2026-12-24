<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { scale } from 'svelte/transition';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { FORMACOES, acharFormacao, combinam, dica as acharDica, embaralhar, livresDe, novaPaciencia, paresLivres, retirar, venceu, type EstadoPaciencia } from '@ja/nucleo-cartas/mahjong-paciencia';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import Status from '../../../lib/jogo/Status.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import { menosMovimento, sentir, tremer, vibrar } from '../../../lib/sensacao.ts';
  import { avisar } from '../../../lib/aviso.svelte.ts';
  import { artePeca, nomePeca } from '../../../lib/mahjong/pecas.ts';

  const s = new Sessao<{ formacao: string }, EstadoPaciencia>('mahjong-paciencia');
  const OPCOES = FORMACOES.map((f) => ({ id: f.id, titulo: f.nome, descricao: `${f.posicoes.length} peças` }));
  const COMO = [
    'Retire as peças aos pares: toque em duas peças iguais que estejam livres.',
    'Uma peça está livre quando não há nada por cima dela e pelo menos um dos lados (esquerdo ou direito) está desimpedido. As peças presas ficam mais escuras.',
    'As quatro estações combinam entre si, e as quatro flores também, mesmo com desenhos diferentes.',
    'Toda partida tem solução. Travou? A dica mostra um par; se não houver mais pares livres, embaralhe as peças que sobraram (a nova arrumação também tem solução).',
  ];
  let area = $state<HTMLElement>();
  let escolhida = $state(-1);
  let destaque = $state<[number, number] | null>(null);
  let largura = $state(360);
  let altura = $state(560);
  const e = $derived(s.estado);
  const f = $derived(e ? acharFormacao(e.formacao) : null);
  const livres = $derived(e ? livresDe(e) : []);
  const pares = $derived(e ? paresLivres(e).length : 0);
  const restam = $derived(e ? e.pecas.filter((t) => t >= 0).length : 0);
  /** Proporção da peça (300 × 420) e o deslocamento de cada camada, em meias peças. */
  const PROP = 1.4, CAMADA = 0.16;
  const medida = $derived.by(() => {
    if (!f) return { u: 10, w: 0, h: 0 };
    const mx = Math.max(...f.posicoes.map((p) => p.x)) + 2, my = Math.max(...f.posicoes.map((p) => p.y)) + 2;
    const mz = Math.max(...f.posicoes.map((p) => p.z));
    // Desconta o espaçamento lateral da área e a espessura da peça (que sai à direita e embaixo).
    const u = Math.min((largura - 32) / (mx + mz * CAMADA + 0.3), (altura - 16) / (my * PROP + mz * CAMADA + 0.3));
    return { u, w: u * (mx + mz * CAMADA), h: u * (my * PROP + mz * CAMADA), mz };
  });
  /** Ordem de desenho: camada, depois linha, depois coluna da direita para a esquerda (a sombra cai certo). */
  const ordem = $derived(f ? f.posicoes.map((_, i) => i).sort((a, b) => {
    const p = f.posicoes[a], q = f.posicoes[b];
    return p.z - q.z || p.y - q.y || q.x - p.x;
  }) : []);

  function comecar(id: string) {
    escolhida = -1;
    destaque = null;
    void s.comecar(id, acharFormacao(id).nome, () => ({ quebra: { formacao: id }, estado: novaPaciencia(id, sementeNova()) }));
  }
  function tocar(i: number) {
    if (!e || s.terminou || e.pecas[i] < 0) return;
    destaque = null;
    if (!livres[i]) { vibrar(30); tremer(area?.querySelector<HTMLElement>(`[data-peca="${i}"]`)); avisar('Peça presa: precisa de um lado livre e nada por cima.'); return; }
    if (escolhida === i) { escolhida = -1; return; }
    if (escolhida >= 0 && combinam(e.pecas[escolhida], e.pecas[i])) {
      const n = retirar(e, escolhida, i);
      escolhida = -1;
      if (!n) return;
      s.mudar(n);
      sentir('peca');
      if (venceu(n)) void s.terminar('vitoria');
      return;
    }
    escolhida = i;
  }
  function pedirDica() {
    if (!e || s.terminou) return;
    destaque = acharDica(e);
    escolhida = -1;
    if (destaque) s.mudar({ ...e, dicas: e.dicas + 1 }, false);
  }
  function misturar() {
    if (!e || s.terminou) return;
    escolhida = -1;
    destaque = null;
    s.mudar(embaralhar(e, sementeNova()));
  }
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Mahjong Paciência" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} tituloEscolha="Escolha a formação"
  textoFim={e ? `${e.embaralhadas ? `${e.embaralhadas} ${e.embaralhadas === 1 ? 'embaralhada' : 'embaralhadas'}` : 'Sem embaralhar'}, ${e.dicas} ${e.dicas === 1 ? 'dica' : 'dicas'}.` : ''}>
  {#snippet faixa()}
    {#if e}<span class="ja-faixa-texto"><span class="ja-numero">{restam}</span> peças</span>{/if}
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
    <button class={['botao', !pares && !s.terminou && 'botao-primario']} type="button" disabled={!!s.terminou} onclick={misturar}><Icone nome="arrows-shuffle" /><span>Embaralhar</span></button>
  {/snippet}
  {#if e && f}
    <Status texto={s.terminou ? '' : !pares ? 'Sem pares livres: embaralhe as peças.' : escolhida >= 0 ? nomePeca(e.pecas[escolhida]) : `${pares} ${pares === 1 ? 'par livre' : 'pares livres'}`} />
    <div class="ja-mahjong-area" bind:clientWidth={largura} bind:clientHeight={altura}>
      <div class="ja-mahjong" bind:this={area} style="width:{medida.w}px;height:{medida.h}px;--u:{medida.u}px">
        {#each ordem as i (i)}
          {const p = $derived(f.posicoes[i])}
          {const t = $derived(e.pecas[i])}
          {#if t >= 0}
            <button type="button" class="ja-mahjong-peca" data-peca={i} out:scale={{ duration: menosMovimento() ? 0 : 220, start: 0.6 }} data-presa={!livres[i] || undefined} data-escolhida={escolhida === i || undefined}
              data-dica={(destaque && (destaque[0] === i || destaque[1] === i)) || undefined}
              style="left:{(p.x + ((medida.mz ?? 0) - p.z) * CAMADA) * medida.u}px;top:{(p.y * PROP + ((medida.mz ?? 0) - p.z) * CAMADA) * medida.u}px;z-index:{p.z * 100 + p.y}"
              aria-label="{nomePeca(t)}{livres[i] ? '' : ', presa'}" onclick={() => tocar(i)}>
              <img src={artePeca(t)} alt="" draggable="false" />
            </button>
          {/if}
        {/each}
      </div>
    </div>
  {/if}
</Casca>
