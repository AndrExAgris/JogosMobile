<script lang="ts" generics="Q, E">
  import { untrack, type Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import TelaJogo from './TelaJogo.svelte';
  import Escolha from './Escolha.svelte';
  import Faixa from './Faixa.svelte';
  import Retomar from './Retomar.svelte';
  import type { Opcao } from './tipos.ts';
  import Fim from './Fim.svelte';
  import type { Sessao } from './sessao.svelte.ts';
  import { formatarTempo } from '../estatisticas.ts';
  import { rota } from '../rotas.svelte.ts';

  interface Props {
    sessao: Sessao<Q, E>;
    titulo: string;
    comoJogar: string[];
    opcoes: Opcao[];
    aoEscolher: (id: string) => void;
    tituloEscolha?: string;
    antesDaEscolha?: Snippet;
    /** Opções extras, numa folha aberta pelo botão "Opções" da tela antes do jogo. */
    depoisDaEscolha?: Snippet;
    tituloExtras?: string;
    resumoExtras?: string;
    /** Erros da partida, mostrados no fim (jogos que contam erros). */
    errosFim?: number;
    /** Texto do fim de jogo (o tempo aparece sempre, salvo semRelogio). */
    textoFim?: string;
    tituloFim?: string;
    semDesfazer?: boolean;
    /** Desfazer próprio (ex.: contra o computador, volta dois lances). */
    aoDesfazer?: () => void;
    semRelogio?: boolean;
    /** Informação à esquerda da faixa (o padrão é o nome da variante). */
    faixa?: Snippet;
    /** Centro da faixa, para jogos sem relógio (placar, vez etc.). */
    centro?: Snippet;
    /** Botões e opções abaixo do tabuleiro, ao lado do desfazer. */
    rodape?: Snippet;
    /** Exemplo desenhado no alto do "Como jogar". */
    exemplo?: Snippet;
    children: Snippet;
  }
  let {
    sessao, titulo, comoJogar, opcoes, aoEscolher, tituloEscolha, antesDaEscolha, depoisDaEscolha, tituloExtras, resumoExtras, errosFim, textoFim, tituloFim,
    semDesfazer = false, aoDesfazer, semRelogio = false, faixa, centro, rodape, exemplo, children,
  }: Props = $props();
  let ajuda = $state(false);

  /*
   * Jogo com um modo só: sem tela de escolha. Começa direto e, se houver partida guardada, ela
   * aparece por trás de uma pergunta (Continuar ou Novo jogo), com o relógio parado até a resposta.
   */
  const unica = $derived(opcoes.length === 1 && !antesDaEscolha && !depoisDaEscolha);
  let perguntar = $state(false);
  $effect(() => {
    if (!unica) return;
    const fase = sessao.fase;
    untrack(() => {
      if (fase === 'escolha' && !sessao.erro) aoEscolher(opcoes[0].id);
      else if (fase === 'retomar' && sessao.pendente) {
        sessao.continuar();
        sessao.relogio.parar();
        perguntar = true;
      }
    });
  });
  function seguir() {
    if (!perguntar) return;
    perguntar = false;
    if (!semRelogio && !sessao.terminou) sessao.relogio.iniciar();
  }
  /** "De novo": mesma opção da última partida (guardada pela Escolha), sem passar pela tela de escolha. */
  const idJogo = rota.caminho.replace(/^\/jogo\//, '').split('?')[0];
  function aoDeNovo() {
    let v = '';
    try { v = localStorage.getItem(`ja-escolha:${idJogo}`) ?? ''; } catch { /* sem armazenamento */ }
    if (!opcoes.some((o) => o.id === v)) v = opcoes[0]?.id ?? '';
    sessao.nova();
    if (!unica && v) aoEscolher(v);
  }
  function recomecar() {
    perguntar = false;
    sessao.nova();
  }
</script>

<TelaJogo {titulo} {comoJogar} {exemplo} bind:ajudaAberta={ajuda} aoNova={sessao.fase === 'jogo' ? () => sessao.nova() : undefined}>
  {#if sessao.fase === 'retomar' && sessao.pendente && !unica}
    <Retomar descricao={sessao.pendente.nomeVariante} tempo={semRelogio ? undefined : sessao.pendente.tempo} aoContinuar={() => sessao.continuar()} aoNova={() => sessao.nova()} />
  {:else if sessao.fase === 'escolha' && (!unica || sessao.erro)}
    <Escolha titulo={tituloEscolha} {opcoes} {aoEscolher} aoComoJogar={() => (ajuda = true)} noPe={antesDaEscolha} extras={depoisDaEscolha} {tituloExtras} {resumoExtras}>
      {#snippet antes()}
        {#if sessao.ultimo}
          <button class="ja-ultimo" type="button" onclick={() => sessao.continuarUltimo()}>
            <span class="ja-retomar-icone"><Icone nome="player-play" /></span>
            <span class="ja-ultimo-texto"><strong>Continuar o jogo anterior</strong><small>{sessao.ultimo.nomeVariante}{semRelogio || !sessao.ultimo.tempo ? '' : ` · ${formatarTempo(sessao.ultimo.tempo)}`}</small></span>
            <Icone nome="chevron-right" />
          </button>
        {/if}
        {#if sessao.erro}
          <div class="aviso" data-tipo="erro" role="alert"><Icone nome="alert-triangle" /><div><p class="aviso-titulo">Não deu para começar</p><p>{sessao.erro}</p></div></div>
        {/if}
      {/snippet}
    </Escolha>
  {:else if sessao.fase === 'gerando'}
    <p class="ja-dica" aria-busy="true">Montando a partida…</p>
  {:else if sessao.fase === 'jogo'}
    <Faixa tempo={semRelogio ? undefined : sessao.relogio.ms} aoAjuda={() => (ajuda = true)} {centro}>
      {#snippet esquerda()}
        {#if faixa}{@render faixa()}{:else}<span class="ja-faixa-texto">{sessao.nomeVariante}</span>{/if}
      {/snippet}
    </Faixa>
    {@render children()}
    {#if !semDesfazer || rodape}
      <div class="ja-rodape-jogo">
        {#if !semDesfazer}
          <button class="botao" type="button" disabled={!sessao.podeDesfazer || !!sessao.terminou} onclick={() => (aoDesfazer ? aoDesfazer() : sessao.desfazer())}><Icone nome="arrow-back-up" /><span>Desfazer</span></button>
        {/if}
        {@render rodape?.()}
      </div>
    {/if}
    <!-- Fim de jogo: cartão preso ao pé da tela, sem empurrar o tabuleiro. -->
    {#if sessao.terminou}
      <Fim
        tipo={sessao.terminou}
        titulo={tituloFim ?? (sessao.terminou === 'vitoria' ? (sessao.recorde ? 'Novo recorde!' : 'Resolvido!') : 'Não foi dessa vez')}
        texto={textoFim}
        detalhes={[...(semRelogio ? [] : [['Tempo', formatarTempo(sessao.relogio.ms)] as [string, string]]), ...(errosFim != null ? [['Erros', String(errosFim)] as [string, string]] : [])]}
        aoNova={() => sessao.nova()}
        {aoDeNovo}
      />
    {/if}
    {#if perguntar}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="ja-pergunta-fundo" onclick={(e) => e.target === e.currentTarget && seguir()}>
        <div class="ja-retomar-cartao ja-pergunta" role="dialog" aria-modal="true" aria-labelledby="t-retomar">
          <span class="ja-retomar-icone"><Icone nome="player-pause" /></span>
          <h2 class="ui-subtitulo ja-sem-margem" id="t-retomar">Partida em andamento</h2>
          {#if !semRelogio && sessao.relogio.ms}<p class="ja-dica">{formatarTempo(sessao.relogio.ms)}</p>{/if}
          <div class="ja-retomar-acoes">
            <button class="botao botao-primario" type="button" onclick={seguir}><Icone nome="player-play" /><span>Continuar</span></button>
            <button class="botao" type="button" onclick={recomecar}><Icone nome="plus" /><span>Novo jogo</span></button>
          </div>
        </div>
      </div>
    {/if}
  {/if}
</TelaJogo>
