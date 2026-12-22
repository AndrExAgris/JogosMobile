<script lang="ts">
  import { segurarLongo } from '../lib/jogo/segurar.ts';
  /**
   * Todos os jogos: busca sem acento (nome, categoria, descrição e regras do "Como jogar"), filtro pelo
   * número de jogadores e favoritos no topo. A lupa da tela inicial abre aqui com o campo já focado.
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import { GRUPOS, type ItemJogo } from '../jogos/registro.ts';
  import { ir, rota } from '../lib/rotas.svelte.ts';
  import { lembrarRolagem } from '../lib/rolagem.ts';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { alternarFavorito, favorito, pref } from '../lib/preferencias.svelte.ts';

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
  const todos = GRUPOS.flatMap((g) => g.jogos.map((j) => ({ ...j, texto: sem(`${j.nome} ${j.descricao} ${g.nome}`) }))).filter((j) => j.carregar);
  /** Regras de cada jogo: só carregadas quando a pessoa começa a buscar. */
  let regras = $state<Record<string, string>>({});
  let pedidas = false;
  $effect(() => {
    if (!busca || pedidas) return;
    pedidas = true;
    void import('virtual:regras').then((m) => { regras = Object.fromEntries(Object.entries(m.default).map(([k, v]) => [k, sem(v)])); }).catch(() => {});
  });
  let campo: HTMLInputElement;
  onMount(() => { if (rota.caminho.includes('busca=1')) campo.focus(); });
  /** Cada palavra da busca tem que aparecer no nome, na categoria, na descrição ou nas regras. */
  const lista = $derived.by(() => {
    const palavras = sem(busca.trim()).split(/\s+/).filter(Boolean);
    const acha = (j: (typeof todos)[number]) => palavras.every((p) => j.texto.includes(p) || (regras[j.id] ?? '').includes(p));
    const achados = todos.filter((j) => serve(j) && (!palavras.length || acha(j)));
    const fav = new Set(pref.favoritos);
    return [...achados.filter((j) => fav.has(j.id)), ...achados.filter((j) => !fav.has(j.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))];
  });
</script>

<Tela titulo="Todos os jogos" voltarPara="/">
  <div class="ja-inicio" {@attach lembrarRolagem('/todos')}>
    <section class="ja-secao" aria-label="Todos os jogos">
      <div class="ja-busca">
        <Icone nome="search" />
        <input bind:this={campo} type="search" placeholder="Nome, categoria ou regra" bind:value={busca} aria-label="Buscar jogo" autocomplete="off" />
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
            <button data-od-navega class="ja-linha-jogo-abrir" type="button" onclick={() => ir(`/jogo/${jogo.id}`)} {@attach segurarLongo(() => ir(`/estatisticas/${jogo.id}`))}>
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
          <li class="ja-vazio">
            <Icone nome="search" />
            <strong>Nenhum jogo encontrado</strong>
            <span>{busca ? `Nada com "${busca.trim()}"${filtro !== 'todos' ? ' nesse filtro' : ''}. Tente outra palavra.` : 'Nenhum jogo nesse filtro.'}</span>
            {#if busca || filtro !== 'todos'}<button class="botao" type="button" onclick={() => { busca = ''; filtro = 'todos'; }}><span>Limpar busca</span></button>{/if}
          </li>
        {/each}
      </ul>
    </section>
  </div>
</Tela>
