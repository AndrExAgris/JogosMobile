<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { analisarRainhas, marcarRainhas, tocarRainhas, type EstadoRainhas, type QuebraRainhas } from '@ja/nucleo-grade/rainhas';
  import Status from '../../lib/jogo/Status.svelte';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { DicaPedida, proximaDica } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { gestosGrade } from '../../lib/jogo/gestos.ts';

  const s = new Sessao<QuebraRainhas & { solucao?: number[] }, EstadoRainhas>('rainhas', { venceu: (q, e) => analisarRainhas(q, new Set(e.coroas)).resolvido });
  const TAMANHOS = [{ id: '6', titulo: 'Fácil', descricao: '6 × 6' }, { id: '7', titulo: 'Médio', descricao: '7 × 7' }, { id: '8', titulo: 'Difícil', descricao: '8 × 8' }];
  const pers = new Personalizado('rainhas', 6, 9, 7);
  const COMO = [
    'Ponha uma coroa em cada linha, em cada coluna e em cada região (as áreas separadas pelas bordas grossas).',
    'Duas coroas nunca se encostam, nem na diagonal.',
    'Toque numa casa para pôr a coroa; toque de novo para trocar por um X (lugar sem coroa); mais uma vez para limpar. Segure numa casa para pôr o X direto (ou tirar) e, sem soltar, arraste para marcar X nas casas por onde o dedo passar.',
    'Em Opções, antes de começar, dá para ligar o X automático: ao pôr uma coroa, as casas que ela bloqueia (linha, coluna, região e vizinhas) ganham X sozinhas. Tirando a coroa, esses X saem.',
    'Travou? A dica marca uma casa e diz o que fazer nela.',
  ];

  const coroas = $derived(new Set(s.estado?.coroas ?? []));
  const marcas = $derived(new Set(s.estado?.marcas ?? []));
  const analise = $derived(s.quebra ? analisarRainhas(s.quebra, coroas) : null);

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void salvarPreferencias('rainhas', { xAuto });
    void s.comecar(id, `${n} × ${n}`, async () => {
      const q = await gerarNoFundo<QuebraRainhas & { solucao: number[] }>('rainhas', () => [n, sementeNova()]);
      return { quebra: { n: q.n, regioes: q.regioes, solucao: q.solucao }, estado: { coroas: [], marcas: [] } };
    });
  }

  /** Ajuda opcional (30/12/2026), desligada por padrão: a coroa posta marca as casas que bloqueia. */
  let xAuto = $state(false);
  function tocar(i: number) {
    if (!s.quebra || !s.estado || s.terminou) return;
    s.mudar(tocarRainhas(s.quebra, s.estado, i, xAuto));
  }

  /** Segurar marca a casa (ou tira a marca); arrastando depois, faz o mesmo nas casas por onde o dedo passa. */
  function segurarCasa(i: number): 'marcar' | 'limpar' | null {
    if (!s.estado || s.terminou || coroas.has(i)) return null;
    const modo = marcas.has(i) ? 'limpar' : 'marcar';
    marcarCasa(i, modo, true);
    return modo;
  }
  function marcarCasa(i: number, modo: 'marcar' | 'limpar', guardar = false) {
    if (!s.estado || s.terminou) return;
    const novo = marcarRainhas(s.estado, i, modo);
    if (novo !== s.estado) s.mudar(novo, guardar);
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

  onMount(async () => {
    xAuto = (await lerPreferencias('rainhas', { xAuto: false })).xAuto;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Rainhas" comoJogar={COMO} opcoes={TAMANHOS} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Opções" resumoExtras={[pers.ativo && `${pers.valor} × ${pers.valor}`, xAuto && 'X automático'].filter(Boolean).join(', ') || 'Padrão'}>
  {#snippet depoisDaEscolha()}
    <CampoPersonalizado p={pers} />
    <label class="ja-regra">
      <span class="escolha"><input type="checkbox" bind:checked={xAuto} /></span>
      <span class="linha-texto"><span class="linha-titulo">X automático</span><span class="linha-descricao">Ao pôr uma coroa, a linha, a coluna, a região e as casas vizinhas ganham X</span></span>
    </label>
  {/snippet}
  {#snippet rodape()}
    {#if s.quebra?.solucao}<button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>{/if}
  {/snippet}
  {#if s.quebra && analise}
    {const q = $derived(s.quebra)}
    <Status texto={dica.texto} />
    <div class="ja-centro">
      <div class="ja-grade ja-rainhas ja-gestos" style="--ja-colunas:{q.n}" {@attach gestosGrade({ segurar: segurarCasa, arrastar: marcarCasa })}>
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
