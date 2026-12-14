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
  import { ir } from '../rotas.svelte.ts';

  interface Props {
    aoComoJogar?: () => void;
    aoJogar: () => void;
    textoJogar?: string;
    desativado?: boolean;
    /** Variante cujo recorde aparece (quando bate com a chave das estatísticas). */
    variante?: string;
    /** Conteúdo no meio da tela. */
    children?: Snippet;
    /** Controles compactos, logo acima do "Jogar". */
    pe?: Snippet;
  }
  let { aoComoJogar, aoJogar, textoJogar = 'Jogar', desativado = false, variante = '', children, pe }: Props = $props();
  const jogo = acharJogo(rota.caminho.replace(/^\/jogo\//, '').split('?')[0]);

  let estats = $state<EstatisticasJogo>({});
  let hist = $state<Resumo | null>(null);
  if (jogo) {
    lerEstatisticas(jogo.id).then((e) => (estats = e)).catch(() => {});
    lerHistorico(jogo.id).then((h) => (hist = resumir(h))).catch(() => {});
  }
  // As estatísticas por opção existem desde o começo; o histórico, desde 13/12/2026 (e cobre também os jogos a dois).
  const jogadas = $derived(Math.max(Object.values(estats).reduce((t, e) => t + e.jogadas, 0), hist?.partidas ?? 0));
  const vitorias = $derived(Math.max(Object.values(estats).reduce((t, e) => t + e.vitorias, 0), hist?.vitorias ?? 0));
  const daOpcao = $derived(estats[variante]);
  const recorde = $derived(daOpcao?.melhorPontuacao != null ? `${daOpcao.melhorPontuacao} pts` : daOpcao?.melhorTempo != null ? formatarTempo(daOpcao.melhorTempo) : '');
  const rotuloRecorde = $derived(daOpcao?.melhorPontuacao != null ? 'Maior pontuação' : 'Melhor tempo');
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
        <span><strong>{jogadas}</strong><small>{jogadas === 1 ? 'Partida' : 'Partidas'}</small></span>
        <span><strong>{vitorias}</strong><small>{vitorias === 1 ? 'Vitória' : 'Vitórias'}</small></span>
        {#if Object.keys(estats).length}
          <span><strong>{recorde || '—'}</strong><small>{rotuloRecorde}</small></span>
        {:else}
          <!-- Jogos sem recorde (a dois, contra o computador): o tempo jogado no lugar. -->
          <span><strong>{formatarDuracao(hist?.tempoTotal ?? 0)}</strong><small>Tempo jogado</small></span>
        {/if}
      </button>
    {/if}
    {@render children?.()}
  </div>

  <div class="ja-escolha-pe">
    {@render pe?.()}
    <button data-od-navega class="botao botao-primario ja-botao-jogar" type="button" disabled={desativado} onclick={aoJogar}>
      <Icone nome="player-play" /><span>{textoJogar}</span>
    </button>
  </div>
</div>
