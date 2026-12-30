<script lang="ts" generics="Q, E">
  import { untrack, type Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import TelaJogo from './TelaJogo.svelte';
  import Escolha from './Escolha.svelte';
  import Faixa from './Faixa.svelte';
  import type { Opcao } from './tipos.ts';
  import Fim from './Fim.svelte';
  import Carregando from '../Carregando.svelte';
  import Dialogo from './Dialogo.svelte';
  import type { Sessao } from './sessao.svelte.ts';
  import { formatarTempo } from '../estatisticas.ts';
  import { fraseDosPontos } from '../tipos-jogo.ts';
  import { fontesDoJogo, idAtual } from '../jogos-unidos.ts';
  import { rota } from '../rotas.svelte.ts';

  interface Props {
    sessao: Sessao<Q, E>;
    titulo: string;
    comoJogar: string[];
    opcoes: Opcao[];
    aoEscolher: (id: string) => void;
    tituloEscolha?: string;
    /** Controle compacto acima das opções; recebe a opção marcada, para mostrar só o que vale para ela. */
    antesDaEscolha?: Snippet<[string]>;
    /** Opções extras, numa folha aberta pelo botão "Opções" da tela antes do jogo. */
    depoisDaEscolha?: Snippet;
    tituloExtras?: string;
    resumoExtras?: string;
    /** Opção que vem marcada sem escolha guardada (o normal é a do meio). */
    opcaoPadrao?: string;
    /** Rótulo à esquerda do botão de extras na tela antes do jogo. */
    rotuloExtras?: { titulo: string; valor: string };
    /** Linhas a mais no fim de jogo (ex.: dicas usadas). */
    detalhesFim?: [string, string][];
    /** Erros da partida, mostrados no fim (jogos que contam erros). */
    errosFim?: number;
    /** Texto do fim de jogo (o tempo aparece sempre, salvo semRelogio). */
    textoFim?: string;
    tituloFim?: string;
    /** Jogos de pontuação: sem vitória, o fim diz "Fim de jogo" em vez de "Derrota". */
    fimNeutro?: boolean;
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
    sessao, titulo, comoJogar, opcoes, aoEscolher, tituloEscolha, antesDaEscolha, depoisDaEscolha, tituloExtras, resumoExtras, opcaoPadrao, rotuloExtras, detalhesFim = [], errosFim, textoFim, tituloFim, fimNeutro = false,
    semDesfazer = false, aoDesfazer, semRelogio = false, faixa, centro, rodape, exemplo, children,
  }: Props = $props();
  let ajuda = $state(false);
  const idJogo = rota.caminho.replace(/^\/jogo\//, '').split('?')[0];
  /** Jogos unidos: os números da tela antes do jogo são os do modo escolhido. */
  const fonte = $derived(fontesDoJogo(idAtual(idJogo)).some((f) => f.id === sessao.jogo) ? sessao.jogo : undefined);

  /*
   * Jogo com um modo só: sem tela de escolha, começa direto. Com partida guardada, mostra a tela
   * do jogo com "Continuar partida" no meio e o Jogar começando outra (vale para todos os jogos).
   */
  const unica = $derived(opcoes.length === 1 && !antesDaEscolha && !depoisDaEscolha);
  /** "Mudar opções" no fim (15/12/2026): volta sempre para a tela inicial do jogo (estatísticas, Como jogar,
   * opções), inclusive nos jogos de um modo só, que fora isso começam direto. */
  let naTelaInicial = $state(false);
  function mudarOpcoes() { naTelaInicial = true; sessao.nova(); }
  $effect(() => {
    if (!unica || naTelaInicial) return;
    const fase = sessao.fase;
    untrack(() => { if (fase === 'escolha' && !sessao.erro) aoEscolher(opcoes[0].id); });
  });
  /** Jogar com partida guardada: ela vira o "jogo anterior" (quando o jogo guarda) e começa outra. */
  function escolherNova(id: string) {
    naTelaInicial = false;
    if (sessao.fase === 'retomar') sessao.nova();
    aoEscolher(id);
  }
  /** Reiniciar no meio da partida perde o que foi feito: pede confirmação (sem jogada ou já no fim, vai direto). */
  let confirmarReinicio = $state(false);
  $effect(() => { sessao.coberta = ajuda || confirmarReinicio; });
  function reiniciar() {
    if (sessao.terminou || !sessao.emAndamento) sessao.nova();
    else confirmarReinicio = true;
  }
  /** "De novo": mesma opção da última partida (guardada pela Escolha), sem passar pela tela de escolha. */
  function aoDeNovo() {
    let v = '';
    try { v = localStorage.getItem(`ja-escolha:${idJogo}`) ?? ''; } catch { /* sem armazenamento */ }
    if (!opcoes.some((o) => o.id === v)) v = opcoes[0]?.id ?? '';
    sessao.nova();
    if (!unica && v) aoEscolher(v);
  }
</script>

<TelaJogo {titulo} {comoJogar} {exemplo} bind:ajudaAberta={ajuda} aoNova={sessao.fase === 'jogo' ? reiniciar : undefined}>
  {#if (sessao.fase === 'retomar' && sessao.pendente) || (sessao.fase === 'escolha' && (!unica || naTelaInicial || sessao.erro))}
    <Escolha titulo={tituloEscolha} {opcoes} {fonte} guardada={sessao.pendente} guardaUltimo={sessao.guardaUltimo} aoEscolher={escolherNova} aoComoJogar={() => (ajuda = true)} noPe={antesDaEscolha} extras={depoisDaEscolha} {tituloExtras} {resumoExtras} {opcaoPadrao} {rotuloExtras}>
      {#snippet antes()}
        {#if sessao.fase === 'retomar' && sessao.pendente}
          <div class="ja-continuar-meio">
            <button class="botao botao-primario ja-continuar-partida" type="button" onclick={() => sessao.continuar()}>
              <Icone nome="player-play" /><span>Continuar partida</span>
            </button>
            <small>{sessao.pendente.nomeVariante}{semRelogio || !sessao.pendente.tempo ? '' : ` · ${formatarTempo(sessao.pendente.tempo)}`}</small>
          </div>
        {:else if sessao.ultimo}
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
    <Carregando texto="Montando a partida…" />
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
    <!-- Fim de jogo: pop-up no centro, com "Ver tabuleiro" para olhar o tabuleiro final. -->
    {#if sessao.terminou}
      <Fim
        tipo={sessao.tipo === 'pontos' || ((fimNeutro || sessao.tipo === 'tempo') && sessao.terminou !== 'vitoria') ? 'info' : sessao.terminou}
        cabecalho={sessao.tipo === 'pontos' && sessao.pontosFinais != null ? fraseDosPontos(sessao.jogo, sessao.pontosFinais)
          : sessao.tipo === 'tempo' && sessao.terminou === 'vitoria' ? 'Concluído' : undefined}
        titulo={tituloFim ?? (sessao.recorde ? 'Novo recorde!' : '')}
        texto={textoFim}
        detalhes={[...(semRelogio ? [] : [['Tempo', formatarTempo(sessao.relogio.ms)] as [string, string]]), ...(errosFim != null ? [['Erros', String(errosFim)] as [string, string]] : []), ...detalhesFim]}
        festa={sessao.recorde}
        aoNova={mudarOpcoes}
        {aoDeNovo}
      />
    {/if}
  {/if}
</TelaJogo>

<Dialogo bind:aberto={confirmarReinicio} titulo="Começar outra partida?">
  <p>{sessao.guardaUltimo ? 'A partida atual fica guardada como "jogo anterior": dá para voltar a ela na tela de escolha.' : 'A partida atual será descartada.'}</p>
  {#snippet acoes()}
    <button class="botao botao-terciario" type="button" onclick={() => (confirmarReinicio = false)}><span>Continuar jogando</span></button>
    <button class="botao botao-primario" type="button" onclick={() => { confirmarReinicio = false; sessao.nova(); }}><Icone nome="refresh" /><span>Outra partida</span></button>
  {/snippet}
</Dialogo>
