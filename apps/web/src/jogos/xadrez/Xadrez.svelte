<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { corDe, emXeque, jogarXadrez, lancesXadrez, novoXadrez, type EstadoXadrez, type Lance } from '@ja/nucleo-tabuleiro/xadrez';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { deslizarPecas } from '../../lib/jogo/deslize.svelte.ts';
  import { arrastarPeca } from '../../lib/jogo/arrastarPeca.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { usarComputador } from '../../lib/jogo/computador.svelte.ts';
  import { nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';

  const imagens = import.meta.glob('../../../../../packages/ui/pecas/cburnett/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
  const img = (p: string) => imagens[Object.keys(imagens).find((k) => k.endsWith(`/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}.svg`))!];
  const NOMES: Record<string, string> = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };

  const s = new Sessao<{ modo: string; ia?: NivelIA }, EstadoXadrez>('xadrez', { semRelogio: true, semEstatisticas: true });
  const COMO = [
    'Dois jogadores no mesmo aparelho, com o celular deitado na mesa: brancas embaixo, pretas em cima, e cada um tem o seu lado da tela virado para si. As brancas começam. Toque numa peça e depois na casa de destino; os pontos mostram os lances possíveis.',
    'Valem todas as regras: roque (mova o rei duas casas), en passant, promoção do peão, xeque-mate, afogamento, material insuficiente, 50 lances sem captura nem lance de peão e a mesma posição três vezes.',
  ];
  const deslizar = deslizarPecas<string>({ casas: () => s.estado?.casas, lado: (p) => p === p.toUpperCase(), parado: () => arrasto.soltou() });
  const arrasto = arrastarPeca({ pode: (k) => !!s.estado && !s.terminou && !(ia && s.estado.vez === 'p') && corDe(s.estado.casas[k]) === s.estado.vez, pegar: (k) => (selecionada = k), soltar: (k) => tocar(k) });
  let selecionada = $state(-1);
  const OPCOES = [...opcoesIA('Você de brancas contra o computador'), { id: '2', titulo: 'Dois jogadores', descricao: 'No mesmo aparelho' }];
  const ia = $derived(s.quebra?.ia);
  const pc = usarComputador<EstadoXadrez, Lance>({ jogo: 'xadrez', sessao: s, vez: (e) => e.vez === 'p', aplicar: (l) => jogar(l), atraso: 300 });
  function comecar(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { modo: id, ia: nivelDoId(id) }, estado: novoXadrez() }));
  }
  let promocao = $state<Lance[] | null>(null);
  const lances = $derived(s.estado ? lancesXadrez(s.estado) : []);
  const destinos = $derived(lances.filter((l) => l.de === selecionada));
  const xeque = $derived(s.estado && !s.estado.fim && emXeque(s.estado) ? s.estado.casas.indexOf(s.estado.vez === 'b' ? 'K' : 'k') : -1);
  const ordem = Array.from({ length: 64 }, (_, i) => i);
  /** A dois no mesmo aparelho: mesa, com o tabuleiro parado e cada lado virado para o seu jogador. */
  const mesa = $derived(!!s.estado && !ia);
  /** Peças que cada lado já tomou (as que faltam do outro, contando do jogo inicial; promoção não conta). */
  const INICIAIS: Record<string, number> = { q: 1, r: 2, b: 2, n: 2, p: 8 };
  const capturadas = $derived.by(() => {
    const casas = s.estado?.casas ?? [];
    const de = (cor: 'b' | 'p') => Object.entries(INICIAIS).flatMap(([t, n]) => {
      const peca = cor === 'b' ? t.toUpperCase() : t;
      return Array(Math.max(0, n - casas.filter((c) => c === peca).length)).fill(peca) as string[];
    });
    return [de('p'), de('b')];
  });
  const textoFim = $derived.by(() => {
    const f = s.estado?.fim;
    if (!f) return '';
    if (f.tipo === 'mate') return ia ? (f.vencedor === 'b' ? 'Xeque-mate: você venceu!' : 'Xeque-mate: o computador venceu.') : `Xeque-mate: ${f.vencedor === 'b' ? 'brancas' : 'pretas'} venceram!`;
    return { afogamento: 'Empate por afogamento.', material: 'Empate: material insuficiente.', '50 lances': 'Empate pela regra dos 50 lances.', repeticao: 'Empate: a mesma posição apareceu três vezes.' }[f.tipo];
  });

  function jogar(l: Lance) {
    if (!s.estado) return;
    const n = jogarXadrez(s.estado, l);
    selecionada = -1;
    s.mudar(n);
    if (!n.fim && emXeque(n)) sentir('vez');
    if (n.fim) void s.terminar(!n.fim.vencedor ? 'empate' : ia && n.fim.vencedor === 'p' ? 'derrota' : 'vitoria');
  }
  function tocar(i: number) {
    if (!s.estado || s.terminou || (ia && s.estado.vez === 'p')) return;
    if (corDe(s.estado.casas[i]) === s.estado.vez) {
      selecionada = selecionada === i ? -1 : i;
      if (selecionada === i && !lances.some((l) => l.de === i)) avisar(xeque >= 0 ? 'Xeque: essa peça não protege o rei.' : 'Essa peça não tem lance agora.');
      return;
    }
    const ls = destinos.filter((l) => l.para === i);
    if (!ls.length) { selecionada = -1; return; }
    if (ls.length > 1) { promocao = ls; return; }
    jogar(ls[0]);
  }
  const escura = (i: number) => ((i % 8) + Math.floor(i / 8)) % 2 === 1;
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

