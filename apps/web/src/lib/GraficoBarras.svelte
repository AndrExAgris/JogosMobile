<script lang="ts">
  /**
   * Gráfico de barras de uma série só (estatísticas dos jogos): barras finas na cor primária,
   * ponta arredondada presa à linha de base, grade discreta e rótulos em tons de texto. Tocar
   * (ou passar o mouse) numa coluna mostra o valor dela acima do gráfico; a tabela escondida
   * dá os mesmos números aos leitores de tela.
   */
  let { valores, rotulos, dicas = rotulos, rotuloA11y }: { valores: number[]; rotulos: string[]; dicas?: string[]; rotuloA11y: string } = $props();

  const L = 320, A = 140, BASE = 118, TOPO = 12;
  const max = $derived(Math.max(1, ...valores));
  const passo = $derived(L / valores.length);
  const larg = $derived(Math.max(6, Math.min(22, passo * 0.56)));
  const altura = (v: number) => (v / max) * (BASE - TOPO);
  // Linhas de grade em valores inteiros (metade e topo).
  const grade = $derived(max >= 2 ? [Math.ceil(max / 2), max] : [max]);
  let ativa = $state<number | null>(null);
</script>

<figure class="ja-grafico-barras">
  <p class="ja-grafico-valor ui-pequeno" aria-live="polite">
    {#if ativa !== null}<strong>{valores[ativa]}</strong> {valores[ativa] === 1 ? 'partida' : 'partidas'} · {dicas[ativa]}{:else}&nbsp;{/if}
  </p>
  <svg class="grafico" viewBox="0 0 {L} {A}" role="img" aria-label={rotuloA11y}>
    {#each grade as g (g)}
      <line class="grade-grafico" x1="0" x2={L} y1={BASE - altura(g)} y2={BASE - altura(g)} />
      <text x={L} y={BASE - altura(g) - 3} text-anchor="end">{g}</text>
    {/each}
    <line class="eixo-zero" x1="0" x2={L} y1={BASE} y2={BASE} />
    {#each valores as v, i (i)}
      {const x = $derived(i * passo + passo / 2)}
      {const h = $derived(altura(v))}
      <!-- Área de toque da coluna inteira, maior que a barra. -->
      <rect class="ja-grafico-alvo" x={i * passo} y="0" width={passo} height={A} role="presentation"
        onpointerenter={(e) => { if (e.pointerType === 'mouse') ativa = i; }} onpointerdown={(e) => { if (e.pointerType !== 'mouse') ativa = ativa === i ? null : i; }} onpointerleave={(e) => { if (e.pointerType === 'mouse') ativa = null; }} />
      {#if v > 0}
        <path class={['ja-grafico-barra', ativa === i && 'ativa']}
          d="M{x - larg / 2},{BASE} V{BASE - h + Math.min(4, h)} Q{x - larg / 2},{BASE - h} {x - larg / 2 + Math.min(4, h)},{BASE - h} H{x + larg / 2 - Math.min(4, h)} Q{x + larg / 2},{BASE - h} {x + larg / 2},{BASE - h + Math.min(4, h)} V{BASE} Z" />
      {/if}
      <text x={x} y={A - 4} text-anchor="middle">{rotulos[i]}</text>
    {/each}
  </svg>
  <table class="sr-only">
    <caption>{rotuloA11y}</caption>
    <tbody>{#each valores as v, i (i)}<tr><th scope="row">{dicas[i]}</th><td>{v}</td></tr>{/each}</tbody>
  </table>
</figure>
