<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { BONUS_BATER, BONUS_LIMPA, BONUS_SUJA, META, MULTA_MORTO, aplicarCanastra, jogadaCanastra, novaCanastra, visaoCanastra, type AcaoCanastra, type EstadoCanastra, type NivelCanastra } from '@ja/nucleo-cartas/canastra';
  import { sentir } from '../../../lib/jogo/partida.ts';
  import { agendar } from '../../../lib/jogo/ia.ts';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import MesaCanastra from './MesaCanastra.svelte';

  const s = new Sessao<{ nivel: NivelCanastra }, EstadoCanastra>('canastra', { semRelogio: true,
    fim: (_q, e) => (e.vencedor === null ? null : e.vencedor === 0 ? 'vitoria' : 'derrota') });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Computadores distraídos' },
    { id: 'medio', titulo: 'Médio', descricao: 'Jogam pela própria mão' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Não entregam cartas para a sua dupla' },
  ];
  const COMO = [
    `Dois baralhos com os curingas, quatro jogadores em duplas: você e o computador à sua frente contra os outros dois. Cada um recebe 11 cartas e ficam dois mortos de 11 na mesa. A partida vai até ${META.toLocaleString('pt-BR')} pontos.`,
    'Na sua vez, compre uma carta do monte ou leve o lixo inteiro. Depois baixe jogos ou junte cartas aos jogos da sua dupla, e descarte uma carta para passar a vez.',
    'Os jogos são sequências do mesmo naipe com 3 ou mais cartas. O Ás vale antes do 2 ou depois do Rei. O curinga e o 2 valem como qualquer carta, no máximo um por jogo (o 2 no lugar dele, do mesmo naipe, conta como carta normal).',
    `Canastra é um jogo de 7 ou mais cartas: limpa (sem curinga) vale ${BONUS_LIMPA}, suja ${BONUS_SUJA}.`,
    'Quem fica sem cartas pega o morto da dupla (uma vez por dupla) e continua jogando com ele; se ficou sem cartas ao descartar, joga com o morto na próxima vez.',
    `Bate quem fica sem cartas depois de a dupla já ter pego o morto e ter pelo menos uma canastra limpa. Batida vale ${BONUS_BATER}; a dupla que não pegou o morto perde ${MULTA_MORTO}.`,
    'No fim da mão, cada dupla soma os pontos das cartas baixadas e das canastras e desconta as cartas que sobraram na mão. Valores: 3 a 7 valem 5; 8 a Rei, 10; Ás, 15; 2, 10; curinga, 20.',
  ];
  const e = $derived(s.estado);
  const nomes = ['Você', 'PC 1', 'Parceiro', 'PC 2'];

  function comecar(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { nivel: id as NivelCanastra }, estado: novaCanastra(sementeNova()) }));
  }
  function agir(assento: number, a: AcaoCanastra) {
    if (!e) return;
    const n = aplicarCanastra($state.snapshot(e) as EstadoCanastra, assento, a);
    if (typeof n === 'string') { if (assento === 0) window.OpenDesign?.toast({ texto: n }); return; }
    s.mudar(n, a.tipo !== 'comprar');
    if (a.tipo === 'baixar' || a.tipo === 'juntar' || a.tipo === 'descartar') sentir('peca');
    if (n.vencedor !== null) s.terminarEm(n.vencedor === 0 ? 'vitoria' : 'derrota', 600);
  }
  // Vez do computador (com tempo para ler o fim de mão).
  $effect(() => {
    if (!e || e.vencedor !== null || e.vez === 0 || s.terminou || !s.quebra) return;
    const estado = $state.snapshot(e) as EstadoCanastra, quem = e.vez, nivel = s.quebra.nivel;
    return agendar(() => agir(quem, jogadaCanastra(estado, quem, nivel)), estado.ultimaMao ? 3000 : estado.fase === 'comprar' ? 650 : 550);
  });

  onMount(async () => { await s.carregar(); });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Canastra" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} tituloEscolha="Computador" semDesfazer semRelogio
  tituloFim={s.terminou === 'vitoria' ? 'Sua dupla venceu!' : 'A outra dupla venceu'}
  textoFim={e ? `Placar: nós ${e.placar[0]}, eles ${e.placar[1]}.` : ''}>
  {#if e}
    <MesaCanastra e={visaoCanastra(e, 0)} eu={0} {nomes} ativo={!s.terminou} agir={(a) => agir(0, a)} />
  {/if}
</Casca>
