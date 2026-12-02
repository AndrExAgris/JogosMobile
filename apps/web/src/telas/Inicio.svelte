<script lang="ts">
  /*
   * Tela inicial: jogos jogados por último (atalho) e as categorias num grid de 2 colunas.
   * Tocar numa categoria abre a tela dela, com a lista de jogos.
   */
  import Tela from '../lib/Tela.svelte';
  import { GRUPOS, acharJogo } from '../jogos/registro.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import { inicio } from '../lib/inicio.svelte.ts';
  import { lembrarRolagem } from '../lib/rolagem.ts';
  import Miniatura from '../jogos/Miniatura.svelte';

  const recentes = $derived(inicio.recentes.map(acharJogo).filter((j) => j?.carregar).slice(0, 4));
</script>

<Tela titulo="Jogos">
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
          <button class="ja-categoria" type="button" onclick={() => ir(`/categoria/${g.id}`)}>
            <span class="ja-categoria-pasta" aria-hidden="true">
              {#each g.jogos.slice(0, 4) as j (j.id)}<span class="ja-categoria-mini"><Miniatura id={j.id} icone={j.icone} /></span>{/each}
            </span>
            <span class="ja-categoria-texto">
              <span class="ja-categoria-nome">{g.nome}</span>
              <span class="ja-categoria-conta">{g.jogos.length} {g.jogos.length === 1 ? 'jogo' : 'jogos'}</span>
            </span>
          </button>
        {/each}
      </div>
    </section>
  </div>
</Tela>
