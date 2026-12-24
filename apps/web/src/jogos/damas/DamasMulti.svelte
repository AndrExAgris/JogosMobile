<script lang="ts">
  /** Tabuleiro de Damas no multiplayer; quem joga com as peças de cima vê o tabuleiro virado. */
  import { Icone } from '@ja/ui';
  import { lancesDamas } from '@ja/nucleo-tabuleiro/damas';
  import type { AcaoDamas, EstadoDamasMulti } from '@ja/multi/jogos';
  import { deslizarPecas } from '../../lib/jogo/deslize.svelte.ts';
  import { arrastarPeca } from '../../lib/jogo/arrastarPeca.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado, assento, minhaVez, agir, terminou }: PropsTabuleiro<EstadoDamasMulti, EstadoDamasMulti, AcaoDamas> = $props();
  let selecionada = $state(-1);
  const virado = $derived(assento === 1);
  const ordem = $derived(Array.from({ length: 64 }, (_, k) => (virado ? 63 - k : k)));
  const deslizar = deslizarPecas<number>({ casas: () => estado.casas, lado: (p) => p % 2, posicao: (i) => (virado ? 63 - i : i), parado: () => arrasto.soltou() });
  const arrasto = arrastarPeca({ pode: (k) => minhaVez && !terminou && origens.has(ordem[k]), pegar: (k) => (selecionada = ordem[k]), soltar: (k) => tocar(ordem[k]) });
  const lances = $derived(minhaVez && !terminou ? lancesDamas(estado) : []);
  const origens = $derived(new Set(lances.map((l) => l.de)));
  const destinos = $derived(lances.filter((l) => l.de === selecionada));
  const marcadas = $derived(new Set(estado.ultimo ? [estado.ultimo.de, ...estado.ultimo.caminho] : []));
  $effect(() => { void estado; selecionada = -1; });

  function tocar(i: number) {
    if (!minhaVez || terminou) return;
    if (origens.has(i)) { selecionada = selecionada === i ? -1 : i; return; }
    const l = destinos.find((d) => d.caminho[d.caminho.length - 1] === i);
    if (l) { agir({ de: l.de, caminho: l.caminho }); selecionada = -1; }
    else if (estado.casas[i] && estado.casas[i] % 2 === (assento === 0 ? 1 : 0)) avisar(obrigatoria ? 'Captura obrigatória: jogue com a peça que toma mais.' : 'Essa peça não tem para onde andar.');
  }
  const escura = (i: number) => ((i % 8) + Math.floor(i / 8)) % 2 === 1;
  const obrigatoria = $derived(lances[0]?.capturadas.length ?? 0);
</script>

<Status texto={obrigatoria ? `Captura obrigatória (${obrigatoria} ${obrigatoria > 1 ? 'peças' : 'peça'}).` : estado.soDamas >= 10 && !terminou ? `${estado.soDamas} de 20 lances só de damas, sem captura: em 20, empate.` : ''} />
<div class="ja-centro">
  <div class="ja-tab ja-tab-grade" style="--ja-colunas:8" {@attach deslizar} {@attach arrasto.anexo} data-espera={!minhaVez || undefined}>
    {#each ordem as i (i)}
      {const c = $derived(estado.casas[i])}
      <button type="button" class="ja-tab-casa" data-escura={escura(i) || undefined} data-selecionada={selecionada === i || undefined} data-pode={(obrigatoria && origens.has(i)) || undefined} data-ultimo={marcadas.has(i) || undefined}
        aria-label="Casa {i + 1}{c ? `, ${c >= 3 ? 'dama' : 'peça'} do jogador ${c % 2 === 1 ? 1 : 2}` : ''}" onclick={() => tocar(i)}>
        {#if c}<span class="ja-disco ja-j{c % 2 === 1 ? 1 : 2}">{#if c >= 3}<Icone nome="crown" />{/if}</span>
        {:else if destinos.some((d) => d.caminho[d.caminho.length - 1] === i)}<span class="ja-alvo-ponto"></span>{/if}
      </button>
    {/each}
  </div>
</div>
