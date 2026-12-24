<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { analisarTendas, type QuebraTendas } from '@ja/nucleo-grade/tendas';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import Status from '../../lib/jogo/Status.svelte';
  import { DicaPedida, proximaDica } from '../../lib/jogo/dicaCasas.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { gestosGrade } from '../../lib/jogo/gestos.ts';

  interface Estado { tendas: number[]; marcas: number[] }
  const s = new Sessao<QuebraTendas & { solucao?: number[] }, Estado>('tendas', { venceu: (q, e) => analisarTendas(q, new Set(e.tendas)).resolvido });
  const TAMANHOS = [{ id: '6', titulo: 'Fácil', descricao: '6 × 6' }, { id: '8', titulo: 'Médio', descricao: '8 × 8' }, { id: '10', titulo: 'Difícil', descricao: '10 × 10' }];
  const pers = new Personalizado('tendas', 5, 12, 8);
  const COMO = [
    'Cada árvore tem uma tenda ao lado dela (em cima, embaixo ou dos lados), uma tenda por árvore.',
    'Toda tenda fica ao lado da sua árvore (fica vermelha se não tiver nenhuma). Tendas não se encostam, nem na diagonal. Os números da borda dizem quantas tendas há em cada linha e coluna.',
    'Toque numa casa para pôr uma tenda; de novo para marcar grama (sem tenda); mais uma vez para limpar. Segure numa casa para marcar grama direto (ou tirar) e, sem soltar, arraste para marcar as casas por onde o dedo passar.',
    'Travou? A dica marca uma casa e diz o que fazer nela.',
  ];

  const tendas = $derived(new Set(s.estado?.tendas ?? []));
  const marcas = $derived(new Set(s.estado?.marcas ?? []));
  const arvores = $derived(new Set(s.quebra?.arvores ?? []));
  const podeMarcar = (i: number) => !arvores.has(i);
  const analise = $derived(s.quebra ? analisarTendas(s.quebra, tendas) : null);
  const porLinha = $derived.by(() => {
    if (!s.quebra) return [];
    const w = s.quebra.largura;
    const r = new Array(s.quebra.altura).fill(0);
    for (const t of tendas) r[Math.floor(t / w)]++;
    return r;
  });
  const porColuna = $derived.by(() => {
    if (!s.quebra) return [];
    const r = new Array(s.quebra.largura).fill(0);
    for (const t of tendas) r[t % s.quebra.largura]++;
    return r;
  });

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    const id = String(n);
    void s.comecar(id, `${n} × ${n}`, async () => {
      const q = await gerarNoFundo<QuebraTendas & { solucao: number[] }>('tendas', () => [n, n, sementeNova()]);
      return { quebra: { largura: q.largura, altura: q.altura, arvores: q.arvores, linhas: q.linhas, colunas: q.colunas, solucao: q.solucao }, estado: { tendas: [], marcas: [] } };
    });
  }

  function tocar(i: number) {
    if (!s.quebra || s.terminou || arvores.has(i)) return;
    const t = new Set(tendas), m = new Set(marcas);
    if (t.has(i)) { t.delete(i); m.add(i); }
    else if (m.has(i)) m.delete(i);
    else t.add(i);
    s.mudar({ tendas: [...t], marcas: [...m] });
  }

  /** Segurar marca a casa (ou tira a marca); arrastando depois, faz o mesmo nas casas por onde o dedo passa. */
  function segurarCasa(i: number): 'marcar' | 'limpar' | null {
    if (!s.quebra || !s.estado || s.terminou || tendas.has(i) || !podeMarcar(i)) return null;
    const modo = marcas.has(i) ? 'limpar' : 'marcar';
    marcarCasa(i, modo, true);
    return modo;
  }
  function marcarCasa(i: number, modo: 'marcar' | 'limpar', guardar = false) {
    if (!s.estado || s.terminou || tendas.has(i) || !podeMarcar(i) || marcas.has(i) === (modo === 'marcar')) return;
    const m = modo === 'marcar' ? [...marcas, i] : [...marcas].filter((x) => x !== i);
    s.mudar({ ...s.estado, marcas: m }, guardar);
  }

  // A solução vem do gerador; partidas guardadas antes da versão 0.35 não a têm e ficam sem o botão.
  const dica = new DicaPedida(() => s.estado);
  function pedirDica() {
    const q = s.quebra;
    if (!q?.solucao || !s.estado || s.terminou) return;
    // Casas livres na linha e na coluna: quanto menos, mais fácil de deduzir.
    const w = q.largura, livre = (i: number) => !arvores.has(i) && !tendas.has(i) && !marcas.has(i);
    const opcoes = (c: number) => {
      const y = Math.floor(c / w), x = c % w;
      const linha = Array.from({ length: w }, (_, k) => y * w + k).filter(livre).length - (q.linhas[y] - porLinha[y]);
      const coluna = Array.from({ length: q.altura }, (_, k) => k * w + x).filter(livre).length - (q.colunas[x] - porColuna[x]);
      return Math.min(linha, coluna);
    };
    const d = proximaDica(q.solucao, tendas, marcas, opcoes);
    if (d) dica.mostrar(d.casa, d.tipo === 'tirar' ? 'Esta tenda não fica aqui.' : d.tipo === 'desmarcar' ? 'Esta casa está com grama, mas tem tenda.' : 'Aqui vai uma tenda.');
  }

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Tendas" comoJogar={COMO} opcoes={TAMANHOS} aoEscolher={escolher} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} × ${n}`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} />{/snippet}
  {#snippet rodape()}
    {#if s.quebra?.solucao}<button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>{/if}
  {/snippet}
  {#if s.quebra && analise}
    {const w = $derived(s.quebra.largura)}
    <Status texto={s.terminou ? '' : dica.texto ? dica.texto : analise.semPar ? 'Os números batem, mas alguma árvore ficou sem tenda só dela: cada tenda pertence a uma árvore.' : ''} />
    <div class="ja-centro">
      <div class="ja-grade ja-grade-bordas ja-gestos" style="--ja-colunas:{w + 1}" {@attach gestosGrade({ segurar: segurarCasa, arrastar: marcarCasa })}>
        <span></span>
        {#each s.quebra.colunas as n, x (x)}
          <span class="ja-borda-numero" data-erro={analise.colunasErradas.has(x) || undefined} data-ok={porColuna[x] === n || undefined}>{n}</span>
        {/each}
        {#each Array(s.quebra.altura) as _, y (y)}
          <span class="ja-borda-numero" data-erro={analise.linhasErradas.has(y) || undefined} data-ok={porLinha[y] === s.quebra.linhas[y] || undefined}>{s.quebra.linhas[y]}</span>
          {#each Array(w) as __, x (x)}
            {const i = $derived(y * w + x)}
            {#if arvores.has(i)}
              <div class="ja-grade-casa ja-arvore" role="img" aria-label="Árvore"><Icone nome="tree" /></div>
            {:else}
              <button type="button" class="ja-grade-casa" data-i={i} data-dica={dica.casa === i || undefined} data-grama={marcas.has(i) || undefined} aria-label={tendas.has(i) ? 'Tenda' : marcas.has(i) ? 'Grama' : 'Vazia'} onclick={() => tocar(i)}>
                {#if tendas.has(i)}
                  <span class={['ja-icone-primaria', (analise.coladas.has(i) || analise.semArvore.has(i)) && 'ja-erro-icone']}><Icone nome="tent" /></span>
                {:else if marcas.has(i)}
                  <span class="ja-marca-ponto" aria-hidden="true"></span>
                {/if}
              </button>
            {/if}
          {/each}
        {/each}
      </div>
    </div>
  {/if}
</Casca>
