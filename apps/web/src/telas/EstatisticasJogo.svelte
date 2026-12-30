<script lang="ts">
  /**
   * Estatísticas de um jogo (pedido de 13/12/2026), aberta segurando o cartão do jogo ou por Mais →
   * Estatísticas: tempo total, partidas, vitórias, recorde, última partida e dois gráficos de barras
   * (hora do dia e dia da semana em que a pessoa mais joga). Os números vêm do histórico de partidas
   * terminadas; o recorde vem das estatísticas de cada opção.
   * 15/12/2026: os recordes saíram da aba Mais e ficam aqui, por opção (pontuação ou tempo, vitórias e maior
   * sequência). As partidas de antes do histórico detalhado (v0.26.0) contam nos totais, mas não nos gráficos.
   */
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import Carregando from '../lib/Carregando.svelte';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { acharJogo, grupoDoJogo } from '../jogos/registro.ts';
  import { duracaoMedia, sequenciaAtual, formatarDuracao, formatarTempo, lerEstatisticasDoJogo, lerHistoricoDoJogo, resumir, type EstatisticasJogo, type Registro, type Resumo } from '../lib/estatisticas.ts';
  import { formatarPontos, numerosDoJogo, tipoDoJogo } from '../lib/tipos-jogo.ts';
  import { idAtual } from '../lib/jogos-unidos.ts';
  import { ir } from '../lib/rotas.svelte.ts';
  import NaoEncontrada from './NaoEncontrada.svelte';
  import GraficoBarras from '../lib/GraficoBarras.svelte';

  let { id: pedido }: { id: string } = $props();
  const id = $derived(idAtual(pedido));
  const jogo = $derived(acharJogo(id));
  let dados = $state<{ resumo: Resumo; est: EstatisticasJogo; lista: Registro[] } | null>(null);

  $effect(() => {
    const atual = id;
    Promise.all([lerHistoricoDoJogo(atual), lerEstatisticasDoJogo(atual)]).then(([h, est]) => {
      if (atual === id) dados = { resumo: resumir(h), est, lista: h };
    }).catch(() => (dados = { resumo: resumir([]), est: {}, lista: [] }));
  });

  /** Tipo do jogo (22/12/2026): resultado (vitórias), pontos (melhor pontuação) ou tempo (concluídas e melhor tempo). */
  const tipo = $derived(tipoDoJogo(id));
  /** Recordes por opção, do jeito do tipo do jogo. */
  const recordes = $derived(
    Object.entries(dados?.est ?? {})
      .filter(([, e]) => (tipo === 'tempo' ? e.vitorias > 0 : e.jogadas > 0))
      .map(([v, e]) => {
        const nome = e.nome ?? v;
        if (tipo === 'pontos') {
          return { nome, valor: e.melhorPontuacao != null ? formatarPontos(id, e.melhorPontuacao) : '-', detalhe: `${e.jogadas} ${e.jogadas === 1 ? 'partida' : 'partidas'}` };
        }
        if (tipo === 'tempo') {
          return { nome, valor: e.melhorTempo != null ? formatarTempo(e.melhorTempo) : '-', detalhe: `${e.vitorias} ${e.vitorias === 1 ? 'concluída' : 'concluídas'}` };
        }
        return {
          nome,
          valor: e.melhorPontuacao != null ? formatarPontos(id, e.melhorPontuacao) : e.melhorTempo != null ? formatarTempo(e.melhorTempo) : '-',
          detalhe: `${e.vitorias} de ${e.jogadas} ${e.jogadas === 1 ? 'vencida' : 'vencidas'} (${Math.round((100 * e.vitorias) / Math.max(1, e.jogadas))}%)${e.maiorSequencia > 1 ? `, maior sequência ${e.maiorSequencia}` : ''}`,
        };
      }),
  );
  const totais = $derived(dados ? numerosDoJogo(id, dados.resumo, dados.est) : null);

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
    {:else if (totais?.partidas ?? 0) === 0 && !recordes.length}
      <div class="ja-vazio">
        <Icone nome="chart-bar" />
        <strong>Nenhuma partida terminada</strong>
        <span>{tipo === 'tempo' ? 'As estatísticas contam as partidas concluídas. Desistir ou começar outra não conta.' : tipo === 'pontos' ? 'As estatísticas contam as partidas que chegam ao fim, com a pontuação de cada uma. Partidas abandonadas não entram.' : 'As estatísticas contam as partidas que chegam ao fim, com vitória ou derrota. Partidas abandonadas não entram.'}</span>
        <button data-od-navega class="botao botao-primario" type="button" onclick={() => ir(`/jogo/${jogo.id}`)}><Icone nome="player-play" /><span>Jogar {jogo.nome}</span></button>
      </div>
    {:else}
      {const r = $derived(dados.resumo)}
      {const tot = $derived(totais!)}
      {const media = $derived(duracaoMedia(dados.lista, tipo === 'tempo'))}
      <div class="ja-est-metricas">
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="clock" pequeno />Tempo jogado</span><span class="metrica-valor">{formatarDuracao(r.tempoTotal)}</span></div>
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="device-gamepad-2" pequeno />{tipo === 'tempo' ? 'Concluídas' : 'Partidas'}</span><span class="metrica-valor">{tot.partidas}</span></div>
        {#if tipo === 'pontos'}
          <div class="metrica"><span class="metrica-rotulo"><Icone nome="trophy" pequeno />Melhor pontuação</span><span class="metrica-valor">{tot.melhorPontos != null ? formatarPontos(id, tot.melhorPontos) : '-'}</span></div>
        {:else if tipo === 'tempo'}
          <div class="metrica"><span class="metrica-rotulo"><Icone nome="trophy" pequeno />Melhor tempo</span><span class="metrica-valor">{tot.melhorTempo != null ? formatarTempo(tot.melhorTempo) : '-'}</span></div>
        {:else}
          <div class="metrica"><span class="metrica-rotulo"><Icone nome="trophy" pequeno />Vitórias</span><span class="metrica-valor">{tot.vitorias}{#if tot.partidas}<small>{Math.round((100 * tot.vitorias) / tot.partidas)}%</small>{/if}</span></div>
        {/if}
        {#if tipo === 'resultado'}
          <div class="metrica"><span class="metrica-rotulo"><Icone nome="flame" pequeno />Vitórias seguidas</span><span class="metrica-valor">{sequenciaAtual(dados.lista)}</span></div>
        {/if}
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="hourglass" pequeno />Duração média</span><span class="metrica-valor">{media != null ? formatarTempo(media) : '-'}</span></div>
        <div class="metrica"><span class="metrica-rotulo"><Icone nome="calendar" pequeno />Última partida</span><span class="metrica-valor ja-est-data">{r.ultima ? quando(r.ultima) : '-'}</span></div>
      </div>

      {#if tipo === 'resultado' && dados.lista.length > 1}
        {const ultimas = $derived(dados.lista.slice(-10))}
        <section class="ja-est-secao" aria-labelledby="est-ult">
          <h2 class="grupo-config-titulo" id="est-ult">Últimas partidas</h2>
          <ol class="ja-est-ultimas">
            {#each ultimas as x, k (k)}<li data-r={x.r}><span aria-hidden="true">{x.r.toUpperCase()}</span><span class="sr-only">{x.r === 'v' ? 'Vitória' : x.r === 'd' ? 'Derrota' : 'Empate'}</span></li>{/each}
          </ol>
          <p class="ui-pequeno texto-2">V vitória, D derrota, E empate. A mais recente fica à direita.</p>
        </section>
      {/if}
      {#if tipo === 'resultado' && (r.derrotas || r.empates)}
        <p class="ui-pequeno texto-2">{r.derrotas} {r.derrotas === 1 ? 'derrota' : 'derrotas'}{r.empates ? `, ${r.empates} ${r.empates === 1 ? 'empate' : 'empates'}` : ''}.</p>
      {/if}

      <section class="ja-est-secao" aria-labelledby="est-rec">
        <h2 class="grupo-config-titulo" id="est-rec">Recordes</h2>
        {#if recordes.length}
          <div class="lista-config">
            {#each recordes as rec (rec.nome)}
              <div class="linha-config"><span class="linha-texto"><span class="linha-titulo">{rec.nome}</span><span class="linha-descricao">{rec.detalhe}</span></span><span class="linha-valor numeros-tabulares">{rec.valor}</span></div>
            {/each}
          </div>
          <p class="ui-pequeno texto-2">{tipo === 'tempo' ? 'À direita, o melhor tempo de cada opção.' : tipo === 'pontos' ? 'À direita, a maior pontuação de cada opção.' : 'À direita, o melhor tempo de vitória ou a maior pontuação de cada opção.'}</p>
        {:else}
          <p class="ui-pequeno texto-2">{tipo === 'tempo' ? 'Sem recorde ainda: conclua uma partida para marcar o melhor tempo.' : tipo === 'pontos' ? 'Sem recorde ainda: termine uma partida para marcar a pontuação.' : 'Sem recorde ainda: vença uma partida para marcar o melhor tempo ou a maior pontuação.'}</p>
        {/if}
      </section>

      {#if tot.semDetalhe > 0}
        <p class="ui-pequeno texto-2">{tot.semDetalhe} {tot.semDetalhe === 1 ? 'partida jogada' : 'partidas jogadas'} antes das estatísticas detalhadas {tot.semDetalhe === 1 ? 'conta' : 'contam'} nos totais, mas não no tempo jogado nem nos gráficos de horário e dia.</p>
      {/if}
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
