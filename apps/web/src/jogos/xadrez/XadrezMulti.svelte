<script lang="ts">
  /** Tabuleiro do Xadrez no multiplayer e nos Problemas de Xadrez: cada um vê as próprias peças embaixo. */
  import { corDe, emXeque, lancesXadrez, type EstadoXadrez, type Lance } from '@ja/nucleo-tabuleiro/xadrez';
  import type { AcaoXadrez } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import { deslizarPecas } from '../../lib/jogo/deslize.svelte.ts';
  import { arrastarPeca } from '../../lib/jogo/arrastarPeca.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  const imagens = import.meta.glob('../../../../../packages/ui/pecas/cburnett/*.svg', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
  const img = (p: string) => imagens[Object.keys(imagens).find((k) => k.endsWith(`/${p === p.toUpperCase() ? 'w' : 'b'}${p.toUpperCase()}.svg`))!];
  const NOMES: Record<string, string> = { k: 'rei', q: 'dama', r: 'torre', b: 'bispo', n: 'cavalo', p: 'peão' };

  /** `semCor`: quem usa já diz com que cor se joga. */
  let { estado: e, assento, minhaVez, agir, semCor = false }: PropsTabuleiro<EstadoXadrez, EstadoXadrez, AcaoXadrez> & { semCor?: boolean } = $props();
  const minhaCor = $derived(assento === 1 ? 'p' : 'b');
  const deslizar = deslizarPecas<string>({ casas: () => e.casas, lado: (p) => p === p.toUpperCase(), posicao: (i) => (minhaCor === 'p' ? 63 - i : i), parado: () => arrasto.soltou() });
  const arrasto = arrastarPeca({ pode: (k) => minhaVez && corDe(e.casas[ordem[k]]) === minhaCor, pegar: (k) => (selecionada = ordem[k]), soltar: (k) => tocar(ordem[k]) });
  let selecionada = $state(-1);
  let promocao = $state<Lance[] | null>(null);
  const lances = $derived(minhaVez ? lancesXadrez(e) : []);
  const destinos = $derived(lances.filter((l) => l.de === selecionada));
  const xeque = $derived(!e.fim && emXeque(e) ? e.casas.indexOf(e.vez === 'b' ? 'K' : 'k') : -1);
  // Pretas veem o tabuleiro girado: as próprias peças embaixo.
  const ordem = $derived(minhaCor === 'p' ? Array.from({ length: 64 }, (_, i) => 63 - i) : Array.from({ length: 64 }, (_, i) => i));
  const escura = (i: number) => ((i % 8) + Math.floor(i / 8)) % 2 === 1;
  $effect(() => { if (!minhaVez) { selecionada = -1; promocao = null; } });

  function jogar(l: Lance) {
    selecionada = -1;
    agir({ de: l.de, para: l.para, ...(l.promocao ? { promocao: l.promocao } : {}) });
  }
  function tocar(i: number) {
    if (!minhaVez) return;
    if (corDe(e.casas[i]) === minhaCor) {
      selecionada = selecionada === i ? -1 : i;
      if (selecionada === i && !lances.some((l) => l.de === i)) avisar(xeque >= 0 ? 'Xeque: essa peça não protege o rei.' : 'Essa peça não tem lance agora.');
      return;
    }
    const ls = destinos.filter((l) => l.para === i);
    if (!ls.length) { selecionada = -1; return; }
    if (ls.length > 1) { promocao = ls; return; }
    jogar(ls[0]);
  }
</script>

{#if !semCor}<p class="ja-dica ja-dica-curta">Você joga de {minhaCor === 'b' ? 'brancas' : 'pretas'}</p>{/if}
<Status texto={xeque >= 0 ? (e.vez === minhaCor ? 'Xeque! Proteja o rei.' : 'Xeque!') : ''} />
<div class="ja-centro">
  <div class="ja-tab ja-tab-grade ja-xadrez" style="--ja-colunas:8" {@attach deslizar} {@attach arrasto.anexo}>
    {#each ordem as i, k (i)}
      {const p = $derived(e.casas[i])}
      <button type="button" class="ja-tab-casa" data-escura={escura(i) || undefined} data-coluna={k >= 56 ? String.fromCharCode(97 + (i % 8)) : undefined} data-fileira={k % 8 === 0 ? 8 - Math.floor(i / 8) : undefined} data-selecionada={selecionada === i || undefined}
        data-ultimo={(e.ultimo?.includes(i) && selecionada !== i) || undefined} data-xeque={xeque === i || undefined}
        aria-label="{String.fromCharCode(97 + (i % 8))}{8 - Math.floor(i / 8)}{p ? `, ${NOMES[p.toLowerCase()]} ${corDe(p) === 'b' ? 'branco' : 'preto'}` : ''}"
        onclick={() => tocar(i)}>
        {#if p}<img class="ja-peca-img" src={img(p)} alt="" />{/if}
        {#if destinos.some((l) => l.para === i)}<span class="ja-alvo-ponto ja-sobre"></span>{/if}
      </button>
    {/each}
  </div>
</div>

<Dialogo aberto={!!promocao} titulo="Promover o peão a quê?" aoFechar={() => (promocao = null)}>
  <div class="ja-botoes">
    {#each promocao ?? [] as l (l.promocao)}
      <button class="botao" type="button" onclick={() => { const x = l; promocao = null; jogar(x); }}>
        <img class="ja-peca-mini" src={img(l.promocao!)} alt="" /><span>{NOMES[l.promocao!.toLowerCase()]}</span>
      </button>
    {/each}
  </div>
</Dialogo>
