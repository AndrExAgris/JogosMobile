<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { CHEGADA, moverLudo, movimentosLudo, novoLudo, rolar, type EstadoLudo } from '@ja/nucleo-tabuleiro/ludo';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { sentir } from '../../lib/sensacao.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { iaLudo } from '@ja/nucleo-tabuleiro/ia';
  import { agendar, nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import TabuleiroLudo from './TabuleiroLudo.svelte';

  const s = new Sessao<{ jogadores: number; ia?: NivelIA }, EstadoLudo>('ludo', { semRelogio: true, semEstatisticas: true });
  const OPCOES = [
    ...opcoesIA('Você com o laranja'),
    ...[2, 3, 4].map((n) => ({ id: String(n), titulo: `${n} jogadores`, descricao: 'No mesmo aparelho, com o celular deitado na mesa' })),
  ];
  /** Contra o computador: quantos adversários. */
  let adversarios = $state(1);
  const ia = $derived(s.quebra?.ia);
  const nomes = $derived(s.estado ? s.estado.cores.map((c, k) => (ia ? (k === 0 ? 'Você' : `PC ${k}`) : NOMES_COR[c])) : []);
  const vezIA = $derived(!!ia && !!s.estado && s.estado.vez !== 0 && s.estado.vencedor === null && !s.terminou);
  function comecar(id: string) {
    const nivel = nivelDoId(id);
    const n = nivel ? adversarios + 1 : Number(id);
    void salvarPreferencias('ludo', { adversarios });
    const titulo = nivel ? `${OPCOES.find((o) => o.id === id)!.titulo}, ${adversarios} ${adversarios === 1 ? 'adversário' : 'adversários'}` : `${n} jogadores`;
    void s.comecar(`${id}-${n}`, titulo, () => ({ quebra: { jogadores: n, ia: nivel }, estado: novoLudo(n) }));
  }
  $effect(() => {
    const e = s.estado;
    if (!vezIA || !e || !ia) return;
    if (e.dado === null) return agendar(() => lancar(true), 800);
    return agendar(() => mover(iaLudo($state.snapshot(e) as EstadoLudo, ia), true), 700);
  });
  const NOMES_COR = ['Laranja', 'Teal', 'Roxo', 'Lima'];
  const COMO = [
    'Cada jogador tem 4 peões na base. Tire 6 no dado para pôr um peão na saída.',
    'Dê a volta no tabuleiro e entre na reta da sua cor até o centro, com o número exato. Cair sobre um peão sozinho do outro (fora das casas com estrela e das saídas) manda ele de volta à base.',
    'Tirar 6 dá outra jogada (três seis seguidos perdem a vez). Vence quem levar os 4 peões ao centro primeiro.',
    'Sem o computador, o celular fica deitado na mesa: quem tem a base em cima senta do lado de cima, e cada um lança o dado no seu lado da tela.',
  ];

  const movs = $derived(s.estado ? new Set(movimentosLudo(s.estado)) : new Set<number>());
  const corVez = $derived(s.estado ? s.estado.cores[s.estado.vez] : 0);

  function lancar(doComputador = false) {
    if (!s.estado || s.terminou || s.estado.dado !== null || (vezIA && !doComputador)) return;
    const v = 1 + Math.floor(Math.random() * 6);
    const n = rolar(s.estado, v);
    sentir('toque');
    s.mudar(n);
    if (n.dado === null && !doComputador) window.OpenDesign.toast({ texto: `${ia ? '' : `${NOMES_COR[corVez]}: `}saiu ${v}${n.vez !== s.estado.vez || v !== 6 ? ', sem movimento. A vez passa.' : '.'}`.replace(/^s/, 'S') });
  }
  function mover(k: number, doComputador = false) {
    if (!s.estado || !movs.has(k) || (vezIA && !doComputador)) return;
    const n = moverLudo(s.estado, k);
    // Peça do outro mandada de volta soa como acerto; a própria, como erro.
    const voltou = n.peoes.findIndex((l, j) => l.some((v, i) => v < s.estado!.peoes[j][i]));
    if (n.vencedor === null) sentir(voltou < 0 ? 'peca' : ia && voltou === n.cores[0] ? 'erro' : 'acerto');
    s.mudar(n);
    if (n.vencedor !== null) void s.terminar(ia && n.vencedor !== n.cores[0] ? 'derrota' : 'vitoria');
  }
  onMount(async () => {
    const a = (await lerPreferencias('ludo', { adversarios: 1 })).adversarios;
    adversarios = [1, 2, 3].includes(a) ? a : 1;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Ludo" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} semDesfazer
  tituloFim={s.estado?.vencedor != null ? (ia ? (s.estado.vencedor === s.estado.cores[0] ? 'Você venceu!' : `${nomes[s.estado.cores.indexOf(s.estado.vencedor)]} venceu`) : `${NOMES_COR[s.estado.vencedor]} venceu!`) : ''} textoFim="" semRelogio tituloEscolha="Quem joga?">
  {#snippet antesDaEscolha(op: string)}
    {#if op.startsWith('ia-')}
      <div class="segmentado ja-segmentado-largo" role="group" aria-label="Adversários do computador">
        {#each [1, 2, 3] as n (n)}<button type="button" aria-pressed={adversarios === n} onclick={() => (adversarios = n)}>Contra {n} PC</button>{/each}
      </div>
    {/if}
  {/snippet}
  {#if s.estado}
    {const e = $derived(s.estado)}
    {#snippet lancador()}
      <div class="ja-ur-dados">
        {#if e.dado !== null}<span class="ja-ur-dado ja-dado-grande">{e.dado}</span>{/if}
        <button class="botao botao-primario" type="button" disabled={e.dado !== null || !!s.terminou || vezIA} onclick={() => lancar()}><Icone nome="dice" /><span>{vezIA ? `Vez de ${nomes[e.vez]}` : e.dado !== null ? `${ia ? 'Você' : NOMES_COR[corVez]}: toque num peão` : `${ia ? 'Você' : NOMES_COR[corVez]}: lançar o dado`}</span></button>
      </div>
    {/snippet}
    <!-- Sem o computador: mesa; em cima, quem tem a base em cima (laranja e teal). -->
    <Mesa ativa={!ia} {nomes} vez={s.terminou ? -1 : e.vez} pensando={vezIA} pontos={e.cores.map((c) => `${e.peoes[c].filter((p) => p === CHEGADA).length}/4`)}
      emCima={[0, 1].map((c) => e.cores.indexOf(c)).filter((k) => k >= 0)} embaixo={[3, 2].map((c) => e.cores.indexOf(c)).filter((k) => k >= 0)}
      cores={e.cores.map((c) => `ja-cor-${c}`)} aoDesfazer={ia ? undefined : () => s.desfazer()} podeDesfazer={s.podeDesfazer && !s.terminou}>
      {#snippet acoes()}{#if !s.terminou}{@render lancador()}{/if}{/snippet}
      <div class="ja-centro">
        <TabuleiroLudo {e} movs={vezIA ? new Set() : movs} aoMover={s.terminou || vezIA ? undefined : (k) => mover(k)} nomesCor={NOMES_COR} />
      </div>
      {#if ia}{@render lancador()}{/if}
    </Mesa>
  {/if}
</Casca>
