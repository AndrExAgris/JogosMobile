<script lang="ts">
  /*
   * Tela inicial: jogos jogados por último (atalho) e as categorias em 3 colunas, cada cartão com a cor
   * da categoria (pedido de 08/12/2026). A lupa no topo abre a busca de "Todos os jogos".
   * Tocar numa categoria abre a tela dela, com a lista de jogos. A lista completa (com busca,
   * filtro e favoritos) fica numa tela própria, atrás do botão "Todos os jogos" (pedido de 05/12/2026).
   */
  import Tela from '../lib/Tela.svelte';
  import { GRUPOS, acharJogo } from '../jogos/registro.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import { inicio } from '../lib/inicio.svelte.ts';
  import { lembrarRolagem } from '../lib/rolagem.ts';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { COR_CATEGORIA, ICONE_CATEGORIA, svgIcone } from '../jogos/icones.ts';
  import { Icone } from '@ja/ui';

  const recentes = $derived(inicio.recentes.map(acharJogo).filter((j) => j?.carregar).slice(0, 4));

</script>

<Tela titulo="Jogos">
  {#snippet acoes()}
    <button class="botao botao-terciario botao-icone" type="button" aria-label="Buscar jogo" title="Buscar jogo" onclick={() => ir('/todos?busca=1')}>
      <Icone nome="search" />
    </button>
  {/snippet}
  <div class="ja-inicio" use:lembrarRolagem={'/'}>
    {#if recentes.length}
      <section class="ja-secao" aria-labelledby="t-recentes">
        <h2 class="ja-secao-titulo" id="t-recentes">Jogados por último</h2>
        <div class="ja-recentes">
          {#each recentes as jogo (jogo!.id)}
            <button class="ja-recente" type="button" onclick={() => ir(`/jogo/${jogo!.id}`)}>
              <span class="ja-recente-mini"><Miniatura id={jogo!.id} icone={jogo!.icone} /></span>
              <span class="ja-recente-nome">{jogo!.nome}</span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    <section class="ja-secao" aria-labelledby="t-categorias">
      <h2 class="ja-secao-titulo" id="t-categorias">Categorias</h2>
      <div class="ja-categorias">
        {#each GRUPOS as g (g.id)}
          <button class="ja-categoria ja-cartao-cor" type="button" style="--cor-categoria: var(--{COR_CATEGORIA[g.id] ?? 'laranja'})" onclick={() => ir(`/categoria/${g.id}`)}>
            <span class="ja-categoria-icone" aria-hidden="true">{#if svgIcone(ICONE_CATEGORIA[g.id])}{@html svgIcone(ICONE_CATEGORIA[g.id])}{:else}<Icone nome={g.icone} />{/if}</span>
            <span class="ja-categoria-nome">{g.nome}</span>
          </button>
        {/each}
      </div>
    </section>
    <button class="botao botao-primario ja-todos-jogos" type="button" onclick={() => ir('/todos')}>
      <Icone nome="list" /><span>Todos os jogos</span>
    </button>
  </div>
</Tela>
