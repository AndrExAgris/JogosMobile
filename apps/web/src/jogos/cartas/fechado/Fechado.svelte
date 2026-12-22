<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { aplicarFechado, jogadaFechado, novoFechado, visaoFechado, type AcaoFechado, type EstadoFechado } from '@ja/nucleo-cartas/poquer-fechado';
  import { lerPreferencias, salvarPreferencias } from '../../../lib/jogo/partida.ts';
  import { vibrar } from '../../../lib/sensacao.ts';
  import { agendar, nivelDoId, opcoesIA, NOMES_NIVEL, type NivelIA } from '../../../lib/jogo/ia.ts';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import MesaFechado from './MesaFechado.svelte';

  interface Config { jogadores: number; ia?: NivelIA }
  const s = new Sessao<Config, EstadoFechado>('poquer-fechado', { semRelogio: true, semEstatisticas: true,
    fim: (q, e) => (q.ia && e.fora[0] && e.vencedor === null ? 'derrota' : e.vencedor === null ? null : q.ia && e.vencedor !== 0 ? 'derrota' : 'vitoria') });
  const OPCOES = [
    ...opcoesIA('Você contra o computador'),
  ];
  const COMO = [
    'Pôquer de cinco cartas fechadas, sem limite. Cada um começa com 1.000 fichas; vence quem ficar com todas.',
    'Antes das cartas, os dois depois do botão (B) põem os blinds de 10 e 20. Cada um recebe cinco cartas fechadas e há uma rodada de apostas: Largar (desiste da mão), Passar (sem aposta para pagar), Pagar, ou Apostar e Aumentar (pelo menos o último aumento; Tudo põe todas as fichas).',
    'Depois vem a troca: cada um, na ordem, descarta até 3 cartas e recebe outras do monte. Quem fica com um Ás na mão pode trocar 4. Ficar com a mão também vale (e mostra força).',
    'Segunda rodada de apostas e, se sobrar mais de um, todos mostram: ganha a melhor mão de cinco.',
    'Da menor para a maior: carta alta, um par, dois pares, trinca, sequência, flush (cinco do mesmo naipe), full house (trinca e par), quadra, straight flush (sequência do mesmo naipe) e royal flush (do 10 ao Ás do mesmo naipe).',
  ];
  let adversarios = $state(3);
  const contraIA = $derived(!!s.quebra?.ia);
  const e = $derived(s.estado);
  const humano = (a: number) => !contraIA || a === 0;
  const vezIA = $derived(!!e && e.vencedor === null && e.vez >= 0 && !humano(e.vez) && !s.terminou);
  let vendo = $state<number | null>(null);
  const eu = $derived(contraIA ? 0 : e?.vez ?? 0);
  const escondida = $derived(!contraIA && !!e && e.vencedor === null && vendo !== e.vez);
  const nomes = $derived(e ? Array.from({ length: e.jogadores }, (_, i) => (contraIA ? (i === 0 ? 'Você' : `PC ${i}`) : `Jogador ${i + 1}`)) : []);

  function comecar(id: string) {
    const ia = nivelDoId(id);
    const jogadores = ia ? adversarios + 1 : Number(id);
    void salvarPreferencias('poquer-fechado', { adversarios });
    vendo = null;
    const titulo = ia ? `${OPCOES.find((o) => o.id === id)!.titulo}, ${adversarios} ${adversarios === 1 ? 'adversário' : 'adversários'}` : `${jogadores} jogadores`;
    void s.comecar(ia ? `${id}-${adversarios}` : id, titulo, () => ({ quebra: { jogadores, ia }, estado: novoFechado(jogadores, sementeNova()) }));
  }
  function agir(assento: number, a: AcaoFechado) {
    if (!e) return;
    const n = aplicarFechado($state.snapshot(e) as EstadoFechado, assento, a);
    if (typeof n === 'string') return;
    s.mudar(n, false);
    if (contraIA && n.fora[0] && n.vencedor === null) { vibrar(40); s.terminarEm('derrota', 1500); return; }
    if (n.vencedor !== null) s.terminarEm(contraIA && n.vencedor !== 0 ? 'derrota' : 'vitoria', 1500);
  }
  $effect(() => {
    if (!vezIA || !e || !s.quebra?.ia) return;
    const nivel = s.quebra.ia, quem = e.vez;
    const estado = $state.snapshot(e) as EstadoFechado;
    return agendar(() => agir(quem, jogadaFechado(estado, quem, nivel, Math.random)), estado.ultima === null ? 1600 : 900);
  });
  const tituloFim = $derived(!e ? '' : contraIA ? (e.vencedor === 0 ? 'Você ficou com todas as fichas!' : 'Suas fichas acabaram') : e.vencedor !== null ? `Jogador ${e.vencedor + 1} venceu!` : '');
  const textoFim = $derived(contraIA && s.quebra?.ia ? `Nível: ${NOMES_NIVEL[s.quebra.ia].toLowerCase()}, mão ${(e?.numero ?? 0) + 1}.` : '');

  onMount(async () => {
    adversarios = (await lerPreferencias('poquer-fechado', { adversarios: 3 })).adversarios;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Pôquer Fechado" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} {tituloFim} {textoFim} semRelogio semDesfazer tituloEscolha="Quem joga?">
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Adversários do computador">
      {#each [1, 2, 3, 5] as n (n)}<button type="button" aria-pressed={adversarios === n} onclick={() => (adversarios = n)}>{n} {n === 1 ? 'computador' : 'computadores'}</button>{/each}
    </div>
  {/snippet}
  {#if e && s.quebra}
    {#if escondida}
      <div class="ja-passar">
        <Icone nome="cards" />
        <p class="ui-subtitulo">Vez do Jogador {e.vez + 1}</p>
        <p class="ja-dica">Passe o aparelho; os outros não podem olhar.</p>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => (vendo = e.vez)}><Icone nome="eye" /><span>Ver minhas cartas</span></button>
      </div>
    {:else}
      <MesaFechado e={visaoFechado(e, eu)} {eu} {nomes} ativo={!vezIA && !s.terminou} agir={(a) => agir(eu, a)} />
    {/if}
  {/if}
</Casca>
