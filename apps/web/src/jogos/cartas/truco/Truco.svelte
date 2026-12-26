<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { VARIANTES, aplicarTruco, jogadaTruco, novoTruco, timeDe, visaoTruco, vezTruco, type AcaoTruco, type EstadoTruco, type VarianteTruco } from '@ja/nucleo-cartas/truco';
  import { lerPreferencias, salvarPreferencias } from '../../../lib/jogo/partida.ts';
  import { sentir } from '../../../lib/sensacao.ts';
  import { agendar, nivelDoId, opcoesIA, NOMES_NIVEL, type NivelIA } from '../../../lib/jogo/ia.ts';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import MesaTruco from './MesaTruco.svelte';

  interface Config { jogadores: 2 | 4; ia?: NivelIA; variante?: VarianteTruco }
  const s = new Sessao<Config, EstadoTruco>('truco', { semRelogio: true, semEstatisticas: true,
    fim: (q, e) => (e.vencedor === null ? null : q.ia && e.vencedor !== 0 ? 'derrota' : 'vitoria') });
  const OPCOES = [
    ...opcoesIA('Você contra o computador'),
  ];
  const COMO = [
    'Há três variantes, à escolha antes de jogar: paulista, mineiro e gaudério. Em todas o baralho é o espanhol de 40 cartas (sem 8 e 9), cada um recebe três cartas e a mão é melhor de três rodadas: em cada uma, cada um joga uma carta e a mais forte leva. Em 2 contra 2, os parceiros ficam um de frente para o outro.',
    'Paulista: uma carta fica virada no meio, a vira. A manilha é a carta seguinte à vira, na ordem 4, 5, 6, 7, 10, 11, 12, Ás, 2, 3 (depois do 3 volta ao 4). As manilhas são as mais fortes, por naipe: paus, copas, espadas e ouros. As outras valem pela mesma ordem, e cartas iguais de times diferentes empatam.',
    'Empatou a primeira, leva quem vencer a segunda; venceu a primeira e empatou a segunda, leva quem venceu a primeira.',
    'Carta coberta (paulista e mineiro): da segunda rodada em diante, toque em Cobrir antes de escolher a carta para jogá-la virada para baixo. Ela não vale nada (perde para qualquer carta aberta), mas ninguém fica sabendo qual era.',
    'Pontos do paulista: a mão vale 1. Na sua vez, peça Truco (3 pontos); o outro aceita, corre (você marca o valor anterior) ou aumenta para Seis, depois Nove e Doze.',
    'Mão de onze: com 11 pontos, o time vê as cartas e decide se joga (vale 3, sem truco) ou corre (o outro marca 1). Vence quem chegar a 12.',
    'Mineiro: não há vira. As manilhas são sempre as mesmas, da mais forte para a mais fraca: 4 de paus, 7 de copas, Ás de espadas e 7 de ouros. A mão vale 2; Truco vale 4, Seis vale 6, Dez vale 10 e Doze vale 12.',
    'Mão de dez, no mineiro: com 10 pontos, o time vê as cartas e decide se joga (vale 4, sem truco) ou corre (o outro marca 2). Com os dois em 10 é mão de ferro: todos jogam sem ver as próprias cartas. Vence quem chegar a 12.',
    'Gaudério: da mais forte para a mais fraca, Ás de espadas, Ás de paus, 7 de espadas, 7 de ouros, os 3, os 2, os outros Ases, 12, 11, 10, os outros 7, 6, 5 e 4. A mão vale 1; Truco vale 2, Retruco 3 e Vale quatro 4. Empatadas as três rodadas, leva quem é o mão (quem começou). A partida vai a 24.',
    'Envido, no gaudério: antes de jogar a primeira carta, dá para apostar em quem tem mais pontos. Duas cartas do mesmo naipe valem 20 mais a soma delas (10, 11 e 12 valem zero); sem par de naipe, vale a maior carta. Envido vale 2, Real envido 3 e Falta envido o que falta para quem está na frente terminar a partida. No 1 contra 1 a Falta envido vale 6, e a aposta do envido não passa disso. Dá para aumentar; quem não quer entrega 1 ou o que já estava apostado. No empate ganha o mão. O envido se resolve antes de responder ao truco.',
    'Flor, no gaudério: três cartas do mesmo naipe, cantada antes da sua primeira carta. Vale 3 e anula o envido. O outro responde: É boa (não tem flor), Tenho flor (6 para a maior, somando 20 mais as três cartas), Me achico (você marca 4), Contraflor (6 se aceita, 4 se não) ou Contraflor e o resto. Se ele só disser que também tem flor, quem cantou primeiro ainda pode aumentar.',
    'Contraflor e o resto vale 6 no 1 contra 1. Em 2 contra 2, vale 3 por flor mais o que falta para quem está na frente terminar a partida.',
    'Peço flor, no gaudério: dá para esconder a flor, dizendo É boa ou jogando a primeira carta sem cantar. Se você tem flor e desconfia que o outro escondeu a dele, peça flor: no fim da mão, se ele escondeu, você marca 3 e mais os pontos do truco, mesmo que ele tenha ganho a mão. Se ele não tinha, ele marca 1.',
    'Ir ao baralho, no gaudério, é desistir da mão: o outro marca o valor dela. Se você ainda não jogou nenhuma carta e ninguém cantou, ele marca mais 1, ou mais 3 se tem flor.',
  ];
  let duplas = $state(false);
  let variante = $state<VarianteTruco>('paulista');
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
    void salvarPreferencias('truco', { duplas, variante });
    const v = variante;
    vendo = null;
    const titulo = `${OPCOES.find((o) => o.id === id)!.titulo}, ${duplas ? '2 contra 2' : '1 contra 1'}, ${VARIANTES[v].nome.toLowerCase()}`;
    void s.comecar(`${id}-${jogadores}${v === 'paulista' ? '' : `-${v}`}`, titulo, () => ({ quebra: { jogadores, ia, variante: v }, estado: novoTruco(jogadores, sementeNova(), v) }));
  }
  function agir(assento: number, a: AcaoTruco) {
    if (!e) return;
    const n = aplicarTruco($state.snapshot(e) as EstadoTruco, assento, a);
    if (typeof n === 'string') return;
    s.mudar(n, false);
    if (a.tipo === 'truco' || a.tipo === 'aumentar' || a.tipo === 'canto') sentir('vez');
    if (n.vencedor !== null) {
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
    const p = await lerPreferencias('truco', { duplas: false, variante: 'paulista' as VarianteTruco });
    duplas = p.duplas;
    if (p.variante in VARIANTES) variante = p.variante;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Truco" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} {tituloFim} {textoFim} semRelogio semDesfazer tituloEscolha="Quem joga?">
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Variante">
      {#each Object.entries(VARIANTES) as [id, v] (id)}<button type="button" aria-pressed={variante === id} onclick={() => (variante = id as VarianteTruco)}>{v.nome}</button>{/each}
    </div>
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
