<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { jogarMancala, novaMancala, placarMancala, vencedorMancala, type EstadoMancala } from '@ja/nucleo-tabuleiro/mancala';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { usarComputador } from '../../lib/jogo/computador.svelte.ts';
  import { nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';
  import TabuleiroMancala from './TabuleiroMancala.svelte';

  const s = new Sessao<{ modo: string; ia?: NivelIA }, EstadoMancala>('mancala', {
    semRelogio: true, semEstatisticas: true, fim: (q, e) => (e.fim ? resultado(!!q.ia, e) : null),
  });
  function resultado(contraPc: boolean, e: EstadoMancala) {
    const v = vencedorMancala(e);
    return v === null ? 'empate' : contraPc && v === 1 ? 'derrota' : 'vitoria';
  }
  const COMO = [
    'Cada jogador tem uma fileira de seis casas, com quatro sementes em cada uma, e um depósito. Ganha quem juntar mais sementes no depósito.',
    'Na sua vez, toque numa casa sua. As sementes dela são postas uma a uma nas casas seguintes, no sentido contrário ao do relógio, passando pelo seu depósito e pulando o do outro.',
    'Se a última semente cair no seu depósito, você joga de novo.',
    'Se a última cair numa casa sua que estava vazia e houver sementes na casa em frente, você leva as duas para o depósito.',
    'Quando um dos lados fica sem sementes, a partida acaba e o outro recolhe as que sobraram do lado dele.',
  ];
  const OPCOES = [...opcoesIA(), { id: '2', titulo: 'Dois jogadores', descricao: 'No mesmo aparelho' }];
  const ia = $derived(s.quebra?.ia);
  const nomes = $derived(ia ? ['Você', 'Computador'] : ['Jogador 1', 'Jogador 2']);
  const placar = $derived(s.estado ? placarMancala(s.estado) : [0, 0]);
  const fim = $derived.by(() => {
    if (!s.estado?.fim) return '';
    const v = vencedorMancala(s.estado);
    return v === null ? 'Empate!' : ia ? (v === 0 ? 'Você venceu!' : 'O computador venceu.') : `${nomes[v]} venceu!`;
  });
  // A pausa dá tempo de ver as sementes caindo antes do lance do computador.
  const pc = usarComputador<EstadoMancala, number>({ jogo: 'mancala', sessao: s, vez: (e) => e.vez === 1 && !e.fim, aplicar: jogar, atraso: 1300 });

  function comecar(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { modo: id, ia: nivelDoId(id) }, estado: novaMancala() }));
  }
  function jogar(casa: number) {
    if (!s.estado || s.terminou) return;
    const n = jogarMancala(s.estado, casa);
    if (n === s.estado) return;
    s.mudar(n);
    if (n.fim) s.terminarEm(resultado(!!ia, n), 1200);
  }
  /** Aviso de quem repete a vez. */
  const status = $derived(s.estado?.ultimo != null && !s.estado.fim && (s.estado.ultimo < 7 ? 0 : 1) === s.estado.vez
    ? (ia && s.estado.vez === 1 ? 'O computador joga de novo.' : 'Caiu no depósito: jogue de novo.') : '');
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Mancala" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} aoDesfazer={pc.desfazer} tituloEscolha="Quem joga?"
  tituloFim={fim} textoFim={s.estado ? `${Math.max(...placar)} a ${Math.min(...placar)}.` : ''} semRelogio semDesfazer={!ia}>
  {#if s.estado}
    <Mesa ativa={!ia} {nomes} vez={s.terminou || s.estado.fim ? -1 : s.estado.vez} pontos={placar} pensando={pc.pensando} {status}
      aoDesfazer={pc.desfazer} podeDesfazer={s.podeDesfazer && !s.terminou}>
      <TabuleiroMancala estado={s.estado} podeJogar={!s.terminou && !(ia && s.estado.vez === 1)} aoJogar={jogar} {nomes} mesa={!ia} />
    </Mesa>
  {/if}
</Casca>
