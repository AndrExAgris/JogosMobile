<script lang="ts">
  /** Mais → Estatísticas: todos os jogos, com as partidas terminadas de cada um; tocar abre as estatísticas do jogo
   * (onde ficam também os recordes, desde 15/12/2026). */
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import Carregando from '../lib/Carregando.svelte';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { ir } from '../lib/rotas.svelte.ts';
  import { formatarDuracao, juntarTotais, lerEstatisticasDoJogo, lerHistoricoDoJogo, resumir } from '../lib/estatisticas.ts';
  import { GRUPOS } from '../jogos/registro.ts';

  type Linha = { id: string; nome: string; icone: string; partidas: number; tempo: number; ultima: number };
  let grupos = $state<{ id: string; nome: string; jogos: Linha[] }[] | null>(null);
  let mostrarTodos = $state(false);

  Promise.all(GRUPOS.map(async (g) => ({
    id: g.id, nome: g.nome,
    jogos: await Promise.all(g.jogos.map(async (j) => {
      const [h, est] = await Promise.all([lerHistoricoDoJogo(j.id), lerEstatisticasDoJogo(j.id)]);
      const r = resumir(h);
      // Conta também as partidas de antes do histórico detalhado (15/12/2026).
      return { id: j.id, nome: j.nome, icone: j.icone, partidas: juntarTotais(r, est).partidas, tempo: r.tempoTotal, ultima: r.ultima ?? 0 };
    })),
  }))).then((r) => (grupos = r));

  const total = $derived(grupos?.reduce((t, g) => t + g.jogos.reduce((s, j) => s + j.partidas, 0), 0) ?? 0);
  const tempo = $derived(grupos?.reduce((t, g) => t + g.jogos.reduce((s, j) => s + j.tempo, 0), 0) ?? 0);
</script>

<Tela titulo="Estatísticas" voltarPara="/mais">
  {#if !grupos}
    <Carregando />
  {:else}
    <div class="ja-est-metricas">
      <div class="metrica"><span class="metrica-rotulo"><Icone nome="device-gamepad-2" pequeno />Partidas terminadas</span><span class="metrica-valor">{total}</span></div>
      <div class="metrica"><span class="metrica-rotulo"><Icone nome="clock" pequeno />Tempo jogado</span><span class="metrica-valor">{formatarDuracao(tempo)}</span></div>
    </div>
    <p class="ui-pequeno texto-2">Toque num jogo para ver os detalhes. Na tela de jogos, segurar o cartão de um jogo também abre as estatísticas dele.</p>
    <label class="linha-config">
      <span class="linha-texto"><span class="linha-titulo">Mostrar jogos sem partidas</span></span>
      <input class="interruptor" type="checkbox" role="switch" bind:checked={mostrarTodos}>
    </label>
    {#each grupos as g (g.id)}
      {const lista = $derived(mostrarTodos ? g.jogos : g.jogos.filter((j) => j.partidas > 0))}
      {#if lista.length}
        <section class="ja-grupo" aria-labelledby="e-{g.id}">
          <h2 class="grupo-config-titulo" id="e-{g.id}">{g.nome}</h2>
          <div class="lista-config">
            {#each lista as j (j.id)}
              <button data-od-navega class="linha-config" type="button" onclick={() => ir(`/estatisticas/${j.id}`)}>
                <span class="ja-est-linha-mini"><Miniatura id={j.id} icone={j.icone} /></span>
                <span class="linha-texto"><span class="linha-titulo">{j.nome}</span>
                  <span class="linha-descricao">{j.partidas ? `${j.partidas} ${j.partidas === 1 ? 'partida' : 'partidas'} · ${formatarDuracao(j.tempo)}` : 'Nenhuma partida terminada'}</span></span>
                <Icone nome="chevron-right" classe="linha-seta" />
              </button>
            {/each}
          </div>
        </section>
      {/if}
    {/each}
    {#if total === 0 && !mostrarTodos}
      <div class="ja-vazio">
        <Icone nome="chart-bar" />
        <strong>Nenhuma partida terminada ainda</strong>
        <span>Cada partida que chega ao fim, com vitória ou derrota, entra aqui.</span>
      </div>
    {/if}
  {/if}
</Tela>
