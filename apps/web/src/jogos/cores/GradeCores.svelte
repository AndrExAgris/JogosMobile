<script lang="ts">
  /**
   * Grade do Pistas de Cor: linhas de matiz (letras) por colunas de tom (números), com o alvo (moldura de
   * 5 × 5 com os anéis) quando visível e as marcas dos jogadores. Tocar numa casa escolhe a marca.
   */
  import { CORES, COLUNAS, LETRAS, LINHAS, nomeCasa } from '@ja/nucleo-trivia/cores';

  interface Marca { casa: number; rotulo: string; minha?: boolean }
  interface Props {
    alvo?: number | null;
    marcas?: Marca[];
    escolhida?: number | null;
    interativo?: boolean;
    aoTocar?: (c: number) => void;
  }
  let { alvo = null, marcas = [], escolhida = null, interativo = false, aoTocar }: Props = $props();
  const porCasa = $derived.by(() => {
    const m = new Map<number, Marca[]>();
    for (const x of marcas) m.set(x.casa, [...(m.get(x.casa) ?? []), x]);
    return m;
  });
  const anel = (c: number) => {
    if (alvo === null) return 0;
    const d = Math.max(Math.abs(Math.floor(c / COLUNAS) - Math.floor(alvo / COLUNAS)), Math.abs((c % COLUNAS) - (alvo % COLUNAS)));
    return d === 1 ? 1 : 0;
  };
</script>

<div class="ja-cores" style="--colunas: {COLUNAS}; --linhas: {LINHAS}" role="grid" aria-label="Grade de cores">
  <span></span>
  {#each Array(COLUNAS) as _, c (c)}<span class="ja-cores-rotulo">{c + 1}</span>{/each}
  {#each Array(LINHAS) as _, l (l)}
    <span class="ja-cores-rotulo">{LETRAS[l]}</span>
    {#each Array(COLUNAS) as _, c (c)}
      {const i = $derived(l * COLUNAS + c)}
      {const ms = $derived(porCasa.get(i))}
      <button type="button" class="ja-cores-casa" style="background: {CORES[i]}" disabled={!interativo}
        data-anel={anel(i) || undefined} data-alvo={alvo === i || undefined} data-escolhida={escolhida === i || undefined}
        aria-label="Casa {nomeCasa(i)}{ms ? `, ${ms.map((m) => m.rotulo).join(', ')}` : ''}" onclick={() => aoTocar?.(i)}>
        {#if ms}<b data-minha={ms.some((m) => m.minha) || undefined}>{ms.length > 1 ? ms.length : ms[0].rotulo}</b>{/if}
      </button>
    {/each}
  {/each}
</div>
