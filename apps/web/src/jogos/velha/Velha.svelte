<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { jogarVelha, novaVelha, type EstadoVelha, type ModoVelha } from '@ja/nucleo-tabuleiro/velha';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { usarComputador } from '../../lib/jogo/computador.svelte.ts';
  import { nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import TabuleiroVelha from './TabuleiroVelha.svelte';

  const s = new Sessao<{ modo: string; ia?: NivelIA }, EstadoVelha>('velha', { semRelogio: true, semEstatisticas: true });
  const COMO = [
    'Clássico: cada um, na sua vez, marca uma casa (X começa). Vence quem fizer três em linha, na horizontal, na vertical ou na diagonal. Tudo cheio sem linha: deu velha (empate).',
    '3 × 3 tabuleiros: há nove velhas pequenas dentro de uma grande. A casa em que você joga manda o outro para o tabuleiro pequeno na mesma posição (jogou no canto de cima à direita, ele joga no tabuleiro de cima à direita).',
    'Se esse tabuleiro já estiver ganho ou cheio, o outro pode jogar em qualquer tabuleiro aberto. Os tabuleiros onde dá para jogar ficam destacados.',
    'Fazer três em linha num tabuleiro pequeno ganha esse tabuleiro. Vence quem ganhar três tabuleiros pequenos em linha.',
  ];
  const OPCOES = [...opcoesIA(), { id: '2', titulo: 'Dois jogadores', descricao: 'No mesmo aparelho' }];
  let modo = $state<ModoVelha>('classico');
  const ia = $derived(s.quebra?.ia);
  const nomes = $derived(ia ? ['Você (X)', 'Computador (O)'] : ['X', 'O']);
  const e = $derived(s.estado);
  const fim = $derived(e?.vencedor ? (e.vencedor === 'empate' ? 'Deu velha!' : ia ? (e.vencedor === 1 ? 'Você venceu!' : 'O computador venceu.') : `${e.vencedor === 1 ? 'X' : 'O'} venceu!`) : '');
  const pc = usarComputador<EstadoVelha, number>({ jogo: 'velha', sessao: s, vez: (x) => x.vez === 2, aplicar: (i) => jogar(i) });

  function comecar(id: string) {
    void salvarPreferencias('velha', { modo });
    const nome = `${modo === 'classico' ? 'Clássico' : '3 × 3 tabuleiros'}, ${OPCOES.find((o) => o.id === id)!.titulo}`;
    void s.comecar(`${modo}-${id}`, nome, () => ({ quebra: { modo: id, ia: nivelDoId(id) }, estado: novaVelha(modo) }));
  }
  function jogar(i: number) {
    if (!s.estado || s.terminou) return;
    const n = jogarVelha(s.estado, i);
    if (n === s.estado) return;
    s.mudar(n);
    if (n.vencedor) void s.terminar(n.vencedor === 'empate' ? 'empate' : ia && n.vencedor === 2 ? 'derrota' : 'vitoria');
  }
  onMount(async () => {
    modo = (await lerPreferencias('velha', { modo: 'classico' as ModoVelha })).modo;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Jogo da Velha" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} aoDesfazer={pc.desfazer} tituloEscolha="Quem joga?" tituloFim={fim} textoFim="" semRelogio semDesfazer={!ia}>
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Modo">
      <button type="button" aria-pressed={modo === 'classico'} onclick={() => (modo = 'classico')}>Clássico</button>
      <button type="button" aria-pressed={modo === 'supremo'} onclick={() => (modo = 'supremo')}>3 × 3 tabuleiros</button>
    </div>
  {/snippet}
  {#if e}
    <Mesa ativa={!ia} {nomes} vez={s.terminou ? -1 : e.vez - 1} pensando={pc.pensando} status={e.modo === 'supremo' ? (s.terminou ? '' : e.proximo < 0 ? 'Pode jogar em qualquer tabuleiro aberto.' : 'Jogue no tabuleiro destacado.') : undefined}
      aoDesfazer={pc.desfazer} podeDesfazer={s.podeDesfazer && !s.terminou}>
    <TabuleiroVelha {e} ativo={!s.terminou && !(ia && e.vez === 2)} aoTocar={jogar} />
    </Mesa>
  {/if}
</Casca>
