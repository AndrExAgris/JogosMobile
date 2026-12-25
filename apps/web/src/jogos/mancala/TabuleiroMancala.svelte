<script lang="ts">
  /*
   * Tabuleiro da Mancala, no jogo local e no multiplayer. As casas ficam em duas fileiras na largura toda e
   * os depósitos no meio, cada um na ponta em que a fileira do dono termina: assim a volta fecha e cada casa
   * tem um bom tamanho para o dedo. As sementes caem uma por uma.
   */
  import { CASAS, deposito, lancesMancala, passosMancala, type EstadoMancala, type Lado } from '@ja/nucleo-tabuleiro/mancala';
  import { onDestroy } from 'svelte';

  interface Props {
    estado: EstadoMancala;
    /** Quem está embaixo (no multiplayer, este aparelho). */
    embaixo?: Lado;
    podeJogar: boolean;
    aoJogar: (casa: number) => void;
    nomes: string[];
    /** Celular deitado na mesa: os números da fileira de cima ficam virados para quem joga dali. */
    mesa?: boolean;
  }
  let { estado, embaixo = 0, podeJogar, aoJogar, nomes, mesa = false }: Props = $props();
  const emCima = $derived<Lado>(embaixo === 0 ? 1 : 0);
  const fileira = (j: Lado) => Array.from({ length: CASAS }, (_, k) => j * 7 + k);

  /** O que está na tela: durante a animação, um quadro do lance. */
  // svelte-ignore state_referenced_locally
  let casas = $state.raw(estado.casas);
  let anterior: EstadoMancala | null = null;
  let relogio: ReturnType<typeof setInterval> | null = null;
  const parar = () => { if (relogio) clearInterval(relogio); relogio = null; };
  $effect(() => {
    const agora = estado;
    const antes = anterior;
    anterior = agora;
    parar();
    const m = document.documentElement.dataset.movimento;
    const p = antes && agora.ultimo !== null && m !== 'nenhum' && m !== 'reduzido' ? passosMancala(antes, agora.ultimo) : null;
    // Só anima se este estado é mesmo o lance seguinte (desfazer e partida nova trocam direto).
    if (!p || p.quadros[p.quadros.length - 1].join() !== agora.casas.join()) { casas = agora.casas; return; }
    let k = 0;
    casas = p.quadros[0];
    relogio = setInterval(() => {
      casas = p.quadros[++k];
      if (k >= p.quadros.length - 1) parar();
    }, 110);
  });
  onDestroy(parar);

  const lances = $derived(podeJogar ? lancesMancala(estado) : []);
  /** Lugar de cada semente na casa: uma espiral, sempre a mesma, para elas não pularem. */
  const lugar = (k: number) => { const r = 9.5 * Math.sqrt(k), a = k * 2.4; return `cx="${(50 + r * Math.cos(a)).toFixed(1)}" cy="${(50 + r * Math.sin(a)).toFixed(1)}"`; };
  const sementes = (n: number) => Array.from({ length: Math.min(n, 14) }, (_, k) => `<circle ${lugar(k)} r="9" class="s${k % 3}"/>`).join('');
  const nomeDe = (i: number) => (i % 7) + 1;
</script>

{#snippet casa(i: number)}
  <button type="button" class="casa" data-ultima={estado.ultimo === i || undefined} disabled={!lances.includes(i)}
    aria-label="Casa {nomeDe(i)} de {nomes[i < 7 ? 0 : 1]}, {estado.casas[i]} {estado.casas[i] === 1 ? 'semente' : 'sementes'}" onclick={() => aoJogar(i)}>
    <span class="cova"><svg viewBox="0 0 100 100" aria-hidden="true">{@html sementes(casas[i])}</svg></span>
    <span class="conta numeros-tabulares">{casas[i]}</span>
  </button>
{/snippet}

{#snippet monte(j: Lado)}
  <div class="deposito" data-jogador={j + 1} role="img" aria-label="Depósito de {nomes[j]}: {estado.casas[deposito(j)]}">
    <span class="conta-grande numeros-tabulares">{casas[deposito(j)]}</span>
    <span class="dono">{nomes[j]}</span>
  </div>
{/snippet}

<div class="ja-centro">
  <div class="mancala" data-mesa={mesa || undefined}>
    <div class="fileira cima" data-jogador={emCima + 1}>{#each fileira(emCima).reverse() as i (i)}{@render casa(i)}{/each}</div>
    <div class="depositos">{@render monte(emCima)}{@render monte(embaixo)}</div>
    <div class="fileira" data-jogador={embaixo + 1}>{#each fileira(embaixo) as i (i)}{@render casa(i)}{/each}</div>
  </div>
</div>

<style>
  .mancala {
    display: flex; flex-direction: column; gap: var(--e-3); width: calc(100% - 2 * var(--grade-margem-compacta)); max-width: 520px; margin-inline: auto; padding: var(--e-3) var(--e-2); box-sizing: border-box;
    border-radius: 28px; background: var(--superficie-elevada); box-shadow: var(--sombra-relevo);
  }
  .fileira { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
  .fileira[data-jogador="1"] { --cor: var(--primaria); --cor-texto: var(--primaria-texto); }
  .fileira[data-jogador="2"] { --cor: var(--secundaria); --cor-texto: var(--secundaria-texto); }
  .casa { display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 76px; padding: 2px; border: 0; background: none; color: var(--texto); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .cima .casa { flex-direction: column-reverse; }
  .casa:disabled { cursor: default; }
  .cova {
    display: block; width: 100%; aspect-ratio: 1; box-sizing: border-box; border-radius: 50%; border: 2px solid var(--borda);
    background: var(--fundo); box-shadow: inset 0 3px 6px rgb(0 0 0 / 0.3); transition: border-color 0.15s;
  }
  .casa:not(:disabled) .cova { border-color: var(--cor); }
  .casa:not(:disabled):active .cova { background: color-mix(in oklab, var(--cor) 22%, var(--fundo)); }
  .casa[data-ultima] .cova { outline: 2px dashed var(--cor-texto); outline-offset: 1px; }
  .cova svg { display: block; width: 100%; height: 100%; }
  .cova :global(circle) { stroke: var(--fundo); stroke-width: 1.5; fill: var(--primitive-color-copper-action); }
  .cova :global(.s1) { fill: var(--primitive-color-gold-action); }
  .cova :global(.s2) { fill: var(--primitive-color-fern-action); }
  .conta { font: 700 17px/22px var(--font-interface); }
  .depositos { display: grid; grid-template-columns: 1fr 1fr; gap: var(--e-2); }
  .deposito { display: flex; align-items: center; justify-content: center; gap: var(--e-2); min-height: 64px; padding: var(--e-2); border-radius: 32px; background: var(--fundo); box-shadow: inset 0 3px 6px rgb(0 0 0 / 0.3); border: 2px solid var(--primaria); min-width: 0; }
  .deposito[data-jogador="2"] { border-color: var(--secundaria); }
  .conta-grande { font: 700 28px/32px var(--font-interface); }
  .dono { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 500 14px/18px var(--font-interface); color: var(--texto-2); }
  .mancala[data-mesa] .cima .conta, .mancala[data-mesa] .deposito:first-child > * { rotate: 180deg; }
  .mancala[data-mesa] .deposito:first-child { flex-direction: row-reverse; }
</style>
