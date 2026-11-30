<script lang="ts">
  /** Jogos de uma categoria em grid de 2 colunas (desenho, nome, descrição; indicação só nos jogos para mais de um). */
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
      <ul class="ja-grade-jogos-cat">
        {#each grupo.jogos as jogo (jogo.id)}
          <li>
            <button class="ja-cartao-jogo" type="button" disabled={!jogo.carregar} onclick={() => ir(`/jogo/${jogo.id}`)}>
              <span class="ja-icone-jogo"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
              <span class="ja-cartao-nome">{jogo.nome}</span>
              <span class="ja-cartao-descricao">{jogo.carregar ? jogo.descricao : 'Em breve'}</span>
              {#if rotuloJogadores[jogo.jogadores]}
                <span class="ja-selo-jogadores"><Icone nome="users" pequeno />{rotuloJogadores[jogo.jogadores]}</span>
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    </div>
  </Tela>
{:else}
  <NaoEncontrada />
{/if}
