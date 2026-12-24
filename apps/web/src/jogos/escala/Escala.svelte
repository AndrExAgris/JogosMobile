<script lang="ts">
  /*
   * Termômetro e Dois Eixos num aparelho só: sempre Jogador 1 contra Jogador 2, que podem ser equipes
   * (14/12/2026; antes era um placar só do grupo). As vezes alternam: na vez de um lado, alguém dele vê o
   * alvo segurando "Ver alvo" e dá a dica, e o outro da equipe marca o palpite (jogando um contra um, quem
   * marca é o adversário). Os pontos do palpite (3, 2, 1 ou 0) vão para o lado da vez.
   * No multiplayer, cada um marca no próprio celular (EscalaMulti.svelte).
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova, criarAleatorio } from '@ja/contrato';
  import { MAXIMO, PARES_TERMOMETRO, pontosEixos, pontosTermometro, sortearAlvo, sortearEixos, sortearPar, sortearPonto, type SorteioEixos } from '@ja/nucleo-trivia/escala';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import { guardarPartida } from '../../lib/jogo/guardada.svelte.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { sentir, vibrar } from '../../lib/sensacao.ts';
  import { registrarHistorico } from '../../lib/estatisticas.ts';
  import Termometro from './Termometro.svelte';
  import Quadro from './Quadro.svelte';

  let { tipo }: { tipo: 'termometro' | 'eixos' } = $props();
  type Ponto = { x: number; y: number };
  const ID = $derived(tipo === 'termometro' ? 'termometro' : 'dois-eixos');
  const NOME = $derived(tipo === 'termometro' ? 'Ponto Certo' : 'Dois Eixos');

  const COMO = $derived(tipo === 'termometro' ? [
    'Uma escala em pé vai do "−" (embaixo, azul) ao "+" (em cima, vermelho), com uma frase em cada ponta, como "Personagem fraco" e "Personagem forte". Em algum lugar dela está escondido o alvo, uma faixa estreita: o centro vale 3 pontos e, em volta, faixas de 2 e 1.',
    'Jogador 1 contra Jogador 2 (cada lado pode ser uma equipe), em vezes alternadas. Na sua vez, você segura o botão "Ver alvo" sem ninguém olhar (soltou, o alvo some) e diz em voz alta algo que se encaixe naquela posição. Perto do "forte", por exemplo, "Thor".',
    'Depois de "Já dei a dica", a sua equipe arrasta a linha-marcador para cima ou para baixo até onde acha que está o alvo e toca em "Confirmar" (um contra um, quem marca é o outro jogador). O alvo aparece e os pontos vão para o lado da vez. Ganha quem somar mais.',
    'No modo livre não há frases: vocês inventam o tema da rodada (por exemplo, "do pior ao melhor sabor de sorvete").',
    'No multiplayer, só o celular de quem dá a dica mostra o alvo, e cada um marca o próprio palpite.',
  ] : [
    'Um quadro com dois eixos, cada um com um par de extremos: por exemplo, de baixo para cima "Fraco → Forte" e da esquerda para a direita "Pequeno → Grande". Um ponto-alvo está escondido no quadro, com anéis de 3, 2 e 1 ponto em volta.',
    'Jogador 1 contra Jogador 2 (cada lado pode ser uma equipe), em vezes alternadas. Na sua vez, segure "Ver alvo" sem ninguém olhar e diga algo que combine as duas posições. Forte e pequeno: "Homem-Formiga". Fraco e grande: "Gulliver".',
    'Depois de "Dei a dica", a sua equipe marca no quadro onde acha que está o alvo (um contra um, quem marca é o outro jogador). O alvo aparece e os pontos vão para o lado da vez. Ganha quem somar mais.',
    'Os dois eixos saem do mesmo assunto (personagens, animais, comidas, objetos...) e não dependem um do outro. No modo livre, só o quadro: vocês inventam os eixos.',
    'No multiplayer, só o celular de quem dá a dica mostra o alvo, e cada um marca o próprio palpite.',
  ]);

  let modo = $state<'frases' | 'livre'>('frases');
  /** Rodadas no total (metade para cada lado). */
  let total = $state(8);
  onMount(async () => {
    const p = await lerPreferencias(ID, { modo: 'frases' as 'frases' | 'livre', total: 8 });
    modo = p.modo;
    total = [6, 8, 10].includes(p.total) ? p.total : 8;
  });

  interface Rodada { par: [string, string]; eixos: SorteioEixos | null; alvo: number | Ponto }
  let etapa = $state<'config' | 'dica' | 'palpite' | 'revelado' | 'fim'>('config');
  let rodadas = $state<Rodada[]>([]);
  let atual = $state(0);
  let palpite = $state<number | Ponto | null>(null);
  let ganho = $state(0);
  let placar = $state<[number, number]>([0, 0]);
  let vendoAlvo = $state(false);
  let inicio = 0;
  let ajuda = $state(false);

  function comecar() {
    void salvarPreferencias(ID, { modo, total });
    const a = criarAleatorio(sementeNova());
    const usados: number[] = [];
    rodadas = Array.from({ length: total }, () => {
      if (tipo === 'termometro') {
        const k = sortearPar(a, usados);
        usados.push(k);
        return { par: modo === 'livre' ? ['', ''] as [string, string] : PARES_TERMOMETRO[k], eixos: null, alvo: sortearAlvo(a) };
      }
      return { par: ['', ''] as [string, string], eixos: modo === 'livre' ? null : sortearEixos(a), alvo: sortearPonto(a) };
    });
    atual = 0;
    placar = [0, 0];
    palpite = null;
    inicio = Date.now();
    etapa = 'dica';
  }
  const r = $derived(rodadas[atual]);
  /** Lado da vez (0 = Jogador 1, 1 = Jogador 2). */
  const lado = $derived(atual % 2);

  function confirmar() {
    if (palpite === null || !r) return;
    ganho = tipo === 'termometro' ? pontosTermometro(r.alvo as number, palpite as number) : pontosEixos(r.alvo as Ponto, palpite as Ponto);
    placar[lado] += ganho;
    sentir(ganho >= 2 ? 'acerto' : ganho ? 'peca' : 'erro');
    etapa = 'revelado';
  }
  function proxima() {
    if (atual + 1 >= rodadas.length) {
      etapa = 'fim';
      // Partida a dois no mesmo aparelho: entra nas estatísticas como vitória de alguém ou empate.
      void registrarHistorico(ID, placar[0] === placar[1] ? 'empate' : 'vitoria', Date.now() - inicio).catch(() => {});
      return;
    }
    atual++;
    palpite = null;
    vendoAlvo = false;
    etapa = 'dica';
  }
  // svelte-ignore state_referenced_locally
  const partida = guardarPartida(ID, () => (etapa === 'config' || etapa === 'fim' ? null : { etapa, rodadas, atual, palpite, ganho, placar, gasto: Date.now() - inicio }),
    (g) => { ({ rodadas, atual, palpite, ganho, placar } = g); inicio = Date.now() - g.gasto; etapa = g.etapa; });
  const resultado = $derived(placar[0] === placar[1] ? 'Empate!' : `Jogador ${placar[0] > placar[1] ? 1 : 2} venceu!`);
  const ex = $derived(r?.eixos ? r.eixos : null);
