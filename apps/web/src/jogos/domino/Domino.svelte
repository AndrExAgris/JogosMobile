<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { aplicarDomino, jogadaDomino, ladoDe, novoDomino, visaoDomino, type AcaoDomino, type EstadoDomino } from '@ja/nucleo-tabuleiro/domino';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { vibrar } from '../../lib/sensacao.ts';
  import { agendar, nivelDoId, opcoesIA, NOMES_NIVEL, type NivelIA } from '../../lib/jogo/ia.ts';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import MesaDomino from './MesaDomino.svelte';

  interface Config { jogadores: number; ia?: NivelIA }
  const s = new Sessao<Config, EstadoDomino>('domino', { semRelogio: true, semEstatisticas: true,
    fim: (_q, e) => (e.vencedor === null ? null : e.vencedor === ladoDe(e, 0) ? 'vitoria' : 'derrota') });
  const OPCOES = opcoesIA('Você contra o computador');
  const COMO = [
    'Dominó com as 28 pedras do duplo-seis; cada um começa com 7. Na primeira mão, sai quem tem a maior carroça (pedra dupla), jogando ela. Nas outras, começa quem ganhou a mão anterior.',
    'Na sua vez, encaixe uma pedra numa das pontas da mesa (o número tem que ser igual). Se a pedra serve nas duas pontas, escolha o lado.',
    'Com 2 ou 3 jogadores, quem não tem pedra que sirva compra do monte até poder jogar; acabou o monte, passa. Com 4, joga-se em duplas (parceiros de frente) e sem monte: quem não tem pedra passa.',
    'Quem bate (fica sem pedras) soma os pontos que sobraram na mão dos adversários. Se ninguém pode jogar (trancou), ganha a mão quem tiver menos pontos na mão. Vence quem chegar a 100.',
    'Contra amigos, jogue pelo Multiplayer: cada um vê as próprias pedras no seu celular.',
  ];
  const FORMATOS = [{ n: 2, t: '1 contra 1' }, { n: 3, t: '3 jogadores' }, { n: 4, t: 'Duplas' }];
  let jogadores = $state(2);
  const e = $derived(s.estado);
  const nomes = $derived(e ? Array.from({ length: e.jogadores }, (_, i) => (i === 0 ? 'Você' : e.duplas && i === 2 ? 'Parceiro' : e.jogadores === 2 ? 'Computador' : `PC ${e.duplas ? (i === 1 ? 1 : 2) : i}`)) : []);
  const vezIA = $derived(!!e && e.vencedor === null && e.vez !== 0 && !s.terminou);

  function comecar(id: string) {
    void salvarPreferencias('domino', { jogadores });
    const ia = nivelDoId(id);
    const t = FORMATOS.find((f) => f.n === jogadores)!.t;
    void s.comecar(`${id}-${jogadores}`, `${OPCOES.find((o) => o.id === id)!.titulo}, ${t}`, () => ({ quebra: { jogadores, ia }, estado: novoDomino(jogadores, sementeNova()) }));
  }
  function agir(assento: number, a: AcaoDomino) {
    if (!e) return;
    const n = aplicarDomino($state.snapshot(e) as EstadoDomino, assento, a);
    if (typeof n === 'string') { if (assento === 0) window.OpenDesign.toast({ texto: n }); return; }
    s.mudar(n, false);
    if (n.numero !== e.numero || n.vencedor !== null) vibrar([20, 40, 20]);
    if (n.vencedor !== null) s.terminarEm(n.vencedor === ladoDe(n, 0) ? 'vitoria' : 'derrota', 1500);
  }
  $effect(() => {
    if (!vezIA || !e || !s.quebra?.ia) return;
    const nivel = s.quebra.ia, quem = e.vez;
    const estado = $state.snapshot(e) as EstadoDomino;
    // Depois de uma mão fechada, uma pausa maior para ler o resultado.
    return agendar(() => agir(quem, jogadaDomino(estado, quem, nivel)), !estado.mesa.length && estado.ultimaMao ? 2200 : 900);
  });
  const tituloFim = $derived(!e || e.vencedor === null ? '' : e.vencedor === ladoDe(e, 0) ? (e.duplas ? 'Vocês venceram!' : 'Você venceu!') : 'O computador venceu');
  const textoFim = $derived(!e || e.vencedor === null ? '' : `${e.duplas ? `${e.pontos[0]} a ${e.pontos[1]}` : e.pontos.map((p, i) => `${nomes[i]} ${p}`).join(', ')}. Nível: ${NOMES_NIVEL[s.quebra!.ia!].toLowerCase()}.`);

  onMount(async () => {
    const j = (await lerPreferencias('domino', { jogadores: 2 })).jogadores;
    jogadores = [2, 3, 4].includes(j) ? j : 2;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Dominó" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} {tituloFim} {textoFim} semRelogio semDesfazer tituloEscolha="Quem joga?">
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Formato">
      {#each FORMATOS as f (f.n)}<button type="button" aria-pressed={jogadores === f.n} onclick={() => (jogadores = f.n)}>{f.t}</button>{/each}
    </div>
  {/snippet}
  {#if e}
    <MesaDomino e={visaoDomino(e, 0)} eu={0} {nomes} ativo={!s.terminou && e.vez === 0 && e.vencedor === null} agir={(a) => agir(0, a)} />
  {/if}
</Casca>
