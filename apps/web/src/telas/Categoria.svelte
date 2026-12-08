<script lang="ts">
  /**
   * Jogos de uma categoria. Cartões quadrados, 3 por linha, no estilo da tela inicial (08/12/2026): só ícone e nome; o ícone de
   * pessoas no canto marca os jogos para mais de um.
   */
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import { acharGrupo, rotuloJogadores } from '../jogos/registro.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import { lembrarRolagem } from '../lib/rolagem.ts';
  import { COR_CATEGORIA, ICONE_JOGO, svgIcone } from '../jogos/icones.ts';
  import NaoEncontrada from './NaoEncontrada.svelte';

  let { id }: { id: string } = $props();
  const grupo = $derived(acharGrupo(id));
</script>

{#if grupo}
  <Tela titulo={grupo.nome} voltarPara="/">
    <div class="ja-categoria-tela" use:lembrarRolagem={`/categoria/${grupo.id}`}>
      <p class="ja-categoria-descricao">{grupo.descricao}</p>
      <ul class="ja-grade-jogos-cat" style="--cor-categoria: var(--{COR_CATEGORIA[grupo.id] ?? 'laranja'})">
        {#each grupo.jogos as jogo (jogo.id)}
          <li>
            <button class="ja-cartao-jogo ja-cartao-cor" type="button" disabled={!jogo.carregar} onclick={() => ir(`/jogo/${jogo.id}`)}
              aria-label="{jogo.nome}: {jogo.carregar ? jogo.descricao : 'em breve'}{rotuloJogadores[jogo.jogadores] ? `, ${rotuloJogadores[jogo.jogadores]}` : ''}">
              <span class="ja-icone-jogo" aria-hidden="true">{#if svgIcone(ICONE_JOGO[jogo.id])}{@html svgIcone(ICONE_JOGO[jogo.id])}{:else}<Icone nome={jogo.icone} />{/if}</span>
              <span class="ja-cartao-nome">{jogo.nome}</span>
              {#if rotuloJogadores[jogo.jogadores]}
                <span class="ja-cartao-multi" title={rotuloJogadores[jogo.jogadores]}><Icone nome="users" pequeno /></span>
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
