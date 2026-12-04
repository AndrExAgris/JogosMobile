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
  import { Icone } from '@ja/ui';
  import { alternarFavorito, favorito, pref } from '../lib/preferencias.svelte.ts';
  import type { ItemJogo } from '../jogos/registro.ts';

  const recentes = $derived(inicio.recentes.map(acharJogo).filter((j) => j?.carregar).slice(0, 4));

  // Todos os jogos: busca sem acento, filtro pelo número de jogadores e favoritos no topo.
  const FILTROS = [['todos', 'Todos'], ['1', 'Sozinho'], ['2', 'A dois'], ['3', '3+']] as const;
  let busca = $state('');
  let filtro = $state<(typeof FILTROS)[number][0]>('todos');
  const sem = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const MAXIMO: Record<ItemJogo['jogadores'], [number, number]> = { '1': [1, 1], '2': [2, 2], '1-2': [1, 2], '2-4': [2, 4], '1-4': [1, 4], '2+': [2, 99], '3+': [3, 99] };
  function serve(j: ItemJogo) {
    const [min, max] = MAXIMO[j.jogadores];
    if (filtro === '1') return min === 1;
    if (filtro === '2') return min <= 2 && max >= 2;
    if (filtro === '3') return max >= 3;
    return true;
  }
  const todos = GRUPOS.flatMap((g) => g.jogos).filter((j) => j.carregar);
  const lista = $derived.by(() => {
    const q = sem(busca.trim());
    const achados = todos.filter((j) => serve(j) && (!q || sem(`${j.nome} ${j.descricao}`).includes(q)));
    const fav = new Set(pref.favoritos);
    return [...achados.filter((j) => fav.has(j.id)), ...achados.filter((j) => !fav.has(j.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))];
  });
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
            <span class="ja-categoria-icone"><Miniatura categoria={g.id} icone={g.icone} /></span>
            <span class="ja-categoria-texto">
              <span class="ja-categoria-nome">{g.nome}</span>
              <span class="ja-categoria-conta">{g.jogos.length} {g.jogos.length === 1 ? 'jogo' : 'jogos'}</span>
            </span>
          </button>
        {/each}
      </div>
    </section>
    <section class="ja-secao" aria-labelledby="t-todos">
      <h2 class="ja-secao-titulo" id="t-todos">Todos os jogos</h2>
      <div class="ja-busca">
        <Icone nome="search" />
        <input type="search" placeholder="Buscar jogo" bind:value={busca} aria-label="Buscar jogo" autocomplete="off" />
        {#if busca}<button type="button" class="ja-busca-limpar" aria-label="Limpar busca" onclick={() => (busca = '')}><Icone nome="x" /></button>{/if}
      </div>
      <div class="segmentado ja-filtro-jogadores" role="group" aria-label="Jogadores">
        {#each FILTROS as [id, nome] (id)}
          <button type="button" aria-pressed={filtro === id} onclick={() => (filtro = id)}>{nome}</button>
        {/each}
      </div>
      <ul class="ja-lista-jogos">
        {#each lista as jogo (jogo.id)}
          <li class="ja-linha-jogo">
            <button class="ja-linha-jogo-abrir" type="button" onclick={() => ir(`/jogo/${jogo.id}`)}>
              <span class="ja-linha-jogo-icone"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
              <span class="ja-linha-jogo-texto">
                <span class="ja-linha-jogo-nome">{jogo.nome}</span>
                <span class="ja-linha-jogo-desc">{jogo.descricao}</span>
              </span>
            </button>
            <button class="ja-favorito" type="button" aria-pressed={favorito(jogo.id)} aria-label={favorito(jogo.id) ? `Tirar ${jogo.nome} dos favoritos` : `Favoritar ${jogo.nome}`} onclick={() => alternarFavorito(jogo.id)}>
              <Icone nome="star" preenchido={favorito(jogo.id)} />
            </button>
          </li>
        {:else}
          <li class="ja-lista-vazia">Nenhum jogo encontrado.</li>
        {/each}
      </ul>
    </section>
  </div>
</Tela>
