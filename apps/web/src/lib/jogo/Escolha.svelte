<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import type { Opcao } from './tipos.ts';
  import { rota } from '../rotas.svelte.ts';
  import { acharJogo, rotuloJogadores } from '../../jogos/registro.ts';
  import Miniatura from '../../jogos/Miniatura.svelte';
  interface Props {
    titulo?: string;
    opcoes: Opcao[];
    aoEscolher: (id: string) => void;
    /** Conteúdo acima das opções (ex.: número de jogadores). */
    antes?: Snippet;
    /** Conteúdo abaixo das opções. */
    depois?: Snippet;
  }
  let { titulo = 'Escolha a partida', opcoes, aoEscolher, antes, depois }: Props = $props();
  const jogo = acharJogo(rota.caminho.replace(/^\/jogo\//, ''));
</script>

<div class="ja-escolha">
  {#if jogo}
    <div class="ja-escolha-cabeca">
      <span class="ja-escolha-mini"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
      <span class="ja-escolha-texto">
        <span class="ja-escolha-descricao">{jogo.descricao}</span>
        {#if rotuloJogadores[jogo.jogadores]}<span class="ja-selo-jogadores"><Icone nome="users" pequeno />{rotuloJogadores[jogo.jogadores]}</span>{/if}
      </span>
    </div>
  {/if}
  <h2 class="ui-subtitulo ja-sem-margem">{titulo}</h2>
  {@render antes?.()}
  {#if opcoes.length}
  <div class="lista-config">
    {#each opcoes as o (o.id)}
      <button class="linha-config" type="button" onclick={() => aoEscolher(o.id)}>
        <span class="linha-texto">
          <span class="linha-titulo">{o.titulo}</span>
          {#if o.descricao}<span class="linha-descricao">{o.descricao}</span>{/if}
        </span>
        <Icone nome="chevron-right" classe="linha-seta" />
      </button>
    {/each}
  </div>
  {/if}
  {@render depois?.()}
</div>
