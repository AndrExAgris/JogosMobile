<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { apostar, dobrar, novoVinte, parar, pedir, pontos, type EstadoVinte } from '@ja/nucleo-cartas/vinte-e-um';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/cassino/Mesa.svelte';
  import Ficha from '../../lib/jogo/cassino/Ficha.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/sensacao.ts';
  import Carta from './Carta.svelte';

  const s = new Sessao<{ semente: string }, EstadoVinte>('vinte-e-um', { semRelogio: true, pontuacao: (e) => e.fichas,
    fim: (_q, e) => (e.fase === 'fim' && e.fichas <= 0 ? 'derrota' : null) });
  const COMO = [
    'Chegue mais perto de 21 que a banca, sem passar. Figuras valem 10; o Ás vale 1 ou 11, o que for melhor.',
    'Toque nas fichas para montar a aposta e em Distribuir. Depois, Pedir compra mais uma carta e Parar passa a vez para a banca. Dobrar dobra a aposta e compra só mais uma carta.',
    'A banca compra até ter 17 ou mais. Vinte e um com as duas primeiras cartas paga 3 para 2; empate devolve a aposta.',
    'Você começa com 100 fichas. A partida acaba quando você sai da mesa ou as fichas acabam; o recorde é o maior saldo ao sair.',
  ];
  const FICHAS = [5, 10, 25, 50, 100];
  const e = $derived(s.estado);
  /** Fichas da aposta sendo montada (antes de distribuir). */
  let pilha = $state<number[]>([]);
  let ultima = $state(0);
  const montada = $derived(pilha.reduce((a, b) => a + b, 0));

  function comecar() {
    const semente = sementeNova();
    pilha = [];
    ultima = 0;
    void s.comecar('mesa', 'Contra a banca', () => ({ quebra: { semente }, estado: novoVinte(semente) }));
  }
  function jogar(n: EstadoVinte) {
    s.mudar(n, false);
    if (n.fase === 'fim') sentir(n.resultado === 'derrota' ? 'erro' : n.resultado === 'empate' ? 'peca' : 'acerto');
    if (n.fase === 'fim' && n.fichas <= 0) s.terminarEm('derrota', 900);
  }
  function porFicha(v: number) {
    if (!e || montada + v > e.fichas) return;
    pilha = [...pilha, v];
    vibrar(8);
  }
  function distribuir(valor = montada) {
    if (!e || !s.quebra || valor <= 0 || valor > e.fichas) return;
    ultima = valor;
    pilha = [];
    jogar(apostar(e, valor, s.quebra.semente));
  }
  const sair = () => e && void s.terminar(e.fichas >= 100 ? 'vitoria' : 'derrota');

  /** Total da banca: com a carta virada, só o que está à mostra. */
  const totalBanca = $derived(e ? pontos(e.banca) : 0);
  const totalJogador = $derived(e ? pontos(e.jogador) : 0);
  const saldoMao = $derived.by(() => {
    if (!e || e.fase !== 'fim') return 0;
    return ({ vitoria: e.aposta, blackjack: Math.floor(e.aposta * 1.5), empate: 0, derrota: -e.aposta, '': 0 })[e.resultado];
  });
  const RESULTADO: Record<string, string> = { vitoria: 'Você ganhou', derrota: 'A banca ganhou', empate: 'Empate', blackjack: 'Vinte e um!' };

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

