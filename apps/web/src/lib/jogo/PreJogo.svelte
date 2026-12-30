<script lang="ts">
  /*
   * Esqueleto da tela antes do jogo (pedido do André em 03/12/2026): no alto, ícone, nome,
   * descrição, "Como jogar" e as estatísticas (só para quem já jogou); no meio, uma prévia do
   * tabuleiro no espaço que sobrar (25/12/2026); no pé, sempre à vista, os controles compactos
   * e o botão "Jogar" na cor de destaque. Usado pela Escolha e pelos jogos com tela própria.
   */
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import { rota } from '../rotas.svelte.ts';
  import { acharJogo, rotuloJogadores } from '../../jogos/registro.ts';
  import Miniatura from '../../jogos/Miniatura.svelte';
  import { formatarDuracao, formatarTempo, lerEstatisticas, lerHistorico, resumir, type EstatisticasJogo, type Resumo } from '../estatisticas.ts';
  import { formatarPontos, numerosDoJogo } from '../tipos-jogo.ts';
  import { imagemDoJogo } from './imagens.ts';
  import { ir } from '../rotas.svelte.ts';

  interface Props {
    aoComoJogar?: () => void;
    aoJogar: () => void;
    /** Há partida guardada: botão de continuar, acima do "Jogar". */
    aoContinuar?: () => void;
    /** A partida guardada já tem o seu botão no meio da tela: o do pé começa outra e deixa de ser o principal. */
    haGuardada?: boolean;
    textoJogar?: string;
    desativado?: boolean;
    /** Chave dos dados, quando não é o id do jogo (jogos unidos: o modo escolhido tem os dele). */
    fonte?: string;
    /** Variante cujo recorde aparece (quando bate com a chave das estatísticas). */
    variante?: string;
    /** Conteúdo no meio da tela. */
    children?: Snippet;
    /** Controles compactos, logo acima do "Jogar". */
    pe?: Snippet;
  }
  let { aoComoJogar, aoJogar, aoContinuar, haGuardada = !!aoContinuar, textoJogar = 'Jogar', desativado = false, fonte, variante = '', children, pe }: Props = $props();
  const jogo = acharJogo(rota.caminho.replace(/^\/jogo\//, '').split('?')[0]);

  let estats = $state<EstatisticasJogo>({});
  let hist = $state<Resumo | null>(null);
  if (jogo) {
    // svelte-ignore state_referenced_locally
    const chave = fonte ?? jogo.id;
    Promise.all([lerEstatisticas(chave), lerHistorico(chave)]).then(([e, h]) => { estats = e; hist = resumir(h); }).catch(() => {});
  }
  const previa = jogo ? imagemDoJogo(jogo.id) : undefined;
  // As estatísticas por opção existem desde o começo; o histórico, desde 13/12/2026 (e cobre também os jogos a dois).
  // Cada tipo de jogo mostra só o que faz sentido para ele (22/12/2026): vitórias, pontos ou tempo.
  const num = $derived(jogo && hist ? numerosDoJogo(jogo.id, hist, estats) : null);
  const daOpcao = $derived(estats[variante]);
  /** Caixas da tela antes do jogo: [valor, rótulo]. Nada para quem nunca jogou, e nenhuma caixa sem número. */
  const caixas = $derived.by((): [string, string][] => {
    if (!num?.partidas || !jogo) return [];
    const uma = num.partidas === 1;
    const r: ([string, string] | null)[] = [[String(num.partidas), num.tipo === 'tempo' ? (uma ? 'Concluída' : 'Concluídas') : uma ? 'Partida' : 'Partidas']];
    const pontos = daOpcao?.melhorPontuacao ?? (num.tipo === 'pontos' ? num.melhorPontos : null);
    const tempo = daOpcao?.melhorTempo ?? null;
    if (num.tipo === 'resultado') r.push([String(num.vitorias), num.vitorias === 1 ? 'Vitória' : 'Vitórias']);
    const jogado: [string, string] | null = hist?.tempoTotal ? [formatarDuracao(hist.tempoTotal), 'Tempo jogado'] : null;
    const recorde: [string, string] | null = pontos != null ? [formatarPontos(jogo.id, pontos), num.tipo === 'pontos' ? 'Melhor pontuação' : 'Maior pontuação']
      : tempo != null && num.tipo !== 'pontos' ? [formatarTempo(tempo), 'Melhor tempo'] : null;
    r.push(recorde, jogado);
    return r.filter((x) => x !== null).slice(0, 3);
  });
</script>

<div class="ja-escolha">
  <div class="ja-escolha-corpo">
    {#if jogo}
      <header class="ja-escolha-cabeca">
        <span class="ja-escolha-mini"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
        <span class="ja-escolha-texto">
          <span class="ja-escolha-nome">{jogo.nome}</span>
          <span class="ja-escolha-descricao">{jogo.descricao}</span>
          {#if rotuloJogadores[jogo.jogadores]}<span class="ja-selo-jogadores"><Icone nome="users" pequeno />{rotuloJogadores[jogo.jogadores]}</span>{/if}
        </span>
      </header>
      {#if aoComoJogar}
        <div class="ja-escolha-info">
          <button class="botao" type="button" onclick={aoComoJogar}><Icone nome="help" /><span>Como jogar</span></button>
        </div>
      {/if}
      <!-- Números rápidos (13/12/2026): caixa na largura da tela; tocar abre as estatísticas do jogo. -->
      {#if caixas.length}
      <button data-od-navega class="ja-numeros-rapidos" type="button" onclick={() => ir(`/estatisticas/${jogo.id}`)} aria-label="Ver as estatísticas de {jogo.nome}">
        {#each caixas as [valor, rotulo] (rotulo)}
          <span><strong>{valor}</strong><small>{rotulo}</small></span>
        {/each}
      </button>
      {/if}
    {/if}
    {@render children?.()}
    {#if jogo && previa}
      <div class="ja-previa"><img src={previa} alt="Exemplo de partida de {jogo.nome}" width="360" height="454" decoding="async" /></div>
    {/if}
  </div>

  <div class="ja-escolha-pe">
    {@render pe?.()}
    {#if aoContinuar}
      <button data-od-navega class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={aoContinuar}><Icone nome="player-play" /><span>Continuar a partida</span></button>
    {/if}
    <button data-od-navega class={['botao ja-botao-jogar', !haGuardada && 'botao-primario']} type="button" disabled={desativado} onclick={aoJogar}>
      <Icone nome={haGuardada ? 'refresh' : 'player-play'} /><span>{haGuardada ? 'Nova partida' : textoJogar}</span>
    </button>
  </div>
</div>
