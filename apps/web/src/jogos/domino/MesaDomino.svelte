<script lang="ts">
  import { usarNovas } from '../../lib/jogo/novas.svelte.ts';
  /** Mesa do Dominó, vista de um assento: usada no jogo local (contra o computador) e no multiplayer. */
  import { Icone } from '@ja/ui';
  import { ALVO_DOMINO, ladosValidos, pontas, somaPedras, type AcaoDomino, type Lado, type Pedra, type VisaoDomino } from '@ja/nucleo-tabuleiro/domino';
  import Status from '../../lib/jogo/Status.svelte';
  import PedraDomino from './PedraDomino.svelte';

  let { e, eu, nomes, ativo, agir }: { e: VisaoDomino; eu: number; nomes: string[]; ativo: boolean; agir: (a: AcaoDomino) => void } = $props();
  const mao = $derived((Array.isArray(e.maos[eu]) ? e.maos[eu] : []) as Pedra[]);
  const novas = usarNovas(() => mao.map((p) => `${p[0]}-${p[1]}`));
  const pt = $derived(pontas(e));
  /** Pedra tocada que encaixa nos dois lados: espera a escolha do lado. */
  let escolhendo = $state<number | null>(null);
  $effect(() => { if (!ativo) escolhendo = null; });
  const pedeAcao = $derived(ativo && !mao.some((p) => ladosValidos(e, p).length));
  const lado = (j: number) => (e.duplas ? j % 2 : j);
  const outros = $derived(Array.from({ length: e.jogadores }, (_, k) => (eu + k) % e.jogadores).filter((j) => j !== eu));

  function tocar(i: number) {
    if (!ativo) return;
    const l = ladosValidos(e, mao[i]);
    if (!l.length) return;
    if (l.length === 1) { escolhendo = null; agir({ tipo: 'jogar', pedra: i, lado: l[0] }); }
    else escolhendo = i;
  }
  function jogarNo(l: Lado) {
    if (escolhendo === null) return;
    const i = escolhendo;
    escolhendo = null;
    agir({ tipo: 'jogar', pedra: i, lado: l });
  }
  const textoUltimo = $derived.by(() => {
    if (e.ultimaMao && !e.mesa.length && e.vencedor === null) {
      const f = e.ultimaMao;
      if (f.jogador === null) return 'Trancou empatado: ninguém marca. Nova mão.';
      return `${nomes[f.jogador]} ${f.motivo === 'batida' ? 'bateu' : 'ganhou no trancado'}: +${f.pontos}. Nova mão.`;
    }
    const u = e.ultima;
    if (!u) return e.obrigatoria ? `${nomes[e.vez]} sai com a carroça de ${e.obrigatoria[0]}.` : `${nomes[e.vez]} começa.`;
    return u.tipo === 'comprar' ? `${nomes[u.jogador]} comprou.` : u.tipo === 'passar' ? `${nomes[u.jogador]} passou.` : '';
  });
  const placar = $derived(e.duplas ? `${nomes[eu] === 'Você' ? 'Vocês' : 'Nós'} ${e.pontos[lado(eu)]} × ${e.pontos[1 - lado(eu)]} Eles` : '');
</script>

<div class="ja-domino">
  <div class="ja-domino-outros" style="--n:{outros.length}">
    {#each outros as j (j)}
      {const m = $derived(e.maos[j])}
      <div class="ja-domino-jogador" data-vez={(e.vez === j && e.vencedor === null) || undefined} data-parceiro={(e.duplas && lado(j) === lado(eu)) || undefined} data-fora={e.fora?.includes(j) || undefined}>
        <span class="ja-domino-nome">{nomes[j]}</span>
        <span class="ja-domino-info"><Icone nome="square" pequeno />{typeof m === 'number' ? m : m.length}{#if !e.duplas}<span>· {e.pontos[j]} pts</span>{/if}</span>
      </div>
    {/each}
  </div>
  <p class="ja-domino-placar">
    {#if e.duplas}{placar}{:else}Você {e.pontos[eu]} pts{/if} <span class="texto-2">· até {ALVO_DOMINO}</span>
    {#if e.monte}<span class="texto-2"> · monte {e.monte}</span>{/if}
  </p>

  <div class="ja-domino-mesa" aria-label="Mesa">
    {#if e.mesa.length}
      {#each e.mesa as p, k (k)}
        <span class="ja-domino-na-mesa" data-ponta={k === 0 || k === e.mesa.length - 1 || undefined} data-dupla={p[0] === p[1] || undefined}><PedraDomino a={p[0]} b={p[1]} deitada={p[0] !== p[1]} /></span>
      {/each}
    {:else}
      <span class="ja-dica">Mesa vazia</span>
    {/if}
  </div>
  <Status texto={textoUltimo} />

  <div class="ja-domino-minha">
    {#if escolhendo !== null && pt}
      <div class="ja-botoes">
        <button class="botao" type="button" onclick={() => jogarNo('e')}><Icone nome="arrow-left" /><span>Na ponta do {pt[0]}</span></button>
        <button class="botao" type="button" onclick={() => jogarNo('d')}><span>Na ponta do {pt[1]}</span><Icone nome="arrow-right" /></button>
      </div>
    {:else if pedeAcao}
      <div class="ja-botoes">
        {#if e.monte}<button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'comprar' })}><Icone nome="plus" /><span>Comprar</span></button>
        {:else}<button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'passar' })}><span>Passar</span></button>{/if}
      </div>
    {:else}
      <p class="ja-dica ja-dica-curta">{ativo ? 'Sua vez: toque numa pedra que encaixe.' : e.vencedor === null ? `Vez: ${nomes[e.vez]}.` : ''}</p>
    {/if}
    <div class="ja-domino-mao" data-ativo={ativo || undefined} role="group" aria-label="Suas pedras ({somaPedras(mao)} pontos)">
      {#each mao as p, i (`${p[0]}-${p[1]}`)}
        {const serve = $derived(ativo && ladosValidos(e, p).length > 0)}
        <button type="button" class="ja-domino-pedra" data-nova={novas.tem(i) || undefined} data-serve={serve || undefined} data-escolhida={escolhendo === i || undefined} disabled={!serve}
          aria-label="Pedra {p[0]} e {p[1]}" onclick={() => tocar(i)}>
          <PedraDomino a={p[0]} b={p[1]} />
        </button>
      {/each}
    </div>
  </div>
</div>
