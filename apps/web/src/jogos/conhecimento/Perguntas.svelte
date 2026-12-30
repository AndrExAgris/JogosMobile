<script lang="ts">
  import CartoesCategoria from './CartoesCategoria.svelte';
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { aleatorioDaRodada, chave, sortearPergunta, type Pergunta } from '@ja/nucleo-trivia/perguntas';
  import ImagemPergunta from './ImagemPergunta.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Jogadores from '../../lib/jogo/Jogadores.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import { seguirSozinho } from '../../lib/jogo/seguir.svelte.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { lembrarPergunta, perguntasVistas } from '../../lib/perguntas-vistas.ts';
  import { perguntasDoQuiz } from '../../lib/banco.ts';

  const VIDAS = 3;
  interface Config { semente: string; jogadores: number }
  interface Estado {
    pontos: number[];
    erros: number[];
    vez: number;
    usadas: string[];
    categoria: string | null;
    pergunta: (Pergunta & { opcoes: string[] }) | null;
    resposta: string | null;
  }
  const s = new Sessao<Config, Estado>('perguntas', { semRelogio: true, pontuacao: (e) => (e.pontos.length === 1 ? e.pontos[0] : undefined) });
  const OPCOES = [
    { id: '1', titulo: 'Sozinho', descricao: 'Até errar três vezes; bata o seu recorde' },
    { id: '2', titulo: '2 jogadores', descricao: 'Alternando; três erros e o jogador sai' },
    { id: '3', titulo: '3 jogadores', descricao: 'Alternando; três erros e o jogador sai' },
    { id: '4', titulo: '4 jogadores', descricao: 'Alternando; três erros e o jogador sai' },
  ];
  const COMO = [
    'Escolha uma categoria e responda. Cada acerto vale 1 ponto. Com três erros, o jogo acaba.',
    'Com dois ou mais jogadores, cada um joga na sua vez, passando o aparelho. Quem erra três vezes sai; quando todos saem, ganha quem fez mais pontos.',
    'As perguntas misturam modelos com dados do Wikidata, um banco escrito à mão e perguntas traduzidas de bancos abertos (OpenTriviaQA e Open Trivia Database), com temas variados; algumas mostram uma bandeira ou o contorno de um país. Variedades também traz perguntas fáceis das outras categorias.',
  ];
  const nomes = $derived(s.quebra ? Array.from({ length: s.quebra.jogadores }, (_, i) => `Jogador ${i + 1}`) : []);
  const textoFim = $derived.by(() => {
    if (!s.estado || !s.quebra) return '';
    if (s.quebra.jogadores === 1) return '';
    const max = Math.max(...s.estado.pontos);
    const v = s.estado.pontos.map((p, i) => (p === max ? i + 1 : 0)).filter(Boolean);
    return v.length > 1 ? `Empate com ${max} pontos.` : `Jogador ${v[0]} venceu com ${max} pontos!`;
  });

  /** Última categoria pedida: repetir fica a um toque (sozinho). */
  let ultima = $state('');
  function escolherCategoria(c: string) {
    if (!s.estado || !s.quebra) return;
    if (!banco) { avisar('O banco de perguntas ainda está carregando.'); return; }
    const q = sortearPergunta(banco, c, s.estado.usadas, aleatorioDaRodada(s.quebra.semente, s.estado.usadas.length), perguntasVistas());
    if (!q) { avisar('As perguntas dessa categoria acabaram. Escolha outra.'); return; }
    lembrarPergunta(q);
    ultima = c;
    s.mudar({ ...s.estado, categoria: c, pergunta: q, usadas: [...s.estado.usadas, chave(q)] }, false);
  }
  function responder(op: string) {
    if (!s.estado || !s.estado.pergunta || s.estado.resposta) return;
    const certo = op === s.estado.pergunta.r;
    const pontos = [...s.estado.pontos], erros = [...s.estado.erros];
    if (certo) pontos[s.estado.vez]++;
    else erros[s.estado.vez]++;
    sentir(certo ? 'acerto' : 'erro');
    s.mudar({ ...s.estado, resposta: op, pontos, erros }, false);
  }
  function proxima() {
    if (!s.estado || !s.quebra) return;
    const n = s.quebra.jogadores;
    const vivos = s.estado.erros.map((e, i) => (e < VIDAS ? i : -1)).filter((i) => i >= 0);
    if (!vivos.length) { void s.terminar('vitoria'); return; }
    let vez = s.estado.vez;
    do vez = (vez + 1) % n; while (s.estado.erros[vez] >= VIDAS);
    s.mudar({ ...s.estado, vez, categoria: null, pergunta: null, resposta: null }, false);
  }
  seguirSozinho(() => !!s.estado?.pergunta && s.estado.resposta === s.estado.pergunta.r && !s.terminou && !s.coberta, proxima);
  function comecar(id: string) {
    const n = Number(id);
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({
      quebra: { semente: sementeNova(), jogadores: n },
      estado: { pontos: Array(n).fill(0), erros: Array(n).fill(0), vez: 0, usadas: [], categoria: null, pergunta: null, resposta: null },
    }));
  }
  /** Perguntas lidas do banco SQLite (carrega uma vez, ao abrir o jogo). */
  let banco: Pergunta[] | null = null;
  onMount(async () => {
    perguntasDoQuiz().then((l) => (banco = l)).catch(() => avisar('Não deu para abrir o banco de perguntas.'));
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca fimNeutro sessao={s} titulo="Quiz" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} semRelogio semDesfazer tituloFim={s.recorde ? 'Novo recorde!' : 'Fim de jogo'} {textoFim} tituloEscolha="Quantos jogadores?">
  {#snippet faixa()}
    {#if s.estado}
      <span class="ja-vidas" aria-label="Erros: {s.estado.erros[s.estado.vez]} de {VIDAS}">
        {#each Array(VIDAS) as _, k (k)}<span class="ja-vida" data-perdida={k < s.estado.erros[s.estado.vez] || undefined}><Icone nome="heart" preenchido={k >= s.estado.erros[s.estado.vez]} /></span>{/each}
      </span>
    {/if}
  {/snippet}
  {#snippet centro()}{#if s.estado && s.quebra?.jogadores === 1}<span class="ja-placar-item"><span class="ja-numero">{s.estado.pontos[0]}</span> pontos</span>{/if}{/snippet}
  {#if s.estado && s.quebra && !s.terminou}
    {const e = $derived(s.estado)}
    {#if s.quebra.jogadores > 1}<Jogadores nomes={nomes} vez={e.vez} pontos={e.pontos} />{/if}
    {#if !e.pergunta}
      <p class="ja-dica">{s.quebra.jogadores > 1 ? `Jogador ${e.vez + 1}, escolha` : 'Escolha'} uma categoria:</p>
      <CartoesCategoria aoEscolher={escolherCategoria} />
      {#if ultima && s.quebra.jogadores === 1}
        <div class="ja-botoes"><button class="botao botao-primario" type="button" onclick={() => escolherCategoria(ultima)}><Icone nome="repeat" /><span>Outra de {ultima}</span></button></div>
      {/if}
    {:else}
      <div class="ja-pergunta">
        <span class="etiqueta" data-cor="secundaria">{e.categoria}</span>
        <p class="ja-pergunta-texto">{e.pergunta.p}</p>
        {#if e.pergunta.img}<ImagemPergunta tipo={e.pergunta.img.tipo} pais={e.pergunta.img.pais} />{/if}
      </div>
      <div class="ja-opcoes-quiz">
        {#each e.pergunta.opcoes as op (op)}
          <button class="botao" type="button" data-certa={(e.resposta && op === e.pergunta.r) || undefined} data-errada={(e.resposta === op && op !== e.pergunta.r) || undefined} onclick={() => responder(op)}>{op}</button>
        {/each}
      </div>
      {#if e.resposta}
        <p class="ja-dica" role="status">{e.resposta === e.pergunta.r ? 'Certo! +1' : `Errado: era ${e.pergunta.r}.`}</p>
        <div class="ja-botoes"><button class="botao botao-primario" type="button" onclick={proxima}><span>Continuar</span></button></div>
      {/if}
    {/if}
  {/if}
</Casca>