{#snippet total(n: number)}<span class="ja-cassino-total" data-estourou={n > 21 || undefined} data-21={n === 21 || undefined}>{n}</span>{/snippet}

<Casca fimNeutro sessao={s} titulo="Vinte e Um" comoJogar={COMO} opcoes={[{ id: 'n', titulo: 'Sentar à mesa', descricao: 'Começa com 100 fichas' }]} aoEscolher={comecar} semRelogio semDesfazer
  tituloFim={e && e.fichas <= 0 ? 'As fichas acabaram' : s.recorde ? 'Novo recorde!' : 'Você saiu da mesa'} textoFim="">
  {#snippet faixa()}{#if e}<span class="ja-faixa-texto">Mão {Math.max(1, e.rodada)}</span>{/if}{/snippet}
  {#if e && s.quebra}
    <Mesa fichas={e.fase === 'apostando' || e.fase === 'fim' ? e.fichas - montada : e.fichas}>
      {#snippet banca()}
        <span class="ja-cassino-rotulo">Banca {#if e.banca.length}{@render total(totalBanca)}{/if}</span>
        <div class="ja-cassino-cartas">{#each e.banca as c, k (`${e.rodada}-${k}`)}<Carta carta={c} />{/each}</div>
      {/snippet}
      {#snippet recado()}
        {#if e.fase === 'fim' && e.resultado}
          <span class="ja-cassino-faixa" data-tipo={saldoMao > 0 ? 'ganhou' : saldoMao < 0 ? 'perdeu' : undefined}>
            {RESULTADO[e.resultado]}{saldoMao ? ` · ${saldoMao > 0 ? '+' : '−'}${Math.abs(saldoMao)}` : ''}
          </span>
        {:else if e.fase === 'jogando'}
          <span class="ja-cassino-aposta"><Ficha valor={e.aposta >= 100 ? 100 : e.aposta >= 50 ? 50 : e.aposta >= 25 ? 25 : e.aposta >= 10 ? 10 : 5} pequena /> Aposta {e.aposta}</span>
        {:else if montada}
          <span class="ja-cassino-aposta"><span class="ja-cassino-pilha">{#each pilha.slice(-6) as v, k (k)}<Ficha valor={v} pequena />{/each}</span> Aposta {montada}</span>
        {:else}
          <span class="ja-cassino-faixa">Faça a sua aposta</span>
        {/if}
      {/snippet}
      {#snippet jogador()}
        <div class="ja-cassino-cartas">{#each e.jogador as c, k (`${e.rodada}-${k}`)}<Carta carta={c} />{/each}</div>
        <span class="ja-cassino-rotulo">Você {#if e.jogador.length}{@render total(totalJogador)}{/if}</span>
      {/snippet}
      {#snippet acoes()}
        {#if !s.terminou}
          {#if e.fase === 'jogando'}
            <div class="ja-cassino-botoes">
              <button class="botao" type="button" disabled={e.jogador.length !== 2 || e.fichas < e.aposta} onclick={() => jogar(dobrar(e))}><Icone nome="coins" /><span>Dobrar</span></button>
              <button class="botao" type="button" onclick={() => jogar(parar(e))}><Icone nome="hand-stop" /><span>Parar</span></button>
              <button class="botao botao-primario" type="button" onclick={() => jogar(pedir(e))}><Icone nome="plus" /><span>Pedir</span></button>
            </div>
          {:else if e.fase === 'fim' && !montada && ultima && ultima <= e.fichas}
            <div class="ja-cassino-fichas" role="group" aria-label="Fichas">
              {#each FICHAS as v (v)}<button type="button" aria-label="Apostar {v}" disabled={v > e.fichas} onclick={() => porFicha(v)}><Ficha valor={v} /></button>{/each}
            </div>
            <div class="ja-cassino-botoes">
              <button class="botao" type="button" onclick={sair}><Icone nome="door-exit" /><span>Sair</span></button>
              <button class="botao botao-primario" type="button" onclick={() => distribuir(ultima)}><Icone nome="repeat" /><span>Repetir {ultima}</span></button>
            </div>
          {:else}
            <div class="ja-cassino-fichas" role="group" aria-label="Fichas">
              {#each FICHAS as v (v)}<button type="button" aria-label="Apostar {v}" disabled={montada + v > e.fichas} onclick={() => porFicha(v)}><Ficha valor={v} /></button>{/each}
            </div>
            <div class="ja-cassino-botoes">
              {#if montada}
                <button class="botao" type="button" onclick={() => (pilha = [])}><Icone nome="x" /><span>Limpar</span></button>
              {:else if e.rodada > 0}
                <button class="botao" type="button" onclick={sair}><Icone nome="door-exit" /><span>Sair</span></button>
              {/if}
              <button class="botao botao-primario" type="button" disabled={!montada} onclick={() => distribuir()}><Icone nome="cards" /><span>Distribuir</span></button>
            </div>
          {/if}
        {/if}
      {/snippet}
    </Mesa>
  {/if}
</Casca>