</script>

{#snippet escala(alvo: number | Ponto | null, interativo: boolean)}
  {#if tipo === 'termometro'}
    <Termometro esquerda={r.par[0]} direita={r.par[1]} alvo={alvo as number | null} palpite={palpite as number | null} {interativo} aoMudar={(v) => (palpite = v)} acoes={botoes} />
  {:else}
    <Quadro x={{ menor: ex?.x.menor ?? '', maior: ex?.x.maior ?? '' }} y={{ menor: ex?.y.menor ?? '', maior: ex?.y.maior ?? '' }}
      alvo={alvo as Ponto | null} palpite={palpite as Ponto | null} {interativo} aoMudar={(p) => (palpite = p)} />
    <div class="ja-escala-acoes">{@render botoes()}</div>
  {/if}
{/snippet}

{#snippet botoes()}
  {#if etapa === 'dica'}
    <button class="botao ja-botao-alto ja-botao-largo ja-ver-alvo" type="button"
      onpointerdown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); vendoAlvo = true; vibrar(15); }} onpointerup={() => (vendoAlvo = false)} onpointerleave={() => (vendoAlvo = false)} onpointercancel={() => (vendoAlvo = false)}
      oncontextmenu={(e) => e.preventDefault()} onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') vendoAlvo = true; }} onkeyup={() => (vendoAlvo = false)}>
      <Icone nome={vendoAlvo ? 'eye' : 'eye-off'} /><span>{vendoAlvo ? 'Solte para esconder' : tipo === 'termometro' ? 'Segure e veja' : 'Segure para ver o alvo'}</span>
    </button>
    <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => { vendoAlvo = false; etapa = 'palpite'; }}><Icone nome="message-circle" /><span>Já dei a dica</span></button>
  {:else if etapa === 'palpite'}
    <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={palpite === null} onclick={confirmar}><Icone nome="check" /><span>Confirmar</span></button>
  {:else if etapa === 'revelado'}
    {#if tipo === 'termometro'}<p class="ja-escala-ganho">{ganho === 0 ? 'Nenhum ponto' : `+${ganho}`}</p><p class="ja-dica ja-sem-margem ja-centro-texto">{ganho === 0 ? `para o Jogador ${lado + 1}` : `${ganho === 1 ? 'ponto' : 'pontos'} para o Jogador ${lado + 1}`}</p>{/if}
    <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={proxima}>
      <Icone nome={atual + 1 >= rodadas.length ? 'trophy' : 'arrow-right'} /><span>{atual + 1 >= rodadas.length ? 'Ver o resultado' : 'Próxima rodada'}</span>
    </button>
  {/if}
{/snippet}

<TelaJogo titulo={NOME} comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={etapa === 'config' ? undefined : () => (etapa = 'config')} ajudaNaBarra={etapa !== 'config'} confirmarNova={etapa !== 'config' && etapa !== 'fim'}>
  <div class="ja-escala-tela">
    {#if etapa === 'config'}
      <PreJogo aoContinuar={partida.continuar} aoComoJogar={() => (ajuda = true)} aoJogar={comecar}>
        {#snippet pe()}
          <div class="segmentado ja-segmentado-largo" role="group" aria-label="Modo">
            <button type="button" aria-pressed={modo === 'frases'} onclick={() => (modo = 'frases')}>{tipo === 'termometro' ? 'Com frases' : 'Com eixos'}</button>
            <button type="button" aria-pressed={modo === 'livre'} onclick={() => (modo = 'livre')}>Livre</button>
          </div>
          <div class="segmentado ja-segmentado-largo" role="group" aria-label="Rodadas">
            {#each [6, 8, 10] as n (n)}<button type="button" aria-pressed={total === n} onclick={() => (total = n)}>{n} rodadas</button>{/each}
          </div>
          <p class="ja-dica ja-sem-margem">Jogador 1 contra Jogador 2, cada lado com {total / 2} vezes. Dá para jogar em equipes.</p>
        {/snippet}
      </PreJogo>
    {:else if etapa === 'fim'}
      <div class="ja-passar">
        <Icone nome="trophy" />
        <p class="ui-subtitulo">{resultado}</p>
        <p class="ja-dica">Jogador 1: {placar[0]} · Jogador 2: {placar[1]} (máximo de {(rodadas.length / 2) * MAXIMO} para cada um)</p>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={comecar}><Icone nome="refresh" /><span>Jogar de novo</span></button>
        <button class="botao ja-botao-largo" type="button" onclick={() => (etapa = 'config')}><Icone nome="settings" /><span>Mudar opções</span></button>
      </div>
    {:else if r}
      <div class="ja-escala-topo"><span>Rodada {atual + 1} de {rodadas.length}</span><span>J1 <strong>{placar[0]}</strong> × <strong>{placar[1]}</strong> J2</span></div>
      {#if ex}<p class="ja-dica ja-sem-margem ja-centro-texto">Assunto: {ex.dominio}</p>{/if}
      {#if etapa === 'dica'}
        <p class="ja-escala-instrucao">Vez do Jogador {lado + 1}: dê a dica. Os outros não olham.</p>
        {@render escala(vendoAlvo ? r.alvo : null, false)}
      {:else if etapa === 'palpite'}
        <p class="ja-escala-instrucao">{tipo === 'termometro' ? `Arraste o marcador até onde está o alvo (vale para o Jogador ${lado + 1}).` : `Marque no quadro onde está o alvo (vale para o Jogador ${lado + 1}).`}</p>
        {@render escala(null, true)}
      {:else}
        {#if tipo !== 'termometro'}<p class="ja-escala-ganho">{ganho === 0 ? 'Nenhum ponto' : `+${ganho} ${ganho === 1 ? 'ponto' : 'pontos'} para o Jogador ${lado + 1}`}</p>{:else}<p class="ja-escala-instrucao">Rodada do Jogador {lado + 1}</p>{/if}
        {@render escala(r.alvo, false)}
      {/if}
    {/if}
  </div>
</TelaJogo>
