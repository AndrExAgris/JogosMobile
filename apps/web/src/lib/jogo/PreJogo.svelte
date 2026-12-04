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
  import { formatarTempo, lerEstatisticas, type EstatisticasJogo } from '../estatisticas.ts';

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
  if (jogo) lerEstatisticas(jogo.id).then((e) => (estats = e)).catch(() => {});
  const jogadas = $derived(Object.values(estats).reduce((t, e) => t + e.jogadas, 0));
  const vitorias = $derived(Object.values(estats).reduce((t, e) => t + e.vitorias, 0));
  const daOpcao = $derived(estats[variante]);
  const recorde = $derived(daOpcao?.melhorPontuacao != null ? `${daOpcao.melhorPontuacao} pontos` : daOpcao?.melhorTempo != null ? formatarTempo(daOpcao.melhorTempo) : '');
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
      <div class="ja-escolha-info">
        {#if aoComoJogar}
          <button class="botao" type="button" onclick={aoComoJogar}><Icone nome="help" /><span>Como jogar</span></button>
        {/if}
        <span class="ja-escolha-estats">
          {#if jogadas}
            <span>{jogadas} {jogadas === 1 ? 'partida' : 'partidas'}{vitorias ? ` · ${vitorias} ${vitorias === 1 ? 'vitória' : 'vitórias'}` : ''}</span>
            {#if recorde}<span>Recorde nesta opção: <strong>{recorde}</strong></span>{/if}
          {:else}
            <span>Ainda não jogado</span>
          {/if}
        </span>
      </div>
    {/if}
    {@render children?.()}
  </div>

  <div class="ja-escolha-pe">
    {@render pe?.()}
    <button class="botao botao-primario ja-botao-jogar" type="button" disabled={desativado} onclick={aoJogar}>
      <Icone nome="player-play" /><span>{textoJogar}</span>
    </button>
  </div>
</div>
