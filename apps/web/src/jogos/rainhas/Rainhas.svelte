<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { analisarRainhas, type QuebraRainhas } from '@ja/nucleo-grade/rainhas';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { DicaPedida, proximaDica } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { gestosGrade } from '../../lib/jogo/gestos.ts';

  interface Estado { coroas: number[]; marcas: number[] }
  const s = new Sessao<QuebraRainhas & { solucao?: number[] }, Estado>('rainhas', { venceu: (q, e) => analisarRainhas(q, new Set(e.coroas)).resolvido });
  const TAMANHOS = [{ id: '6', titulo: 'Fácil', descricao: '6 × 6' }, { id: '7', titulo: 'Médio', descricao: '7 × 7' }, { id: '8', titulo: 'Difícil', descricao: '8 × 8' }];
  const pers = new Personalizado('rainhas', 6, 9, 7);
  const COMO = [
    'Ponha uma coroa em cada linha, em cada coluna e em cada região (as áreas separadas pelas bordas grossas).',
    'Duas coroas nunca se encostam, nem na diagonal.',
    'Toque numa casa para marcar um X (lugar sem coroa); toque de novo para limpar. Toque e segure para pôr a coroa; segure de novo para tirar.',
    'Travou? A dica marca uma casa e diz o que fazer nela.',
  ];

  const coroas = $derived(new Set(s.estado?.coroas ?? []));
  const marcas = $derived(new Set(s.estado?.marcas ?? []));
  const analise = $derived(s.quebra ? analisarRainhas(s.quebra, coroas) : null);

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void s.comecar(id, `${n} × ${n}`, async () => {
      const q = await gerarNoFundo<QuebraRainhas & { solucao: number[] }>('rainhas', () => [n, sementeNova()]);
      return { quebra: { n: q.n, regioes: q.regioes, solucao: q.solucao }, estado: { coroas: [], marcas: [] } };
    });
  }

  /** Tocar descarta a casa (X); numa casa com X, limpa. Tocar numa coroa troca por X. */
  function tocar(i: number) {
    if (!s.quebra || !s.estado || s.terminou) return;
    const m = new Set(marcas);
    if (!m.delete(i)) m.add(i);
    s.mudar({ coroas: [...coroas].filter((x) => x !== i), marcas: [...m] });
  }

  /** Tocar e segurar põe a coroa (ou tira a que está lá). Não há arrasto: devolve null. */
  function segurarCasa(i: number): null {
    if (!s.quebra || !s.estado || s.terminou) return null;
    const c = new Set(coroas);
    if (!c.delete(i)) c.add(i);
    s.mudar({ coroas: [...c], marcas: [...marcas].filter((x) => x !== i) });
    return null;
  }

  // Linhas simples entre regiões diferentes, desenhadas por cima da grade.
  const divisas = $derived.by(() => {
    const q = s.quebra;
    if (!q) return '';
    const n = q.n;
    let d = '';
    for (let i = 0; i < n * n; i++) {
      const x = i % n, y = Math.floor(i / n), r = q.regioes[i];
      if (x < n - 1 && q.regioes[i + 1] !== r) d += `M${x + 1} ${y}V${y + 1}`;
      if (y < n - 1 && q.regioes[i + n] !== r) d += `M${x} ${y + 1}H${x + 1}`;
    }
    return d;
  });

  // A solução vem do gerador; partidas guardadas antes da versão 0.35 não a têm e ficam sem o botão.
  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    const q = s.quebra;
    if (!q?.solucao || !s.estado || s.terminou) return;
    // Casas que sobram na região, na linha ou na coluna depois das coroas já postas: quanto menos, mais fácil.
    const n = q.n, l = (i: number) => Math.floor(i / n), livres = q.regioes.map((_, i) => i).filter((i) => !marcas.has(i) && ![...coroas].some((c) => q.regioes[c] === q.regioes[i] || l(c) === l(i) || c % n === i % n || (Math.abs(l(c) - l(i)) < 2 && Math.abs((c % n) - (i % n)) < 2)));
    const sobra = (c: number) => ({ região: livres.filter((i) => q.regioes[i] === q.regioes[c]).length, linha: livres.filter((i) => l(i) === l(c)).length, coluna: livres.filter((i) => i % n === c % n).length });
    const opcoes = (c: number) => Math.min(...Object.values(sobra(c)));
    const motivo = (c: number) => Object.entries(sobra(c)).find(([, k]) => k === 1)?.[0];
    const d = proximaDica(q.solucao, coroas, marcas, opcoes);
    if (d) dica.mostrar(d.casa, d.tipo === 'tirar' ? 'Esta coroa não fica aqui.' : d.tipo === 'desmarcar' ? 'Esta casa está com X, mas tem coroa.' : motivo(d.casa) ? `Coroa aqui: só sobra esta na ${motivo(d.casa)}.` : 'Aqui vai uma coroa.');
  }

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Rainhas" comoJogar={COMO} opcoes={TAMANHOS} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} × ${n}`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} />{/snippet}
  {#snippet rodape()}
    {#if s.quebra?.solucao}<button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>{/if}
  {/snippet}
  {#if s.quebra && analise}
    {const q = $derived(s.quebra)}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <div class="ja-grade ja-rainhas ja-gestos" style="--ja-colunas:{q.n}" {@attach gestosGrade({ segurar: segurarCasa })}>
        {#each q.regioes as r, i (i)}
          <button
            type="button"
            class="ja-grade-casa ja-cor-{r}"
            data-regiao={r}
            data-i={i}
            data-dica={dica.casa === i || undefined}
            aria-label="Linha {Math.floor(i / q.n) + 1}, coluna {(i % q.n) + 1}, região {r + 1}{coroas.has(i) ? ', coroa' : marcas.has(i) ? ', marcada' : ''}"
            onclick={() => tocar(i)}
          >
            {#if coroas.has(i)}
              <span class={['ja-icone-texto', analise.conflitos.has(i) && 'ja-erro-icone']}><Icone nome="crown" /></span>
            {:else if marcas.has(i)}
              <span class="ja-marca-x"><Icone nome="x" pequeno /></span>
            {/if}
          </button>
        {/each}
        <svg class="ja-rainhas-divisas" viewBox="0 0 {q.n} {q.n}" preserveAspectRatio="none" aria-hidden="true"><path d={divisas} /></svg>
      </div>
    </div>
  {/if}
</Casca>
