<script lang="ts">
  /*
   * Termômetro e Dois Eixos num aparelho só (13/12/2026). O grupo joga junto: a cada rodada, alguém dá a dica
   * (o app sugere o rodízio), vê o alvo segurando "Ver alvo" e diz algo que caiba naquela posição; o grupo
   * combina o palpite e marca na escala. Revelado o alvo, os pontos (4 a 0) somam no placar do grupo.
   * No multiplayer, cada um marca no próprio celular (EscalaMulti.svelte).
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova, criarAleatorio } from '@ja/contrato';
  import { PARES_TERMOMETRO, pontosEixos, pontosTermometro, sortearAlvo, sortearEixos, sortearPar, sortearPonto, type SorteioEixos } from '@ja/nucleo-trivia/escala';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import { lerPreferencias, salvarPreferencias, vibrar } from '../../lib/jogo/partida.ts';
  import { registrarHistorico } from '../../lib/estatisticas.ts';
  import Termometro from './Termometro.svelte';
  import Quadro from './Quadro.svelte';

  let { tipo }: { tipo: 'termometro' | 'eixos' } = $props();
  type Ponto = { x: number; y: number };
  const ID = $derived(tipo === 'termometro' ? 'termometro' : 'dois-eixos');
  const NOME = $derived(tipo === 'termometro' ? 'Termômetro' : 'Dois Eixos');

  const COMO = $derived(tipo === 'termometro' ? [
    'Uma escala vai do frio (azul) ao quente (vermelho), com uma frase em cada ponta, como "Personagem fraco" e "Personagem forte". Em algum lugar dela está escondido o alvo: o centro vale 4 pontos e, em volta, faixas de 3, 2 e 1.',
    'Quem dá a dica segura o botão "Ver alvo" sem ninguém olhar (soltou, o alvo some) e diz em voz alta algo que se encaixe naquela posição. Perto do "forte", por exemplo, "Thor".',
    'Depois de "Dei a dica", o grupo conversa e marca na escala onde acha que está o alvo. O alvo aparece, e os pontos vão para o placar do grupo.',
    'No modo livre não há frases: vocês inventam o tema da rodada (por exemplo, "do pior ao melhor sabor de sorvete").',
    'No multiplayer, só o celular de quem dá a dica mostra o alvo, e cada um marca o próprio palpite.',
  ] : [
    'Um quadro com dois eixos, cada um com um par de extremos: por exemplo, de baixo para cima "Fraco → Forte" e da esquerda para a direita "Pequeno → Grande". Um ponto-alvo está escondido no quadro, com anéis de 4, 3, 2 e 1 ponto em volta.',
    'Quem dá a dica segura "Ver alvo" sem ninguém olhar e diz algo que combine as duas posições. Forte e pequeno: "Homem-Formiga". Fraco e grande: "Gulliver".',
    'Depois de "Dei a dica", o grupo marca no quadro onde acha que está o alvo. O alvo aparece, e os pontos vão para o placar do grupo.',
    'Os dois eixos saem do mesmo assunto (personagens, animais, comidas, objetos...) e não dependem um do outro. No modo livre, só o quadro: vocês inventam os eixos.',
    'No multiplayer, só o celular de quem dá a dica mostra o alvo, e cada um marca o próprio palpite.',
  ]);

  let modo = $state<'frases' | 'livre'>('frases');
  let total = $state(7);
  let jogadores = $state(4);
  onMount(async () => {
    const p = await lerPreferencias(ID, { modo: 'frases' as 'frases' | 'livre', total: 7, jogadores: 4 });
    ({ modo, total, jogadores } = p);
  });

  interface Rodada { par: [string, string]; eixos: SorteioEixos | null; alvo: number | Ponto }
  let etapa = $state<'config' | 'dica' | 'palpite' | 'revelado' | 'fim'>('config');
  let rodadas = $state<Rodada[]>([]);
  let atual = $state(0);
  let palpite = $state<number | Ponto | null>(null);
  let ganho = $state(0);
  let placar = $state(0);
  let vendoAlvo = $state(false);
  let inicio = 0;
  let ajuda = $state(false);

  function comecar() {
    void salvarPreferencias(ID, { modo, total, jogadores });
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
    placar = 0;
    palpite = null;
    inicio = Date.now();
    etapa = 'dica';
  }
  const r = $derived(rodadas[atual]);
  const dador = $derived((atual % Math.max(1, jogadores)) + 1);

  function confirmar() {
    if (palpite === null || !r) return;
    ganho = tipo === 'termometro' ? pontosTermometro(r.alvo as number, palpite as number) : pontosEixos(r.alvo as Ponto, palpite as Ponto);
    placar += ganho;
    vibrar(ganho >= 3 ? [30, 60, 30] : 30);
    etapa = 'revelado';
  }
  function proxima() {
    if (atual + 1 >= rodadas.length) {
      etapa = 'fim';
      // Entra nas estatísticas como vitória quando o grupo faz metade dos pontos possíveis ou mais.
      void registrarHistorico(ID, placar * 2 >= rodadas.length * 4 ? 'vitoria' : 'derrota', Date.now() - inicio).catch(() => {});
      return;
    }
    atual++;
    palpite = null;
    vendoAlvo = false;
    etapa = 'dica';
  }
  const avaliacao = $derived.by(() => {
    const max = rodadas.length * 4, f = max ? placar / max : 0;
    return f >= 0.75 ? 'Sintonia perfeita!' : f >= 0.55 ? 'Mandaram muito bem.' : f >= 0.35 ? 'Boa partida.' : 'Dá para afinar a sintonia.';
  });
  const ex = $derived(r?.eixos ? r.eixos : null);
</script>

{#snippet escala(alvo: number | Ponto | null, interativo: boolean)}
  {#if tipo === 'termometro'}
    <Termometro esquerda={r.par[0]} direita={r.par[1]} alvo={alvo as number | null} palpite={palpite as number | null} {interativo} aoMudar={(v) => (palpite = v)} />
  {:else}
    <Quadro x={{ menor: ex?.x.menor ?? '', maior: ex?.x.maior ?? '' }} y={{ menor: ex?.y.menor ?? '', maior: ex?.y.maior ?? '' }}
      alvo={alvo as Ponto | null} palpite={palpite as Ponto | null} {interativo} aoMudar={(p) => (palpite = p)} />
  {/if}
{/snippet}

<TelaJogo titulo={NOME} comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={etapa === 'config' ? undefined : () => (etapa = 'config')}>
  <div class="ja-escala-tela">
    {#if etapa === 'config'}
      <PreJogo aoComoJogar={() => (ajuda = true)} aoJogar={comecar}>
        {#snippet pe()}
          <div class="segmentado ja-segmentado-largo" role="group" aria-label="Modo">
            <button type="button" aria-pressed={modo === 'frases'} onclick={() => (modo = 'frases')}>{tipo === 'termometro' ? 'Com frases' : 'Com eixos'}</button>
            <button type="button" aria-pressed={modo === 'livre'} onclick={() => (modo = 'livre')}>Livre</button>
          </div>
          <div class="segmentado ja-segmentado-largo" role="group" aria-label="Rodadas">
            {#each [5, 7, 10] as n (n)}<button type="button" aria-pressed={total === n} onclick={() => (total = n)}>{n} rodadas</button>{/each}
          </div>
          <div class="ja-grupo-linha">
            <span><strong>Jogadores</strong><small>Para o rodízio de quem dá a dica</small></span>
            <div class="ja-contador-botoes">
              <button class="botao botao-icone" type="button" aria-label="Menos jogadores" disabled={jogadores <= 2} onclick={() => jogadores--}><Icone nome="minus" /></button>
              <span class="ja-numero">{jogadores}</span>
              <button class="botao botao-icone" type="button" aria-label="Mais jogadores" disabled={jogadores >= 12} onclick={() => jogadores++}><Icone nome="plus" /></button>
            </div>
          </div>
        {/snippet}
      </PreJogo>
    {:else if etapa === 'fim'}
      <div class="ja-passar">
        <Icone nome="trophy" />
        <p class="ui-subtitulo">{placar} de {rodadas.length * 4} pontos</p>
        <p class="ja-dica">{avaliacao}</p>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={comecar}><Icone nome="refresh" /><span>Jogar de novo</span></button>
        <button class="botao ja-botao-largo" type="button" onclick={() => (etapa = 'config')}><Icone nome="settings" /><span>Mudar opções</span></button>
      </div>
    {:else if r}
      <div class="ja-escala-topo"><span>Rodada {atual + 1} de {rodadas.length}</span><span>Placar do grupo: <strong>{placar}</strong></span></div>
      {#if ex}<p class="ja-dica ja-sem-margem ja-centro-texto">Assunto: {ex.dominio}</p>{/if}
      {#if etapa === 'dica'}
        <p class="ja-escala-instrucao">Jogador {dador} dá a dica. Os outros não olham.</p>
        {@render escala(vendoAlvo ? r.alvo : null, false)}
        <div class="ja-escala-acoes">
          <button class="botao ja-botao-alto ja-botao-largo ja-ver-alvo" type="button"
            onpointerdown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); vendoAlvo = true; vibrar(15); }} onpointerup={() => (vendoAlvo = false)} onpointerleave={() => (vendoAlvo = false)} onpointercancel={() => (vendoAlvo = false)}
            oncontextmenu={(e) => e.preventDefault()} onkeydown={(e) => { if (e.key === ' ' || e.key === 'Enter') vendoAlvo = true; }} onkeyup={() => (vendoAlvo = false)}>
            <Icone nome={vendoAlvo ? 'eye' : 'eye-off'} /><span>{vendoAlvo ? 'Solte para esconder' : 'Segure para ver o alvo'}</span>
          </button>
          <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => { vendoAlvo = false; etapa = 'palpite'; }}><Icone nome="message-circle" /><span>Dei a dica</span></button>
        </div>
      {:else if etapa === 'palpite'}
        <p class="ja-escala-instrucao">{tipo === 'termometro' ? 'Toque na escala onde vocês acham que está o alvo.' : 'Toque no quadro onde vocês acham que está o alvo.'}</p>
        {@render escala(null, true)}
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={palpite === null} onclick={confirmar}><Icone nome="check" /><span>Revelar o alvo</span></button>
      {:else}
        <p class="ja-escala-ganho">{ganho === 0 ? 'Nenhum ponto' : `+${ganho} ${ganho === 1 ? 'ponto' : 'pontos'}`}</p>
        {@render escala(r.alvo, false)}
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={proxima}>
          <Icone nome={atual + 1 >= rodadas.length ? 'trophy' : 'arrow-right'} /><span>{atual + 1 >= rodadas.length ? 'Ver o resultado' : 'Próxima rodada'}</span>
        </button>
      {/if}
    {/if}
  </div>
</TelaJogo>
