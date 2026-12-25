<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { sementeNova } from '@ja/contrato';
  import { empurrar, gerarDeslizante, lado, pecaPara, resolvida, type Grade } from '@ja/nucleo-estado/deslizante';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';

  interface Estado { grade: Grade; jogadas: number }
  const s = new Sessao<{ n: number }, Estado>('deslizante', { venceu: (_, e) => resolvida(e.grade) });
  const OPCOES = [
    { id: '3', titulo: '3 × 3', descricao: '8 peças' },
    { id: '4', titulo: '4 × 4', descricao: '15 peças, a clássica' },
    { id: '5', titulo: '5 × 5', descricao: '24 peças' },
  ];
  const COMO = [
    'Ponha os números em ordem, da esquerda para a direita e de cima para baixo, com o vazio na última casa.',
    'Toque numa peça ao lado do vazio e ela desliza para lá. Tocando numa peça mais longe, na mesma linha ou coluna do vazio, todas as que estão no caminho andam juntas. Também dá para deslizar o dedo sobre a grade.',
    'Todo embaralhamento tem solução. Uma boa ordem é acertar primeiro a linha de cima, depois a coluna da esquerda, e ir fechando o que sobra.',
  ];

  function escolher(id: string) {
    const n = Number(id);
    void s.comecar(id, `${n} × ${n}`, () => ({ quebra: { n }, estado: { grade: gerarDeslizante(n, sementeNova()), jogadas: 0 } }));
  }
  function mover(i: number) {
    if (!s.estado || s.terminou) return;
    const grade = empurrar(s.estado.grade, i);
    if (!grade) { sentir('erro'); return; }
    s.mudar({ grade, jogadas: s.estado.jogadas + 1 });
  }

  const SETAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function andar([dx, dy]: [number, number]) {
    if (!s.estado) return;
    const i = pecaPara(s.estado.grade, dx, dy);
    if (i >= 0) mover(i);
  }
  function tecla(ev: KeyboardEvent) {
    const d = SETAS[ev.key];
    if (!d || !s.estado || s.terminou || s.coberta) return;
    ev.preventDefault();
    andar(d);
  }
  /* Deslizar o dedo: vale quando passa de 24 px; o toque que veio junto não conta de novo. */
  let inicio: { x: number; y: number } | null = null;
  let deslizou = false;
  function baixo(ev: PointerEvent) { inicio = { x: ev.clientX, y: ev.clientY }; deslizou = false; }
  function arrastar(ev: PointerEvent) {
    if (!inicio) return;
    const dx = ev.clientX - inicio.x, dy = ev.clientY - inicio.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    inicio = null;
    deslizou = true;
    andar(Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]);
  }
  const lugar = (n: number, i: number) => `linha ${Math.floor(i / n) + 1}, coluna ${(i % n) + 1}`;

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<svelte:window onkeydown={tecla} />

<Casca sessao={s} titulo="15 Deslizante" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Tamanho" textoFim={s.estado ? `${s.estado.jogadas} jogadas.` : ''}>
  {#snippet faixa()}{#if s.estado}<span class="ja-placar-item"><span class="ja-numero">{s.estado.jogadas}</span> {s.estado.jogadas === 1 ? 'jogada' : 'jogadas'}</span>{/if}{/snippet}
  {#if s.estado}
    {const n = $derived(lado(s.estado.grade))}
    <div class="ja-centro">
      <!-- svelte-ignore a11y_no_static_element_interactions (as peças são botões; deslizar é um atalho) -->
      <div class="ja-2048 deslizante" style="--n:{n}" onpointerdown={baixo} onpointermove={arrastar} onpointerup={() => (inicio = null)} onpointercancel={() => (inicio = null)}>
        {#each { length: n * n } as _, i (i)}<span class="ja-2048-casa" style="--x:{i % n};--y:{Math.floor(i / n)}"></span>{/each}
        {#each { length: n * n - 1 } as _, k (k)}
          {const i = $derived(s.estado.grade.indexOf(k + 1))}
          <button type="button" class="ja-2048-peca peca" data-certa={i === k || undefined} style="--x:{i % n};--y:{Math.floor(i / n)}" aria-label="Peça {k + 1}, {lugar(n, i)}"
            onclick={() => { if (deslizou) deslizou = false; else mover(i); }}>{k + 1}</button>
        {/each}
      </div>
    </div>
  {/if}
</Casca>

<style>
  .deslizante { touch-action: none; }
  @media (orientation: landscape) and (max-height: 560px) { .deslizante { --lado: max(calc(100dvh - 140px), 240px); } }
  .peca { padding: 0; border: 0; cursor: pointer; background: var(--superficie-elevada); color: var(--texto); box-shadow: inset 0 0 0 1px var(--borda-forte, var(--borda)); }
  .peca[data-certa] { background: var(--primaria-fundo); color: var(--primaria-texto, var(--texto)); box-shadow: inset 0 0 0 1px var(--primaria); }
</style>
