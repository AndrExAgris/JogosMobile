<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { aplicarMahjong, jogadaMahjong, novoMahjong, vezMahjong, visaoMahjong, type AcaoMahjong, type EstadoMahjong } from '@ja/nucleo-cartas/mahjong';
  import { agendar, nivelDoId, opcoesIA, NOMES_NIVEL, type NivelIA } from '../../../lib/jogo/ia.ts';
  import { sentir, vibrar } from '../../../lib/sensacao.ts';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import MesaMahjong from './MesaMahjong.svelte';

  const s = new Sessao<{ ia?: NivelIA }, EstadoMahjong>('mahjong', { semRelogio: true, semEstatisticas: true,
    fim: (_q, e) => (!e.vencedores ? null : e.vencedores.includes(0) ? 'vitoria' : 'derrota') });
  const OPCOES = opcoesIA('Você contra três computadores');
  const COMO = [
    'Cada um tem 13 peças. Na sua vez, você compra uma (o app faz isso) e descarta uma: toque numa peça para escolher e toque de novo para descartar. Flores e estações vão para o lado e você compra outra.',
    'Feche a mão com 4 grupos e um par. Grupo é uma trinca de peças iguais (pung) ou uma sequência de três do mesmo naipe (chow): caracteres, círculos ou bambus. Ventos e dragões só formam trincas.',
    'Quando alguém descarta, você pode pegar a peça: para fechar a mão (Mahjong!), para um pung (se tiver duas iguais) e, se for o próximo a jogar, para um chow. O grupo fica exposto e você descarta em seguida.',
    'Pontos de quem fecha: Mahjong 1, mão fechada 1, comprou a própria peça 1, só pungs 3, só sequências 1, um naipe e honras 3, um naipe só 6, só honras 8, cada pung de dragão 1, pung do seu vento 1, pung do vento leste 1, cada flor ou estação sua 1 (a do seu vento) e sem flores 1.',
    'A partida tem 4 mãos; cada um é o leste (quem começa) uma vez. Vence quem somar mais pontos. Kong (quadra) não entra nesta versão.',
    'Contra amigos, jogue pelo Multiplayer: de 2 a 4 pessoas, e o computador fica com os lugares vazios.',
  ];
  const NOMES = ['Você', 'PC 1', 'PC 2', 'PC 3'];
  const e = $derived(s.estado);
  /** Computadores que precisam decidir agora (a pessoa é o lugar 0). */
  const vezPC = $derived(e && !e.vencedores && !s.terminou ? vezMahjong(e).filter((j) => j !== 0) : []);
  const vezMinha = $derived(!!e && !e.vencedores && !s.terminou && vezMahjong(e).includes(0));

  function comecar(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { ia: nivelDoId(id) }, estado: novoMahjong(sementeNova()) }));
  }
  function agir(j: number, a: AcaoMahjong) {
    if (!e) return;
    const n = aplicarMahjong($state.snapshot(e) as EstadoMahjong, -1, { ...a, assento: j });
    if (typeof n === 'string') { if (j === 0) window.OpenDesign.toast({ texto: n }); return; }
    s.mudar(n, false);
    if (n.numero !== e.numero || n.vencedores) vibrar([20, 40, 20]);
    if (n.vencedores) s.terminarEm(n.vencedores.includes(0) ? 'vitoria' : 'derrota', 1800);
  }
  $effect(() => {
    // Com a pessoa ainda decidindo (pegar ou não o descarte), os computadores esperam.
    if (!e || !vezPC.length || !s.quebra?.ia || vezMinha) return;
    const j = vezPC[0], nivel = s.quebra.ia;
    const estado = $state.snapshot(e) as EstadoMahjong;
    const nova = estado.ultimaMao && estado.descartes.every((d) => !d.length) && estado.expostos.every((g) => !g.length);
    return agendar(() => agir(j, jogadaMahjong(estado, j, nivel)), nova ? 2600 : estado.fase === 'reivindicar' ? 350 : 800);
  });
  // Um descarte serve para você: um toque, porque a mesa espera a sua decisão. (Em rede, a tela da partida já avisa.)
  const devoDecidir = $derived(vezMinha && e?.fase === 'reivindicar');
  $effect(() => { if (devoDecidir) sentir('vez'); });
  const tituloFim = $derived(!e?.vencedores ? '' : e.vencedores.includes(0) ? (e.vencedores.length > 1 ? 'Empate na liderança!' : 'Você venceu!') : `${NOMES[e.vencedores[0]]} venceu`);
  const textoFim = $derived(!e?.vencedores ? '' : `${e.pontos.map((p, j) => `${NOMES[j]} ${p}`).join(', ')}. Nível: ${NOMES_NIVEL[s.quebra!.ia!].toLowerCase()}.`);

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Mahjong" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} {tituloFim} {textoFim} semRelogio semDesfazer tituloEscolha="Quem joga?">
  {#if e}
    <MesaMahjong e={visaoMahjong(e, 0)} eu={0} nomes={NOMES} ativo={vezMinha} agir={(a) => agir(0, a)} />
  {/if}
</Casca>
