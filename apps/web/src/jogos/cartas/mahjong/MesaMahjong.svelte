<script lang="ts">
  /** Mesa do Mahjong vista de um lugar: usada no jogo local (contra o computador) e no multiplayer. */
  import { Icone } from '@ja/ui';
  import { MAOS_MAHJONG, NOMES_VENTO, fechou, ventoDe, type AcaoMahjong, type VisaoMahjong } from '@ja/nucleo-cartas/mahjong';
  import { sentir } from '../../../lib/sensacao.ts';
  import Status from '../../../lib/jogo/Status.svelte';
  import { nomePeca } from '../../../lib/mahjong/pecas.ts';
  import PecaMahjong from './PecaMahjong.svelte';

  let { e, eu, nomes, ativo, agir }: { e: VisaoMahjong; eu: number; nomes: string[]; ativo: boolean; agir: (a: AcaoMahjong) => void } = $props();
  const mao = $derived((Array.isArray(e.maos[eu]) ? e.maos[eu] : []) as number[]);
  const minhaVezDescartar = $derived(ativo && e.fase === 'descartar' && e.vez === eu);
  const pedido = $derived(ativo ? e.meuPedido : null);
  const possoFechar = $derived(minhaVezDescartar && fechou(mao, e.expostos[eu].length));
  /** Índice da peça escolhida na mão (tocar de novo descarta). */
  let escolhida = $state(-1);
  $effect(() => { if (!minhaVezDescartar) escolhida = -1; });
  const outros = $derived([1, 2, 3].map((k) => (eu + k) % 4));
  /** Índice da peça recém-comprada (a última igual a ela na mão ordenada). */
  const iComprada = $derived(e.comprada !== null ? mao.lastIndexOf(e.comprada) : -1);

  function tocar(i: number) {
    if (!minhaVezDescartar) return;
    if (escolhida === i) { escolhida = -1; sentir('peca'); agir({ tipo: 'descartar', peca: mao[i] }); }
    else escolhida = i;
  }
  const texto = $derived.by(() => {
    if (e.vencedores) return '';
    const u = e.ultimaMao;
    if (u && e.descartes.every((d) => !d.length) && e.expostos.every((g) => !g.length)) {
      return u.vencedor === null ? 'Mão anterior: ninguém fechou.' : `Mão anterior: ${nomes[u.vencedor]} fez Mahjong${u.de === null ? ' com a própria peça' : ` com o descarte de ${nomes[u.de]}`} (+${u.pontos}).`;
    }
    if (pedido) return `${nomes[e.descarte!.de]} descartou ${nomePeca(e.descarte!.peca)}.`;
    if (e.fase === 'reivindicar') return 'Esperando quem pode pegar o descarte…';
    if (minhaVezDescartar) return possoFechar ? 'Sua mão fechou!' : escolhida >= 0 ? `Toque de novo para descartar ${nomePeca(mao[escolhida])}.` : 'Sua vez: escolha a peça para descartar.';
    return `Vez de ${nomes[e.vez]}.`;
  });
</script>

{#snippet grupos(j: number, tam: 'mini' | 'pequena')}
  {#each e.expostos[j] as g, k (k)}
    <span class="ja-mj-grupo">{#each g.pecas as t, n (n)}<PecaMahjong tipo={t} tamanho={tam} />{/each}</span>
  {/each}
  {#each e.flores[j] as t, n (n)}<span class="ja-mj-flor"><PecaMahjong tipo={t} tamanho="mini" /></span>{/each}
{/snippet}

<div class="ja-mj">
  <p class="ja-mj-topo"><span>Mão {e.numero} de {MAOS_MAHJONG}</span><span class="texto-2">Muro: {e.muro}</span></p>
  <div class="ja-mj-outros">
    {#each outros as j (j)}
      {const m = $derived(e.maos[j])}
      <div class="ja-mj-jogador" data-vez={(!e.vencedores && ((e.fase === 'descartar' && e.vez === j) || (e.descarte?.de === j))) || undefined}>
        <div class="ja-mj-linha">
          <span class="ja-mj-vento">{NOMES_VENTO[ventoDe(e, j)].charAt(0)}</span>
          <span class="ja-mj-nome">{nomes[j]}</span>
          <span class="texto-2 ja-mj-conta">{typeof m === 'number' ? m : m.length} peças · {e.pontos[j]} pts</span>
        </div>
        <div class="ja-mj-expostos">{@render grupos(j, 'mini')}</div>
        <div class="ja-mj-rio">{#each e.descartes[j] as t, n (n)}<PecaMahjong tipo={t} tamanho="mini" />{/each}</div>
      </div>
    {/each}
  </div>

  {#if e.descarte}
    <div class="ja-mj-descarte"><span class="texto-2">Descarte de {nomes[e.descarte.de]}</span><PecaMahjong tipo={e.descarte.peca} /></div>
  {/if}
  <Status {texto} />

  <div class="ja-mj-eu">
    <div class="ja-mj-linha">
      <span class="ja-mj-vento">{NOMES_VENTO[ventoDe(e, eu)].charAt(0)}</span>
      <span class="ja-mj-nome">{nomes[eu]}</span>
      <span class="texto-2 ja-mj-conta">{e.pontos[eu]} pts</span>
    </div>
    {#if e.expostos[eu].length || e.flores[eu].length}<div class="ja-mj-expostos">{@render grupos(eu, 'pequena')}</div>{/if}
    <div class="ja-mj-rio">{#each e.descartes[eu] as t, n (n)}<PecaMahjong tipo={t} tamanho="mini" />{/each}</div>
    {#if pedido}
      <div class="ja-botoes ja-mj-pedidos">
        {#if pedido.mahjong}<button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'mahjong' })}><Icone nome="trophy" /><span>Mahjong!</span></button>{/if}
        {#if pedido.pung}<button class="botao" type="button" onclick={() => agir({ tipo: 'pung' })}><span>Pung</span></button>{/if}
        {#each pedido.chows as c (c.join())}
          <button class="botao" type="button" onclick={() => agir({ tipo: 'chow', com: c })}><span>Chow</span><span class="ja-mj-chow">{#each [...c, e.descarte!.peca].sort((a, b) => a - b) as t, n (n)}<PecaMahjong tipo={t} tamanho="mini" />{/each}</span></button>
        {/each}
        <button class="botao" type="button" onclick={() => agir({ tipo: 'passar' })}><span>Passar</span></button>
      </div>
    {:else if possoFechar}
      <div class="ja-botoes ja-mj-pedidos"><button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'mahjong' })}><Icone nome="trophy" /><span>Mahjong!</span></button></div>
    {/if}
    <div class="ja-mj-mao" role="group" aria-label="Suas peças">
      {#each mao as t, i (i)}
        <button type="button" class="ja-mj-na-mao" data-escolhida={escolhida === i || undefined} data-comprada={i === iComprada || undefined} disabled={!minhaVezDescartar}
          aria-label="{nomePeca(t)}{escolhida === i ? ', escolhida: toque de novo para descartar' : ''}" onclick={() => tocar(i)}>
          <PecaMahjong tipo={t} />
        </button>
      {/each}
    </div>
  </div>
</div>
