<script lang="ts">
  /*
   * Esqueleto da tela antes do jogo (pedido do André em 03/12/2026): no alto, ícone, nome,
   * descrição, "Como jogar" e as estatísticas; no pé, sempre à vista, os controles compactos
   * e o botão "Jogar" na cor de destaque. Usado pela Escolha e pelos jogos com tela própria.
   */
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import { rota } from '../rotas.svelte.ts';
  import { acharJogo, rotuloJogadores } from '../../jogos/registro.ts';
  import Miniatura from '../../jogos/Miniatura.svelte';
  import { formatarDuracao, formatarTempo, lerEstatisticas, lerHistorico, resumir, type EstatisticasJogo, type Resumo } from '../estatisticas.ts';
  import { formatarPontos, numerosDoJogo } from '../tipos-jogo.ts';
  import { ir } from '../rotas.svelte.ts';

  interface Props {
    aoComoJogar?: () => void;
    aoJogar: () => void;
    /** Há partida guardada: botão de continuar, acima do "Jogar". */
    aoContinuar?: () => void;
    textoJogar?: string;
    desativado?: boolean;
    /** Variante cujo recorde aparece (quando bate com a chave das estatísticas). */
    variante?: string;
    /** Conteúdo no meio da tela. */
    children?: Snippet;
    /** Controles compactos, logo acima do "Jogar". */
    pe?: Snippet;
  }
  let { aoComoJogar, aoJogar, aoContinuar, textoJogar = 'Jogar', desativado = false, variante = '', children, pe }: Props = $props();
  const jogo = acharJogo(rota.caminho.replace(/^\/jogo\//, '').split('?')[0]);

  let estats = $state<EstatisticasJogo>({});
  let hist = $state<Resumo | null>(null);
  if (jogo) {
    lerEstatisticas(jogo.id).then((e) => (estats = e)).catch(() => {});
    lerHistorico(jogo.id).then((h) => (hist = resumir(h))).catch(() => {});
  }
  // As estatísticas por opção existem desde o começo; o histórico, desde 13/12/2026 (e cobre também os jogos a dois).
  // Cada tipo de jogo mostra só o que faz sentido para ele (22/12/2026): vitórias, pontos ou tempo.
  const num = $derived(jogo ? numerosDoJogo(jogo.id, hist ?? resumir([]), estats) : null);
  const daOpcao = $derived(estats[variante]);
  /** Caixas da tela antes do jogo: [valor, rótulo]. */
  const caixas = $derived.by((): [string, string][] => {
    if (!num || !jogo) return [];
    const tempoJogado: [string, string] = [formatarDuracao(hist?.tempoTotal ?? 0), 'Tempo jogado'];
    if (num.tipo === 'pontos') {
      const melhor = daOpcao?.melhorPontuacao ?? num.melhorPontos;
      return [[String(num.partidas), num.partidas === 1 ? 'Partida' : 'Partidas'], [melhor != null ? formatarPontos(jogo.id, melhor) : '—', 'Melhor pontuação'], tempoJogado];
    }
    if (num.tipo === 'tempo') {
      const melhor = daOpcao?.melhorTempo ?? null;
      return [[String(num.partidas), num.partidas === 1 ? 'Concluída' : 'Concluídas'], [melhor != null ? formatarTempo(melhor) : '—', 'Melhor tempo'], tempoJogado];
    }
    const recorde = daOpcao?.melhorPontuacao != null ? formatarPontos(jogo.id, daOpcao.melhorPontuacao) : daOpcao?.melhorTempo != null ? formatarTempo(daOpcao.melhorTempo) : '';
    return [
      [String(num.partidas), num.partidas === 1 ? 'Partida' : 'Partidas'],
      [String(num.vitorias), num.vitorias === 1 ? 'Vitória' : 'Vitórias'],
      // Jogos sem recorde (a dois, contra o computador): o tempo jogado no lugar.
      Object.keys(estats).length ? [recorde || '—', daOpcao?.melhorPontuacao != null ? 'Maior pontuação' : 'Melhor tempo'] : tempoJogado,
    ];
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
      <button data-od-navega class="ja-numeros-rapidos" type="button" onclick={() => ir(`/estatisticas/${jogo.id}`)} aria-label="Ver as estatísticas de {jogo.nome}">
        {#each caixas as [valor, rotulo] (rotulo)}
          <span><strong>{valor}</strong><small>{rotulo}</small></span>
        {/each}
      </button>
    {/if}
    {@render children?.()}
  </div>

  <div class="ja-escolha-pe">
    {@render pe?.()}
    {#if aoContinuar}
      <button data-od-navega class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={aoContinuar}><Icone nome="player-play" /><span>Continuar a partida</span></button>
    {/if}
    <button data-od-navega class={['botao ja-botao-jogar', !aoContinuar && 'botao-primario']} type="button" disabled={desativado} onclick={aoJogar}>
      <Icone nome={aoContinuar ? 'refresh' : 'player-play'} /><span>{aoContinuar ? 'Nova partida' : textoJogar}</span>
    </button>
  </div>
</div>
