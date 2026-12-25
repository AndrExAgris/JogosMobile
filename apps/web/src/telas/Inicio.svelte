<script lang="ts">
  import { segurarLongo } from '../lib/jogo/segurar.ts';
  /*
   * Tela inicial: jogos jogados por último (atalho) e as categorias em 3 colunas, cada cartão com a cor
   * da categoria (pedido de 08/12/2026). A lupa no topo abre a busca de "Todos os jogos".
   * Tocar numa categoria abre a tela dela, com a lista de jogos. A lista completa (com busca,
   * filtro e favoritos) fica numa tela própria, atrás do botão "Todos os jogos" (pedido de 05/12/2026).
   */
  import { onMount } from 'svelte';
  import Tela from '../lib/Tela.svelte';
  import { GRUPOS, acharJogo, type ItemJogo } from '../jogos/registro.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import { inicio } from '../lib/inicio.svelte.ts';
  import { chaves } from '../lib/armazenamento.ts';
  import { idAtual } from '../lib/jogos-unidos.ts';
  import { pref } from '../lib/preferencias.svelte.ts';
  import { lembrarRolagem } from '../lib/rolagem.ts';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { COR_CATEGORIA, ICONE_CATEGORIA, svgIcone } from '../jogos/icones.ts';
  import { Icone } from '@ja/ui';

  const recentes = $derived(inicio.recentes.map(acharJogo).filter((j) => j?.carregar).slice(0, 4));
  /** Favoritos também no início (24/12/2026): todos, numa fila que rola de lado. */
  const favoritos = $derived(pref.favoritos.map(acharJogo).filter((j) => j?.carregar));
  /** Jogos com partida guardada: ganham a marca de continuar. */
  let guardadas = $state(new Set<string>());
  onMount(() => { chaves('partidas').then((c) => (guardadas = new Set(c.map(idAtual)))).catch(() => {}); });

</script>

{#snippet atalho(jogo: ItemJogo)}
  <button data-od-navega class="atalho" type="button" aria-label="{jogo.nome}{guardadas.has(jogo.id) ? ', partida guardada' : ''}" onclick={() => ir(`/jogo/${jogo.id}`)} {@attach segurarLongo(() => ir(`/estatisticas/${jogo.id}`))}>
    <span class="ja-recente-mini"><Miniatura id={jogo.id} icone={jogo.icone} />{#if guardadas.has(jogo.id)}<i class="ja-recente-guardada" aria-hidden="true"><Icone nome="player-play" preenchido /></i>{/if}</span>
    <span class="atalho-nome">{jogo.nome}</span>
  </button>
{/snippet}

<Tela titulo="Jogos">
  {#snippet acoes()}
    <button data-od-navega class="botao botao-terciario botao-icone" type="button" aria-label="Buscar jogo" title="Buscar jogo" onclick={() => ir('/todos?busca=1')}>
      <Icone nome="search" />
    </button>
  {/snippet}
  <div class="ja-inicio" {@attach lembrarRolagem('/')}>
    {#if recentes.length}
      <section class="ja-secao" aria-labelledby="t-recentes">
        <h2 class="ja-secao-titulo" id="t-recentes">Jogados por último</h2>
        <div class="atalhos-recentes">{#each recentes as jogo (jogo!.id)}{@render atalho(jogo!)}{/each}</div>
      </section>
    {/if}
    {#if favoritos.length}
      <section class="ja-secao" aria-labelledby="t-favoritos">
        <h2 class="ja-secao-titulo" id="t-favoritos">Favoritos</h2>
        <div class="atalhos-recentes ja-favoritos-fila">{#each favoritos as jogo (jogo!.id)}{@render atalho(jogo!)}{/each}</div>
      </section>
    {/if}
    <section class="ja-secao" aria-labelledby="t-categorias">
      <h2 class="ja-secao-titulo" id="t-categorias">Categorias</h2>
      <div class="grade-atalhos ja-categorias">
        {#each GRUPOS as g (g.id)}
          <button data-od-navega class="cartao-atalho" type="button" data-categoria={COR_CATEGORIA[g.id] ?? 'orange'} style="--cor-categoria: var(--primitive-color-{COR_CATEGORIA[g.id] ?? 'orange'}-action)" onclick={() => ir(`/categoria/${g.id}`)}>
            <span class="cartao-atalho-icone" aria-hidden="true">{#if svgIcone(ICONE_CATEGORIA[g.id])}{@html svgIcone(ICONE_CATEGORIA[g.id])}{:else}<Icone nome={g.icone} />{/if}</span>
            <span class="cartao-atalho-nome">{g.nome}</span>
          </button>
        {/each}
        <!-- Fecha a última linha da grade: antes era um botão abaixo dela, fora da primeira tela. -->
        <button data-od-navega class="cartao-atalho ja-cartao-todos" type="button" onclick={() => ir('/todos')}>
          <span class="cartao-atalho-icone" aria-hidden="true"><Icone nome="list" /></span>
          <span class="cartao-atalho-nome">Todos os jogos</span>
        </button>
      </div>
    </section>
  </div>
</Tela>
