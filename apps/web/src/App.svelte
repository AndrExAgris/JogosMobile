<script lang="ts">
  import type { Component } from 'svelte';
  import { Icone } from '@ja/ui';
  import { rota, ir } from './lib/rotas.svelte.ts';
  import { layout } from './lib/layout.svelte.ts';
  import Inicio from './telas/Inicio.svelte';
  import Mais from './telas/Mais.svelte';
  import NaoEncontrada from './telas/NaoEncontrada.svelte';
  import Carregar from './jogos/Carregar.svelte';
  import Categoria from './telas/Categoria.svelte';
  import TodosJogos from './telas/TodosJogos.svelte';
  import Avisos from './lib/Avisos.svelte';

  type Area = 'multi' | 'jogos' | 'mais';

  // Barra inferior: Multiplayer, Jogos e Mais (os recordes ficam dentro de Mais).
  const areas: { id: Area; nome: string; caminho: string; icone: string }[] = [
    { id: 'multi', nome: 'Multiplayer', caminho: '/multi', icone: 'users' },
    { id: 'jogos', nome: 'Jogos', caminho: '/', icone: 'device-gamepad-2' },
  ];

  /*
   * O multiplayer (sala, host, cliente, leitor e gerador de QR, regras de rede de todos os jogos) só é
   * carregado quando uma tela dele abre: fica fora do pacote inicial, e o app abre mais rápido.
   */
  type Carga = () => Promise<{ default: Component }>;
  const telas: Record<string, { componente?: Component; carregar?: Carga; area: Area; subtela?: boolean }> = {
    '/': { componente: Inicio, area: 'jogos' },
    '/todos': { componente: TodosJogos, area: 'jogos' },
    '/multi': { carregar: () => import('./telas/multi/Multi.svelte'), area: 'multi' },
    '/multi/perfil': { carregar: () => import('./telas/multi/Perfil.svelte'), area: 'multi', subtela: true },
    '/multi/criar': { carregar: () => import('./telas/multi/Criar.svelte'), area: 'multi', subtela: true },
    '/multi/entrar': { carregar: () => import('./telas/multi/Entrar.svelte'), area: 'multi', subtela: true },
    '/multi/sala': { carregar: () => import('./telas/multi/Sala.svelte'), area: 'multi', subtela: true },
    '/multi/placar': { carregar: () => import('./telas/multi/Placar.svelte'), area: 'multi', subtela: true },
    '/recordes': { carregar: () => import('./telas/Estatisticas.svelte'), area: 'mais', subtela: true },
    '/mais': { componente: Mais, area: 'mais' },
    '/mais/aparencia': { carregar: () => import('./telas/Aparencia.svelte'), area: 'mais', subtela: true },
    '/mais/sobre': { carregar: () => import('./telas/Sobre.svelte'), area: 'mais', subtela: true },
    '/mais/estatisticas': { carregar: () => import('./telas/Estatisticas.svelte'), area: 'mais', subtela: true },
  };

  // Parâmetros depois de "?" (ex.: /multi/perfil?depois=/multi/criar) não mudam a tela.
  const caminho = $derived(rota.caminho.split('?')[0]);
  const idJogo = $derived(caminho.startsWith('/jogo/') ? caminho.slice(6) : null);
  const idCategoria = $derived(caminho.startsWith('/categoria/') ? caminho.slice(11) : null);
  const idEstat = $derived(caminho.startsWith('/estatisticas/') ? caminho.slice(14) : null);
  const atual = $derived(
    idJogo || idEstat ? { componente: NaoEncontrada as Component, area: 'jogos' as Area, subtela: true }
    : idCategoria ? { componente: NaoEncontrada as Component, area: 'jogos' as Area, subtela: false }
    : telas[caminho] ?? { componente: NaoEncontrada as Component, area: 'jogos' as Area, subtela: true },
  );
  const carga = $derived(atual.carregar?.() ?? null);
  const Componente = $derived(atual.componente ?? NaoEncontrada);

  function navegar(e: MouseEvent, caminho: string) {
    e.preventDefault();
    ir(caminho);
  }
</script>

{#if layout.largo}
  <div class="app">
    <nav class="nav-lateral" aria-label="Principal">
      <div class="nav-lista">
        {#each areas as a (a.id)}
          <a data-od-navega class="nav-item" href="#{a.caminho}" data-dica={a.nome} aria-current={atual.area === a.id ? 'page' : undefined} onclick={(e) => navegar(e, a.caminho)}>
            <Icone nome={a.icone} /><span class="nav-rotulo">{a.nome}</span>
          </a>
        {/each}
      </div>
      <div class="nav-rodape">
        <a data-od-navega class="nav-item" href="#/mais" data-dica="Configurações" aria-current={atual.area === 'mais' ? 'page' : undefined} onclick={(e) => navegar(e, '/mais')}>
          <Icone nome="settings" /><span class="nav-rotulo">Configurações</span>
        </a>
      </div>
    </nav>
    <div class="principal ja-principal">
      {#key rota.caminho}{#if idJogo}<Carregar id={idJogo} />{:else if idEstat}{#await import('./telas/EstatisticasJogo.svelte') then m}<m.default id={idEstat} />{/await}{:else if idCategoria}<Categoria id={idCategoria} />{:else if carga}{#await carga then m}<m.default />{/await}{:else}<Componente />{/if}{/key}
    </div>
  </div>
{:else}
  <div class="tela-app">
    {#key rota.caminho}{#if idJogo}<Carregar id={idJogo} />{:else if idEstat}{#await import('./telas/EstatisticasJogo.svelte') then m}<m.default id={idEstat} />{/await}{:else if idCategoria}<Categoria id={idCategoria} />{:else if carga}{#await carga then m}<m.default />{/await}{:else}<Componente />{/if}{/key}
    {#if !atual.subtela}
      <nav class="nav-inferior" aria-label="Principal">
        {#each [...areas, { id: 'mais' as Area, nome: 'Mais', caminho: '/mais', icone: 'dots' }] as a (a.id)}
          <a data-od-navega href="#{a.caminho}" aria-current={atual.area === a.id ? 'page' : undefined} onclick={(e) => navegar(e, a.caminho)}>
            <span class="marca-icone"><Icone nome={a.icone} classe="icone-repouso" /><Icone nome={a.icone} preenchido classe="icone-ativo" /></span>{a.nome}
          </a>
        {/each}
      </nav>
    {/if}
  </div>
{/if}

<Avisos />
