<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { ALVO, mover2048, novo2048, podeJogar, type Direcao, type Estado2048 } from '@ja/nucleo-numeros/dois-mil';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Status from '../../lib/jogo/Status.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, vibrar } from '../../lib/sensacao.ts';
  import { lerEstatisticas } from '../../lib/estatisticas.ts';

  const ID = '2048';
  const s = new Sessao<{ n: number }, Estado2048>(ID, { semRelogio: true, pontuacao: (e) => e.pontos });
  const OPCOES = [
    { id: '4', titulo: 'Clássico, 4 × 4', descricao: 'O original: chegue a 2048' },
    { id: '5', titulo: 'Folgado, 5 × 5', descricao: 'Mais espaço, partidas longas' },
  ];
  const COMO = [
    'Deslize o dedo na grade (ou use as setas do teclado) para empurrar todas as peças para um lado.',
    'Duas peças com o mesmo número que se encontram viram uma só, com a soma, e a soma entra nos pontos. A cada jogada nasce uma peça nova, 2 ou 4.',
    'Chegue à peça 2048 para vencer; depois dá para continuar, atrás de mais pontos. Quando a grade enche e nada mais junta, a partida acaba.',
    'Dica: escolha um canto para a maior peça e evite tirá-la de lá.',
  ];
  const e = $derived(s.estado);
  let recorde = $state(0);

  function escolher(id: string) {
    const n = Number(id);
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: { n }, estado: novo2048(n, sementeNova()) }));
    void lerEstatisticas(ID).then((t) => (recorde = t[id]?.melhorPontuacao ?? 0));
  }

  function jogar(d: Direcao) {
    if (!e || s.terminou) return;
    const novo = mover2048(e, d);
    if (!novo) { vibrar(15); return; }
    if (novo.pontos > e.pontos) sentir('peca');
    s.mudar(novo);
    if (!podeJogar(novo)) void s.terminar(novo.maior >= ALVO ? 'vitoria' : 'derrota');
  }

  // Deslizar: a direção é a do maior deslocamento. Vale já durante o gesto, sem esperar o dedo sair da tela.
  let inicio: { x: number; y: number; id: number } | null = null;
  function baixo(ev: PointerEvent) { inicio = { x: ev.clientX, y: ev.clientY, id: ev.pointerId }; (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId); }
  function deslizar(ev: PointerEvent) {
    if (!inicio || ev.pointerId !== inicio.id) return;
    const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    inicio = null;
    jogar(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'direita' : 'esquerda') : dy > 0 ? 'baixo' : 'cima');
  }
  function tecla(ev: KeyboardEvent) {
    if (s.fase !== 'jogo') return;
    const d = ({ ArrowUp: 'cima', ArrowDown: 'baixo', ArrowLeft: 'esquerda', ArrowRight: 'direita', w: 'cima', s: 'baixo', a: 'esquerda', d: 'direita' } as Record<string, Direcao>)[ev.key];
    if (d) { ev.preventDefault(); jogar(d); }
    if ((ev.ctrlKey || ev.metaKey) && ev.key === 'z') s.desfazer();
  }

  /** Nível de cor da peça: 1 para o 2, 11 para o 2048, até 17. */
  const nivel = (v: number) => Math.min(17, Math.round(Math.log2(v)));
  onMount(async () => {
    await s.carregar();
  });
  $effect(() => {
    if (s.fase === 'jogo' && s.variante) void lerEstatisticas(ID).then((t) => (recorde = t[s.variante]?.melhorPontuacao ?? 0));
  });
  onDestroy(() => s.destruir());
</script>

<svelte:window onkeydown={tecla} />

<Casca fimNeutro sessao={s} titulo="2048" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Escolha a grade" semRelogio
  tituloFim={s.terminou === 'vitoria' ? (s.recorde ? 'Novo recorde!' : 'Fim de jogo') : 'Sem jogadas'}
  textoFim={e ? `Maior peça: ${e.maior}.` : ''}>
  {#snippet faixa()}
    {#if e}<span class="ja-placar-item"><span class="ja-numero">{e.pontos.toLocaleString('pt-BR')}</span> pontos</span>{/if}
  {/snippet}
  {#snippet centro()}
    {#if e}<span class="ja-placar-item">Recorde <span class="ja-numero">{Math.max(recorde, e.pontos).toLocaleString('pt-BR')}</span></span>{/if}
  {/snippet}
  {#if e}
    <Status texto={!s.terminou && e.maior >= ALVO ? 'Você chegou a 2048! Pode continuar para fazer mais pontos.' : ''} />
    <div class="ja-centro">
      <div class="ja-2048" style="--n:{e.n}" role="application" aria-label="Grade do 2048: deslize para jogar"
        onpointerdown={baixo} onpointermove={deslizar} onpointerup={(ev) => { deslizar(ev); inicio = null; }} onpointercancel={() => (inicio = null)}>
        {#each { length: e.n * e.n } as _, i (i)}<span class="ja-2048-casa" style="--x:{i % e.n};--y:{Math.floor(i / e.n)}"></span>{/each}
        {#each e.pecas as p (p.id)}
          <span class="ja-2048-peca" data-junta={p.junta || undefined} data-nova={p.nova || undefined} data-grande={p.v >= 1024 || undefined} data-tom={p.v > ALVO ? 'alem' : p.v >= 64 ? 'forte' : undefined}
            style="--x:{p.i % e.n};--y:{Math.floor(p.i / e.n)};--k:{nivel(p.v)}">{p.v}</span>
        {/each}
      </div>
    </div>
  {/if}
</Casca>
