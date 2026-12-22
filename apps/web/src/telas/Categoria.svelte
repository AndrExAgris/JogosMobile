<script lang="ts">
  import { segurarLongo } from '../lib/jogo/segurar.ts';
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
    <div class="ja-categoria-tela" {@attach lembrarRolagem(`/categoria/${grupo.id}`)}>
      <p class="ja-categoria-descricao">{grupo.descricao}</p>
      <ul class="grade-atalhos" data-categoria={COR_CATEGORIA[grupo.id] ?? 'orange'} style="--cor-categoria: var(--primitive-color-{COR_CATEGORIA[grupo.id] ?? 'orange'}-action)">
        {#each grupo.jogos as jogo (jogo.id)}
          <li>
            <button data-od-navega class="cartao-atalho" type="button" disabled={!jogo.carregar} onclick={() => ir(`/jogo/${jogo.id}`)} {@attach segurarLongo(() => ir(`/estatisticas/${jogo.id}`))}
              aria-label="{jogo.nome}: {jogo.carregar ? jogo.descricao : 'em breve'}{rotuloJogadores[jogo.jogadores] ? `, ${rotuloJogadores[jogo.jogadores]}` : ''}">
              <span class="cartao-atalho-icone" aria-hidden="true">{#if svgIcone(ICONE_JOGO[jogo.id])}{@html svgIcone(ICONE_JOGO[jogo.id])}{:else}<Icone nome={jogo.icone} />{/if}</span>
              <span class="cartao-atalho-nome">{jogo.nome}</span>
              {#if rotuloJogadores[jogo.jogadores]}
                <span class="cartao-atalho-canto" title={rotuloJogadores[jogo.jogadores]}><Icone nome="users" pequeno /></span>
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
