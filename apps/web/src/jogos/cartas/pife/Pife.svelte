<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { VITORIAS_PARTIDA, aplicarPife, jogadaPife, novoPife, visaoPife, type AcaoPife, type EstadoPife, type NivelPife } from '@ja/nucleo-cartas/pife';
  import { lerPreferencias, salvarPreferencias } from '../../../lib/jogo/partida.ts';
  import { sentir } from '../../../lib/sensacao.ts';
  import { agendar } from '../../../lib/jogo/ia.ts';
  import Casca from '../../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../../lib/jogo/sessao.svelte.ts';
  import MesaPife from './MesaPife.svelte';

  const s = new Sessao<{ nivel: NivelPife; jogadores: number }, EstadoPife>('pife', { semRelogio: true,
    fim: (_q, e) => (e.vencedor === null ? null : e.vencedor === 0 ? 'vitoria' : 'derrota') });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Computador distraído' },
    { id: 'medio', titulo: 'Médio', descricao: 'Computador atento à própria mão' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Conta as cartas que já saíram' },
  ];
  const COMO = [
    `Pife com dois baralhos sem curinga. Cada um recebe 9 cartas; ganha a partida quem bater ${VITORIAS_PARTIDA} vezes.`,
    'Na sua vez, compre uma carta: do monte (virada) ou a de cima do lixo. Depois descarte uma carta no lixo (não pode ser a que acabou de pegar do lixo).',
    'Bate quem, depois de descartar, fica com três jogos de três cartas: trinca (mesmo valor, três naipes diferentes) ou sequência (três seguidas do mesmo naipe; o Ás vale antes do 2 ou depois do Rei).',
    'Os jogos já formados na sua mão ficam marcados com uma faixa colorida embaixo das cartas.',
  ];
  let computadores = $state(1);
  const e = $derived(s.estado);
  const nomes = $derived(e ? Array.from({ length: e.jogadores }, (_, i) => (i === 0 ? 'Você' : e.jogadores === 2 ? 'Computador' : `PC ${i}`)) : []);

  function comecar(id: string) {
    void salvarPreferencias('pife', { computadores });
    const titulo = `${OPCOES.find((o) => o.id === id)!.titulo}, ${computadores} ${computadores === 1 ? 'computador' : 'computadores'}`;
    void s.comecar(`${id}-${computadores}`, titulo, () => ({ quebra: { nivel: id as NivelPife, jogadores: computadores + 1 }, estado: novoPife(computadores + 1, sementeNova()) }));
  }
  function agir(assento: number, a: AcaoPife) {
    if (!e) return;
    const antes = e.placar[0];
    const n = aplicarPife($state.snapshot(e) as EstadoPife, assento, a);
    if (typeof n === 'string') { window.OpenDesign?.toast({ texto: n }); return; }
    s.mudar(n, false);
    if (a.tipo === 'descartar') sentir('peca');
    // No fim da partida, o som é o da tela de fim.
    if (n.batida && n.vencedor === null) sentir(n.batida.assento === 0 && n.placar[0] > antes ? 'acerto' : 'erro');
    if (n.vencedor !== null) s.terminarEm(n.vencedor === 0 ? 'vitoria' : 'derrota', 1800);
  }
  // Vez do computador (com mais tempo depois de uma batida, para dar para ver os jogos).
  $effect(() => {
    if (!e || e.vencedor !== null || e.vez === 0 || s.terminou || !s.quebra) return;
    const estado = $state.snapshot(e) as EstadoPife, quem = e.vez, nivel = s.quebra.nivel;
    return agendar(() => agir(quem, jogadaPife(estado, quem, nivel)), estado.batida ? 2600 : estado.comprou ? 700 : 900);
  });

  onMount(async () => {
    computadores = (await lerPreferencias('pife', { computadores: 1 })).computadores;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Pife" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} tituloEscolha="Computador" semDesfazer semRelogio
  tituloFim={s.terminou === 'vitoria' ? 'Você venceu!' : 'O computador venceu'}
  textoFim={e ? `Batidas: ${e.placar.map((p, i) => `${nomes[i]} ${p}`).join(', ')}.` : ''}>
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Adversários">
      {#each [1, 2, 3] as n (n)}<button type="button" aria-pressed={computadores === n} onclick={() => (computadores = n)}>{n} {n === 1 ? 'computador' : 'computadores'}</button>{/each}
    </div>
  {/snippet}
  {#if e}
    <MesaPife e={visaoPife(e, 0)} eu={0} {nomes} ativo={!s.terminou} agir={(a) => agir(0, a)} />
  {/if}
</Casca>
