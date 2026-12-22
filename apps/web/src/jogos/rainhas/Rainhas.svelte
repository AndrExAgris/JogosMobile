<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { analisarRainhas, type QuebraRainhas } from '@ja/nucleo-grade/rainhas';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { gestosGrade } from '../../lib/jogo/gestos.ts';

  interface Estado { coroas: number[]; marcas: number[] }
  const s = new Sessao<QuebraRainhas, Estado>('rainhas', { venceu: (q, e) => analisarRainhas(q, new Set(e.coroas)).resolvido });
  const TAMANHOS = [{ id: '6', titulo: 'Fácil', descricao: '6 × 6' }, { id: '7', titulo: 'Médio', descricao: '7 × 7' }, { id: '8', titulo: 'Difícil', descricao: '8 × 8' }];
  const pers = new Personalizado('rainhas', 6, 9, 7);
  const COMO = [
    'Ponha uma coroa em cada linha, em cada coluna e em cada região (as áreas separadas pelas bordas grossas).',
    'Duas coroas nunca se encostam, nem na diagonal.',
    'Toque numa casa para pôr a coroa; toque de novo para trocar por um X (lugar sem coroa); mais uma vez para limpar. Segure numa casa para pôr o X direto (ou tirar) e, sem soltar, arraste para marcar X nas casas por onde o dedo passar.',
  ];

  const coroas = $derived(new Set(s.estado?.coroas ?? []));
  const marcas = $derived(new Set(s.estado?.marcas ?? []));
  const analise = $derived(s.quebra ? analisarRainhas(s.quebra, coroas) : null);

  const podeMarcar = (_i: number) => true;

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void s.comecar(id, `${n} × ${n}`, async () => {
      const q = await gerarNoFundo<QuebraRainhas>('rainhas', () => [n, sementeNova()]);
      return { quebra: { n: q.n, regioes: q.regioes }, estado: { coroas: [], marcas: [] } };
    });
  }

  function tocar(i: number) {
    if (!s.quebra || s.terminou) return;
    const c = new Set(coroas), m = new Set(marcas);
    if (c.has(i)) { c.delete(i); m.add(i); }
    else if (m.has(i)) m.delete(i);
    else c.add(i);
    s.mudar({ coroas: [...c], marcas: [...m] });
  }

  /** Segurar marca a casa (ou tira a marca); arrastando depois, faz o mesmo nas casas por onde o dedo passa. */
  function segurarCasa(i: number): 'marcar' | 'limpar' | null {
    if (!s.quebra || !s.estado || s.terminou || coroas.has(i) || !podeMarcar(i)) return null;
    const modo = marcas.has(i) ? 'limpar' : 'marcar';
    marcarCasa(i, modo, true);
    return modo;
  }
  function marcarCasa(i: number, modo: 'marcar' | 'limpar', guardar = false) {
    if (!s.estado || s.terminou || coroas.has(i) || !podeMarcar(i) || marcas.has(i) === (modo === 'marcar')) return;
    const m = modo === 'marcar' ? [...marcas, i] : [...marcas].filter((x) => x !== i);
    s.mudar({ ...s.estado, marcas: m }, guardar);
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

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Rainhas" comoJogar={COMO} opcoes={TAMANHOS} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} × ${n}`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} />{/snippet}
  {#if s.quebra && analise}
    {const q = $derived(s.quebra)}
    <div class="ja-centro">
      <div class="ja-grade ja-rainhas ja-gestos" style="--ja-colunas:{q.n}" {@attach gestosGrade({ segurar: segurarCasa, arrastar: marcarCasa })}>
        {#each q.regioes as r, i (i)}
          <button
            type="button"
            class="ja-grade-casa ja-cor-{r}"
            data-regiao={r}
            data-i={i}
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
