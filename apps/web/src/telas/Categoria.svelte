<script lang="ts">
  /** Jogos de uma categoria, em linhas grandes (desenho, nome, descrição e número de jogadores). */
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import { acharGrupo, rotuloJogadores } from '../jogos/registro.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import { lembrarRolagem } from '../lib/rolagem.ts';
  import Miniatura from '../jogos/Miniatura.svelte';
  import NaoEncontrada from './NaoEncontrada.svelte';

  let { id }: { id: string } = $props();
  const grupo = $derived(acharGrupo(id));
</script>

{#if grupo}
  <Tela titulo={grupo.nome} voltarPara="/">
    <div class="ja-categoria-tela" use:lembrarRolagem={`/categoria/${grupo.id}`}>
      <p class="ja-categoria-descricao">{grupo.descricao}</p>
      <ul class="ja-lista-jogos">
        {#each grupo.jogos as jogo (jogo.id)}
          <li>
            <button class="ja-linha-jogo" type="button" disabled={!jogo.carregar} onclick={() => ir(`/jogo/${jogo.id}`)}>
              <span class="ja-linha-mini"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
              <span class="ja-linha-texto">
                <span class="ja-linha-nome">{jogo.nome}</span>
                <span class="ja-linha-descricao">{jogo.carregar ? jogo.descricao : 'Em breve'}</span>
                <span class="ja-linha-jogadores"><Icone nome={jogo.jogadores === '1' ? 'user' : 'users'} pequeno />{rotuloJogadores[jogo.jogadores]}</span>
              </span>
              <Icone nome="chevron-right" classe="ja-linha-seta" />
            </button>
          </li>
        {/each}
      </ul>
    </div>
  </Tela>
{:else}
  <NaoEncontrada />
{/if}
