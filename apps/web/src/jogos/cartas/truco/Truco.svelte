<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { aplicarTruco, jogadaTruco, novoTruco, timeDe, visaoTruco, vezTruco, type AcaoTruco, type EstadoTruco } from '@ja/nucleo-cartas/truco';
  import { lerPreferencias, salvarPreferencias } from '../../../lib/jogo/partida.ts';
  import { vibrar } from '../../../lib/sensacao.ts';
  import { agendar, nivelDoId, opcoesIA, NOMES_NIVEL, type NivelIA } from '../../../lib/jogo/ia.ts';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import MesaTruco from './MesaTruco.svelte';

  interface Config { jogadores: 2 | 4; ia?: NivelIA }
  const s = new Sessao<Config, EstadoTruco>('truco', { semRelogio: true, semEstatisticas: true,
    fim: (q, e) => (e.vencedor === null ? null : q.ia && e.vencedor !== 0 ? 'derrota' : 'vitoria') });
  const OPCOES = [
    ...opcoesIA('Você contra o computador'),
  ];
  const COMO = [
    'Truco paulista com o baralho espanhol de 40 cartas (sem 8 e 9). Cada um recebe três cartas e uma carta fica virada no meio: a vira.',
    'A manilha é a carta seguinte à vira, na ordem 4, 5, 6, 7, 10, 11, 12, Ás, 2, 3 (depois do 3 volta ao 4). As manilhas são as mais fortes, por naipe: paus, copas, espadas e ouros. As outras valem pela mesma ordem, e cartas iguais de times diferentes empatam.',
    'A mão é melhor de três rodadas: em cada uma, cada um joga uma carta e a mais forte leva. Empatou a primeira, leva quem vencer a segunda; venceu a primeira e empatou a segunda, leva quem venceu a primeira.',
    'Carta coberta: da segunda rodada em diante, toque em Cobrir antes de escolher a carta para jogá-la virada para baixo. Ela não vale nada (perde para qualquer carta aberta), mas ninguém fica sabendo qual era.',
    'A mão vale 1 ponto. Na sua vez, peça Truco (3 pontos); o outro aceita, corre (você marca o valor anterior) ou aumenta para Seis, depois Nove e Doze.',
    'Mão de onze: com 11 pontos, o time vê as cartas e decide se joga (vale 3, sem truco) ou corre (o outro marca 1). Vence quem chegar a 12.',
    'Em 2 contra 2, os parceiros ficam um de frente para o outro.',
  ];
  let duplas = $state(false);
  const contraIA = $derived(!!s.quebra?.ia);
  const e = $derived(s.estado);
  const vez = $derived(e ? vezTruco(e) : null);
  /** Quem joga no aparelho: contra o computador só o assento 0 (e o parceiro é do computador). */
  const humano = (a: number) => !contraIA || a === 0;
  const vezIA = $derived(!!e && vez !== null && !humano(vez) && !s.terminou);
  /** Passando o aparelho: o último assento que confirmou ver as cartas. */
  let vendo = $state<number | null>(null);
  const eu = $derived(contraIA ? 0 : vez ?? 0);
  const escondida = $derived(!contraIA && vendo !== vez);
  const nomes = $derived(e ? Array.from({ length: e.jogadores }, (_, i) => (contraIA ? (i === 0 ? 'Você' : e.jogadores === 2 ? 'Computador' : i === 2 ? 'Parceiro' : `PC ${i === 1 ? 1 : 2}`) : `Jogador ${i + 1}`)) : []);

  function comecar(id: string) {
    const ia = nivelDoId(id);
    const jogadores = duplas ? 4 : 2;
    void salvarPreferencias('truco', { duplas });
    vendo = null;
    const titulo = `${OPCOES.find((o) => o.id === id)!.titulo}, ${duplas ? '2 contra 2' : '1 contra 1'}`;
    void s.comecar(`${id}-${jogadores}`, titulo, () => ({ quebra: { jogadores, ia }, estado: novoTruco(jogadores, sementeNova()) }));
  }
  function agir(assento: number, a: AcaoTruco) {
    if (!e) return;
    const n = aplicarTruco($state.snapshot(e) as EstadoTruco, assento, a);
    if (typeof n === 'string') return;
    s.mudar(n, false);
    if (a.tipo === 'truco' || a.tipo === 'aumentar') vibrar([20, 40, 20]);
    if (n.vencedor !== null) {
      vibrar(n.vencedor === timeDe(0) ? [20, 40, 20] : 40);
      s.terminarEm(contraIA && n.vencedor !== 0 ? 'derrota' : 'vitoria', 1500);
    }
  }
  $effect(() => {
    if (!vezIA || !e || vez === null || !s.quebra?.ia) return;
    const nivel = s.quebra.ia, quem = vez;
    const estado = $state.snapshot(e) as EstadoTruco;
    return agendar(() => agir(quem, jogadaTruco(estado, quem, nivel, Math.random())), estado.mesa.length === 0 && estado.rodadas.length === 0 && !estado.pedido ? 1400 : 1000);
  });
  const textoFim = $derived.by(() => {
    if (!e || e.vencedor === null) return '';
    const placar = `${e.pontos[0]} a ${e.pontos[1]}`;
    return contraIA ? `${placar}. Nível: ${NOMES_NIVEL[s.quebra!.ia!].toLowerCase()}.` : `${placar}.`;
  });
  const tituloFim = $derived(!e || e.vencedor === null ? '' : contraIA ? (e.vencedor === 0 ? (e.jogadores === 4 ? 'Vocês venceram!' : 'Você venceu!') : 'O computador venceu') : e.jogadores === 4 ? `Dupla ${e.vencedor === 0 ? '1 e 3' : '2 e 4'} venceu!` : `Jogador ${e.vencedor + 1} venceu!`);

  onMount(async () => {
    duplas = (await lerPreferencias('truco', { duplas: false })).duplas;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Truco" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} {tituloFim} {textoFim} semRelogio semDesfazer tituloEscolha="Quem joga?">
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Formato">
      <button type="button" aria-pressed={!duplas} onclick={() => (duplas = false)}>1 contra 1</button>
      <button type="button" aria-pressed={duplas} onclick={() => (duplas = true)}>2 contra 2</button>
    </div>
  {/snippet}
  {#if e && s.quebra}
    {#if !contraIA && escondida && vez !== null && e.vencedor === null}
      <div class="ja-passar">
        <Icone nome="cards" />
        <p class="ui-subtitulo">Vez do Jogador {vez + 1}</p>
        <p class="ja-dica">{e.jogadores === 4 ? `Dupla ${timeDe(vez) === 0 ? '1 e 3' : '2 e 4'}. ` : ''}Passe o aparelho; os outros não podem olhar.</p>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => (vendo = vez)}><Icone nome="eye" /><span>Ver minhas cartas</span></button>
      </div>
    {:else}
      <MesaTruco e={visaoTruco(e, eu)} {eu} {nomes} ativo={!vezIA && !s.terminou} agir={(a) => agir(eu, a)} />
    {/if}
  {/if}
</Casca>
