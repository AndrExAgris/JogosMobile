<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { jogarPontinhos, novosPontinhos, type EstadoPontinhos } from '@ja/nucleo-tabuleiro/pontinhos';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { usarComputador } from '../../lib/jogo/computador.svelte.ts';
  import { nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import TabuleiroPontinhos from './TabuleiroPontinhos.svelte';

  const s = new Sessao<{ modo: string; ia?: NivelIA }, EstadoPontinhos>('pontinhos', { semRelogio: true, semEstatisticas: true });
  const COMO = [
    'Na sua vez, trace um risco entre dois pontos vizinhos (na horizontal ou na vertical): toque no espaço entre eles.',
    'Quem fecha o quarto lado de uma caixa fica com ela e joga de novo. Fechar duas caixas com um risco vale as duas.',
    'Quando tudo estiver fechado, vence quem tiver mais caixas.',
    'Dica: evite traçar o terceiro lado de uma caixa, que fica de presente para o outro.',
  ];
  const OPCOES = [...opcoesIA(), { id: '2', titulo: 'Dois jogadores', descricao: 'No mesmo aparelho' }];
  const TAMANHOS = [3, 5, 7];
  let lado = $state(5);
  const ia = $derived(s.quebra?.ia);
  const nomes = $derived(ia ? ['Você', 'Computador'] : ['Jogador 1', 'Jogador 2']);
  const e = $derived(s.estado);
  const fim = $derived(e?.vencedor ? (e.vencedor === 'empate' ? 'Empate!' : ia ? (e.vencedor === 1 ? 'Você venceu!' : 'O computador venceu.') : `Jogador ${e.vencedor} venceu!`) : '');
  const pc = usarComputador<EstadoPontinhos, number>({ jogo: 'pontinhos', sessao: s, vez: (x) => x.vez === 2, aplicar: (r) => jogar(r), atraso: 350 });

  function comecar(id: string) {
    void salvarPreferencias('pontinhos', { lado });
    void s.comecar(`${lado}-${id}`, `${lado} × ${lado} caixas, ${OPCOES.find((o) => o.id === id)!.titulo}`, () => ({ quebra: { modo: id, ia: nivelDoId(id) }, estado: novosPontinhos(lado) }));
  }
  function jogar(r: number) {
    if (!s.estado || s.terminou) return;
    const n = jogarPontinhos(s.estado, r);
    if (n === s.estado) return;
    s.mudar(n);
    if (n.vencedor) void s.terminar(n.vencedor === 'empate' ? 'empate' : ia && n.vencedor === 2 ? 'derrota' : 'vitoria');
  }
  onMount(async () => {
    const l = (await lerPreferencias('pontinhos', { lado: 5 })).lado;
    lado = TAMANHOS.includes(l) ? l : 5;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Pontinhos" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} aoDesfazer={pc.desfazer} tituloEscolha="Quem joga?" tituloFim={fim} textoFim={e ? `${e.pontos[0]} × ${e.pontos[1]} caixas.` : ''} semRelogio semDesfazer={!ia}>
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Tamanho">
      {#each TAMANHOS as t (t)}<button type="button" aria-pressed={lado === t} onclick={() => (lado = t)}>{t} × {t}</button>{/each}
    </div>
  {/snippet}
  {#if e}
    <Mesa ativa={!ia} {nomes} vez={s.terminou ? -1 : e.vez - 1} pensando={pc.pensando} pontos={[String(e.pontos[0]), String(e.pontos[1])]} status={s.terminou ? '' : e.ultimo >= 0 && e.riscos[e.ultimo] === e.vez ? 'Fechou! Jogue de novo.' : ''}
      aoDesfazer={pc.desfazer} podeDesfazer={s.podeDesfazer && !s.terminou}>
    <TabuleiroPontinhos {e} ativo={!s.terminou && !(ia && e.vez === 2)} aoTocar={jogar} iniciais={ia ? ['V', 'C'] : ['1', '2']} />
    </Mesa>
  {/if}
</Casca>
