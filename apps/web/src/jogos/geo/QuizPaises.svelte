<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { Snippet } from 'svelte';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { pais } from '@ja/geo/paises';
  import { montarQuiz, type Pergunta, type Rodada } from '@ja/geo/quiz';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import { seguirSozinho } from '../../lib/jogo/seguir.svelte.ts';
  import { bandeira } from './bandeiras.ts';

  /*
   * Um modo do Capitais e Bandeiras. Cada modo tem a partida guardada e as estatísticas dele, na chave de
   * quando eram dois jogos (ver lib/jogos-unidos.ts).
   */
  let { pergunta, seletor }: { pergunta: Pergunta; seletor: Snippet } = $props();
  // O modo não muda com a tela aberta: trocar de modo monta a tela de novo.
  // svelte-ignore state_referenced_locally
  const capital = pergunta === 'capital';

  interface Estado { atual: number; acertos: number; resposta: string | null }
  const s = new Sessao<{ rodadas: Rodada[]; modo: string }, Estado>(capital ? 'capitais' : 'descobre-bandeiras', { pontuacao: (e) => e.acertos });
  const OPCOES = [
    { id: 'facil', titulo: 'Países mais populosos', descricao: '10 países com mais de 20 milhões de habitantes' },
    { id: 'todos', titulo: 'O mundo todo', descricao: '10 países quaisquer' },
    { id: 'maratona', titulo: 'Maratona', descricao: '30 países quaisquer' },
  ];
  const COMO = [
    'São dois modos. Em Capitais, aparecem a bandeira e o nome do país, e você escolhe a capital. Em Bandeiras, aparece só a bandeira, e você escolhe de que país ela é.',
    'As duas primeiras perguntas têm 2 opções, da 3ª à 5ª são 4, e da 6ª em diante, 6. No fim, veja quantas acertou.',
    'Cada modo guarda a própria partida e os próprios recordes.',
  ];
  const resposta = (id: string) => (capital ? pais(id).capital : pais(id).nome);

  const rodada = $derived(s.quebra && s.estado ? s.quebra.rodadas[s.estado.atual] : null);

  function responder(id: string) {
    if (!s.estado || !rodada || s.estado.resposta) return;
    const certo = id === rodada.certo;
    sentir(certo ? 'acerto' : 'erro');
    s.mudar({ ...s.estado, resposta: id, acertos: s.estado.acertos + (certo ? 1 : 0) }, false);
  }
  function proxima() {
    if (!s.estado || !s.quebra) return;
    if (s.estado.atual + 1 >= s.quebra.rodadas.length) { void s.terminar('vitoria'); return; }
    s.mudar({ ...s.estado, atual: s.estado.atual + 1, resposta: null }, false);
  }
  seguirSozinho(() => !!rodada && s.estado?.resposta === rodada.certo && !s.terminou && !s.coberta, proxima);
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca fimNeutro sessao={s} titulo="Capitais e Bandeiras" comoJogar={COMO} opcoes={OPCOES} aoEscolher={(id) => s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { modo: id, rodadas: montarQuiz(pergunta, id, criarAleatorio(sementeNova())) }, estado: { atual: 0, acertos: 0, resposta: null } }))} semDesfazer tituloFim={s.recorde ? 'Novo recorde!' : 'Fim da rodada'} textoFim={s.estado && s.quebra ? `Você acertou ${s.estado.acertos} de ${s.quebra.rodadas.length}.` : ''} antesDaEscolha={seletor} tituloEscolha="Países">
  {#snippet faixa()}{#if s.estado && s.quebra}<span class="ja-placar-item">{s.estado.atual + 1} / {s.quebra.rodadas.length} · <span class="ja-numero">{s.estado.acertos}</span> acertos</span>{/if}{/snippet}
  {#if rodada && s.estado && !s.terminou}
    <div class="ja-centro ja-capitais-pais">
      <img class="ja-bandeira" src={bandeira(pais(rodada.certo).iso2)} alt={capital ? '' : 'Bandeira de qual país?'} />
      {#if capital}<p class="ja-capitais-nome">{pais(rodada.certo).nome}</p>{/if}
    </div>
    <div class="ja-opcoes-quiz">
      {#each rodada.opcoes as id (id)}
        <button class="botao" type="button" data-certa={(s.estado.resposta && id === rodada.certo) || undefined} data-errada={(s.estado.resposta === id && id !== rodada.certo) || undefined} onclick={() => responder(id)}>{resposta(id)}</button>
      {/each}
    </div>
    {#if s.estado.resposta}
      <p class="ja-dica" role="status">{s.estado.resposta === rodada.certo ? 'Isso!' : capital ? `A capital é ${resposta(rodada.certo)}.` : `Era ${resposta(rodada.certo)}.`}</p>
      <div class="ja-botoes"><button class="botao botao-primario" type="button" onclick={proxima}><span>{s.estado.atual + 1 >= (s.quebra?.rodadas.length ?? 0) ? 'Ver resultado' : 'Próxima'}</span></button></div>
    {/if}
  {/if}
</Casca>