{#snippet tomadas(j: number)}
  <div class="ja-xadrez-capturadas" data-tem={capturadas[j].length > 0 || undefined} data-muitas={(ia && capturadas[j].length > 7) || undefined} role="img" aria-label="Peças tomadas {ia ? (j ? 'pelo computador' : 'por você') : ''}: {capturadas[j].length}">
    {#each capturadas[j] as p, k (k)}<img class="ja-peca-mini" src={img(p)} alt="" />{/each}
  </div>
{/snippet}

<Casca sessao={s} titulo="Xadrez" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} aoDesfazer={pc.desfazer} tituloEscolha="Quem joga?" tituloFim={textoFim} textoFim="" semRelogio semDesfazer={mesa}>
  {#if s.estado}
    <Mesa ativa={mesa} nomes={ia ? ['Você (brancas)', 'Computador'] : ['Brancas', 'Pretas']} vez={s.terminou ? -1 : s.estado.vez === 'b' ? 0 : 1} pensando={pc.pensando}
      status={xeque >= 0 && !s.terminou ? 'Xeque!' : ''} aoDesfazer={pc.desfazer} podeDesfazer={s.podeDesfazer && !s.terminou}>
      {#snippet lado(j)}
        {@render tomadas(j)}
      {/snippet}
    {#if ia}<div class="ja-xadrez-tomadas">{@render tomadas(0)}{@render tomadas(1)}</div>{/if}
    <div class="ja-centro">
      <div class="ja-tab ja-tab-grade ja-xadrez" data-tomadas={ia ? '' : undefined} style="--ja-colunas:8" {@attach deslizar} {@attach arrasto.anexo}>
        {#each ordem as i, k (i)}
          {const p = $derived(s.estado.casas[i])}
          <button
            type="button"
            class="ja-tab-casa"
            data-escura={escura(i) || undefined} data-coluna={k >= 56 ? String.fromCharCode(97 + (i % 8)) : undefined} data-fileira={k % 8 === 0 ? 8 - Math.floor(i / 8) : undefined}
            data-selecionada={selecionada === i || undefined}
            data-ultimo={(s.estado.ultimo?.includes(i) && selecionada !== i) || undefined}
            data-xeque={xeque === i || undefined}
            aria-label="{String.fromCharCode(97 + (i % 8))}{8 - Math.floor(i / 8)}{p ? `, ${NOMES[p.toLowerCase()]} ${corDe(p) === 'b' ? 'branco' : 'preto'}` : ''}"
            onclick={() => tocar(i)}
          >
            {#if p}<img class="ja-peca-img" src={img(p)} alt="" />{/if}
            {#if destinos.some((l) => l.para === i)}<span class="ja-alvo-ponto ja-sobre"></span>{/if}
          </button>
        {/each}
      </div>
    </div>
    </Mesa>
  {/if}
</Casca>

<Dialogo aberto={!!promocao} titulo="Promover o peão a quê?" aoFechar={() => (promocao = null)}>
  <div class="ja-botoes">
    {#each promocao ?? [] as l (l.promocao)}
      <button class="botao" type="button" onclick={() => { const x = l; promocao = null; jogar(x); }}>
        <img class="ja-peca-mini" src={img(l.promocao!)} alt="" /><span>{NOMES[l.promocao!.toLowerCase()]}</span>
      </button>
    {/each}
  </div>
</Dialogo>

<style>
  .ja-xadrez-capturadas { display: flex; flex-wrap: wrap; gap: 0; min-height: 22px; }
  /* Fundo médio: as peças pretas sumiam no fundo escuro do app. */
  .ja-xadrez-capturadas[data-tem] { background: color-mix(in oklab, var(--ja-branca) 52%, var(--ja-preta)); border-radius: var(--raio-controle); padding-inline: 2px 6px; }
  /* Contra o computador: as suas à esquerda, as dele à direita, numa linha só; o tabuleiro cede essa altura em telas baixas. */
  .ja-xadrez-tomadas { display: flex; justify-content: space-between; gap: var(--e-2); width: min(100%, 552px); margin-inline: auto; padding-inline: var(--grade-margem-compacta); box-sizing: border-box; }
  .ja-xadrez-tomadas .ja-xadrez-capturadas { flex-wrap: nowrap; }
  .ja-xadrez-tomadas .ja-xadrez-capturadas[data-muitas] .ja-peca-mini:not(:last-child) { margin-right: -12px; }
  .ja-xadrez[data-tomadas] { --lado: min(calc(100vw - 2 * var(--grade-margem-compacta)), 520px, calc(100dvh - 334px)); }
  .ja-xadrez-capturadas .ja-peca-mini { width: 22px; height: 22px; margin-right: -4px; }
</style>
