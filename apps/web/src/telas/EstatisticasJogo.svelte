<script lang="ts">
  /**
   * Estatísticas de um jogo (pedido de 13/12/2026), aberta segurando o cartão do jogo ou por Mais →
   * Estatísticas: tempo total, partidas, vitórias, recorde, última partida e dois gráficos de barras
   * (hora do dia e dia da semana em que a pessoa mais joga). Os números vêm do histórico de partidas
   * terminadas; o recorde vem das estatísticas de cada opção (as mesmas da tela de recordes).
   */
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import Carregando from '../lib/Carregando.svelte';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { acharJogo, grupoDoJogo } from '../jogos/registro.ts';
  import { formatarDuracao, formatarTempo, lerEstatisticas, lerHistorico, resumir, type EstatisticasJogo, type Resumo } from '../lib/estatisticas.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import NaoEncontrada from './NaoEncontrada.svelte';
  import GraficoBarras from '../lib/GraficoBarras.svelte';

  let { id }: { id: string } = $props();
  const jogo = $derived(acharJogo(id));
  let dados = $state<{ resumo: Resumo; est: EstatisticasJogo } | null>(null);

  $effect(() => {
    const atual = id;
    Promise.all([lerHistorico(atual), lerEstatisticas(atual)]).then(([h, est]) => {
      if (atual === id) dados = { resumo: resumir(h), est };
    }).catch(() => (dados = { resumo: resumir([]), est: {} }));
  });

  /** Recordes por opção: melhor pontuação ou melhor tempo de vitória. */
  const recordes = $derived(
    Object.entries(dados?.est ?? {})
      .map(([v, e]) => ({ nome: e.nome ?? v, valor: e.melhorPontuacao != null ? `${e.melhorPontuacao} pts` : e.melhorTempo != null ? formatarTempo(e.melhorTempo) : '' }))
      .filter((r) => r.valor),
  );

  const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const DIAS_COM_ARTIGO = ['no domingo', 'na segunda', 'na terça', 'na quarta', 'na quinta', 'na sexta', 'no sábado'];

  function quando(t: number): string {
    const d = new Date(t);
    const hoje = new Date();
    const ontem = new Date(); ontem.setDate(hoje.getDate() - 1);
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === hoje.toDateString()) return `Hoje, ${hora}`;
    if (d.toDateString() === ontem.toDateString()) return `Ontem, ${hora}`;
    return `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${hora}`;
  }

  // Horas agrupadas de 2 em 2 (12 barras cabem no celular em pé com rótulo legível).
  const porFaixa = $derived(dados ? Array.from({ length: 12 }, (_, i) => dados!.resumo.porHora[2 * i] + dados!.resumo.porHora[2 * i + 1]) : []);
  const rotulosFaixa = Array.from({ length: 12 }, (_, i) => `${2 * i}h`);
  const dicasFaixa = Array.from({ length: 12 }, (_, i) => `das ${2 * i}h às ${2 * i + 1}h59`);
  const maisJogado = (v: number[], nomes: string[]) => {
    const m = Math.max(...v);
    return m > 0 ? nomes[v.indexOf(m)] : '';
  };
</script>

{#if jogo}
  <Tela titulo="Estatísticas" voltarPara={grupoDoJogo(id) ? `/categoria/${grupoDoJogo(id)!.id}` : '/mais/estatisticas'}>
    <header class="ja-est-cabeca">
      <span class="ja-est-mini"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
      <span class="ja-est-titulo"><strong>{jogo.nome}</strong><small>{jogo.descricao}</small></span>
    </header>
    {#if !dados}
      <Carregando />
    {:else if dados.resumo.partidas === 0 && !recordes.length}
      <div class="ja-vazio">
        <Icone nome="chart-bar" />
        <strong>Nenhuma partida terminada</strong>
        <span>As estatísticas contam as partidas que chegam ao fim, com vitória ou derrota. Partidas abandonadas não entram.</span>
        <button data-od-navega class="botao botao-primario" type="button" onclick={() => ir(`/jogo/${jogo.id}`)}><Icone nome="player-play" /><span>Jogar {jogo.nome}</span></button>
      </div>
    {:else}
      {@const r = dados.resumo}
      <div class="ja-est-metricas">
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="clock" pequeno />Tempo jogado</span><span class="metrica-valor">{formatarDuracao(r.tempoTotal)}</span></div>
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="device-gamepad-2" pequeno />Partidas</span><span class="metrica-valor">{r.partidas}</span></div>
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="trophy" pequeno />Vitórias</span><span class="metrica-valor">{r.vitorias}{#if r.partidas}<small>{Math.round((100 * r.vitorias) / r.partidas)}%</small>{/if}</span></div>
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="calendar" pequeno />Última partida</span><span class="metrica-valor ja-est-data">{r.ultima ? quando(r.ultima) : '—'}</span></div>
      </div>

      {#if r.derrotas || r.empates}
        <p class="ui-pequeno texto-2">{r.derrotas} {r.derrotas === 1 ? 'derrota' : 'derrotas'}{r.empates ? `, ${r.empates} ${r.empates === 1 ? 'empate' : 'empates'}` : ''}.</p>
      {/if}

      <section class="ja-est-secao" aria-labelledby="est-rec">
        <h2 class="grupo-config-titulo" id="est-rec">Recorde</h2>
        {#if recordes.length}
          <div class="lista-config">
            {#each recordes as rec (rec.nome)}
              <div class="linha-config"><span class="linha-texto"><span class="linha-titulo">{rec.nome}</span></span><span class="linha-valor numeros-tabulares">{rec.valor}</span></div>
            {/each}
          </div>
        {:else}
          <p class="ui-pequeno texto-2">Sem recorde ainda: vença uma partida para marcar o melhor tempo ou a maior pontuação.</p>
        {/if}
      </section>

      {#if r.partidas}
        <section class="ja-est-secao" aria-labelledby="est-hora">
          <h2 class="grupo-config-titulo" id="est-hora">Horário em que mais joga</h2>
          <p class="ui-pequeno texto-2">Mais partidas {dicasFaixa[porFaixa.indexOf(Math.max(...porFaixa))]}.</p>
          <GraficoBarras valores={porFaixa} rotulos={rotulosFaixa} dicas={dicasFaixa} rotuloA11y="Partidas por horário do dia" />
        </section>
        <section class="ja-est-secao" aria-labelledby="est-dia">
          <h2 class="grupo-config-titulo" id="est-dia">Dia da semana em que mais joga</h2>
          <p class="ui-pequeno texto-2">Mais partidas {maisJogado(r.porDia, DIAS_COM_ARTIGO)}.</p>
          <GraficoBarras valores={r.porDia} rotulos={DIAS} dicas={DIAS_LONGOS} rotuloA11y="Partidas por dia da semana" />
        </section>
      {/if}
    {/if}
  </Tela>
{:else}
  <NaoEncontrada />
{/if}
