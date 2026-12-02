<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { CHEGADA, moverLudo, movimentosLudo, novoLudo, rolar, type EstadoLudo } from '@ja/nucleo-tabuleiro/ludo';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Jogadores from '../../lib/jogo/Jogadores.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import TabuleiroLudo from './TabuleiroLudo.svelte';

  const s = new Sessao<{ jogadores: number }, EstadoLudo>('ludo', { semRelogio: true, semEstatisticas: true });
  const OPCOES = [2, 3, 4].map((n) => ({ id: String(n), titulo: `${n} jogadores`, descricao: 'No mesmo aparelho, passando a vez' }));
  const NOMES_COR = ['Laranja', 'Teal', 'Roxo', 'Lima'];
  const COMO = [
    'Cada jogador tem 4 peões na base. Tire 6 no dado para pôr um peão na saída.',
    'Dê a volta no tabuleiro e entre na reta da sua cor até o centro, com o número exato. Cair sobre um peão sozinho do outro (fora das casas com estrela e das saídas) manda ele de volta à base.',
    'Tirar 6 dá outra jogada (três seis seguidos perdem a vez). Vence quem levar os 4 peões ao centro primeiro.',
  ];

  const movs = $derived(s.estado ? new Set(movimentosLudo(s.estado)) : new Set<number>());
  const corVez = $derived(s.estado ? s.estado.cores[s.estado.vez] : 0);

  function lancar() {
    if (!s.estado || s.terminou || s.estado.dado !== null) return;
    const v = 1 + Math.floor(Math.random() * 6);
    const n = rolar(s.estado, v);
    s.mudar(n);
    if (n.dado === null) window.OpenDesign.toast({ texto: n.vez !== s.estado.vez || v !== 6 ? `Saiu ${v}: sem movimento, a vez passa.` : `Saiu ${v}.` });
  }
  function mover(k: number) {
    if (!s.estado || !movs.has(k)) return;
    const n = moverLudo(s.estado, k);
    s.mudar(n);
    if (n.vencedor !== null) void s.terminar('vitoria');
  }
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Ludo" comoJogar={COMO} opcoes={OPCOES} aoEscolher={(id) => s.comecar(id, `${id} jogadores`, () => ({ quebra: { jogadores: Number(id) }, estado: novoLudo(Number(id)) }))} tituloFim={s.estado?.vencedor != null ? `${NOMES_COR[s.estado.vencedor]} venceu!` : ''} textoFim="" semRelogio tituloEscolha="Quantos jogadores?">
  {#if s.estado}
    {@const e = s.estado}
    <Jogadores nomes={e.cores.map((c) => NOMES_COR[c])} vez={s.terminou ? -1 : e.vez} pontos={e.cores.map((c) => `${e.peoes[c].filter((p) => p === CHEGADA).length}/4`)} />
    <div class="ja-centro">
      <TabuleiroLudo {e} {movs} aoMover={s.terminou ? undefined : mover} nomesCor={NOMES_COR} />
    </div>
    <div class="ja-ur-dados">
      {#if e.dado !== null}<span class="ja-ur-dado ja-dado-grande">{e.dado}</span>{/if}
      <button class="botao botao-primario" type="button" disabled={e.dado !== null || !!s.terminou} onclick={lancar}><Icone nome="dice" /><span>{e.dado !== null ? `${NOMES_COR[corVez]}: toque num peão` : `${NOMES_COR[corVez]}: lançar o dado`}</span></button>
    </div>
  {/if}
</Casca>
