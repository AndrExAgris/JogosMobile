<script lang="ts">
  import { usarNovas } from '../../../lib/jogo/novas.svelte.ts';
  /*
   * Mesa do Pife, a mesma no jogo local e no multiplayer: os outros em cima (cartas na mão e
   * batidas), monte e lixo no meio, a sua mão embaixo. Na vez: tocar no monte ou no lixo para
   * comprar; depois tocar numa carta para escolher e de novo (ou em Descartar) para descartar.
   * Os jogos já formados na mão ficam juntos, marcados com uma faixa da paleta `.ja-cor-N`.
   */
  import { Icone } from '@ja/ui';
  import { VITORIAS_PARTIDA, jogoValido, type AcaoPife, type CartaPife, type VisaoPife } from '@ja/nucleo-cartas/pife';
  import Carta from '../Carta.svelte';

  interface Props { e: VisaoPife; eu: number; nomes: string[]; agir: (a: AcaoPife) => void; ativo: boolean }
  let { e, eu, nomes, agir, ativo }: Props = $props();
  const nome = (s: number) => (s === eu ? 'Você' : nomes[s] ?? `Jogador ${s + 1}`);
  const carta = (c: CartaPife) => ({ n: c.n, v: c.v, aberta: true });
  const verso = { n: 0, v: 1, aberta: false };
  const minhaVez = $derived(ativo && e.vez === eu && e.vencedor === null && !e.fora[eu]);
  const mao = $derived(Array.isArray(e.maos[eu]) ? (e.maos[eu] as CartaPife[]) : []);
  const outros = $derived(Array.from({ length: e.jogadores }, (_, i) => (eu + i) % e.jogadores).filter((s) => s !== eu));
  const topo = $derived(e.lixo.at(-1) ?? null);
  const novas = usarNovas(() => mao.map((c) => `${c.n}-${c.v}`));
  let sel = $state<number | null>(null);
  $effect(() => { if (!minhaVez || !e.comprou) sel = null; });

  /** Jogos completos na mão (o máximo de trios disjuntos), para marcar: índice → número do jogo. */
  const grupos = $derived.by(() => {
    const m = mao;
    let melhor: number[][] = [];
    const busca = (livres: number[], achados: number[][]) => {
      if (achados.length > melhor.length) melhor = achados;
      if (melhor.length === 3) return;
      for (let a = 0; a < livres.length; a++) for (let b = a + 1; b < livres.length; b++) for (let c = b + 1; c < livres.length; c++) {
        const g = [livres[a], livres[b], livres[c]];
        if (jogoValido(g.map((i) => m[i]))) busca(livres.filter((x) => !g.includes(x)), [...achados, g]);
        if (melhor.length === 3) return;
      }
    };
    busca(m.map((_, i) => i), []);
    const r = new Map<number, number>();
    melhor.forEach((g, k) => g.forEach((i) => r.set(i, k)));
    return { jogo: r, ordem: [...melhor.flat(), ...m.map((_, i) => i).filter((i) => !r.has(i))] };
  });

  function tocarCarta(k: number) {
    if (!minhaVez || !e.comprou) return;
    if (sel === k) { agir({ tipo: 'descartar', carta: k }); sel = null; }
    else sel = k;
  }
  const recado = $derived.by(() => {
    if (e.vencedor !== null) return e.vencedor === eu ? 'Você venceu a partida!' : `${nome(e.vencedor)} venceu a partida`;
    if (e.batida) return `${nome(e.batida.assento)} bateu! Nova rodada.`;
    if (e.fora[eu]) return 'Você saiu da partida';
    if (!minhaVez) return `Vez de ${nome(e.vez)}`;
    if (!e.comprou) return 'Sua vez: compre do monte ou do lixo';
    return grupos.jogo.size === 9 ? 'Três jogos! Descarte a carta que sobra para bater' : 'Escolha a carta para descartar';
  });
</script>

<div class="ja-poquer pife">
  <div class="ja-truco-feltro pife-feltro">
    <div class="ja-poquer-outros" data-muitos style:--cols={Math.min(outros.length, 3)}>
      {#each outros as s (s)}
        <div class="ja-poquer-lugar" data-vez={(e.vez === s && e.vencedor === null) || undefined} data-fora={e.fora[s] || undefined}>
          <span class="ja-poquer-nome">{nome(s)}</span>
          <div class="pife-cartinhas">
            {#if !e.fora[s]}{#each { length: Math.min(typeof e.maos[s] === 'number' ? (e.maos[s] as number) : 0, 10) } as _, k (k)}<span class="pife-verso"></span>{/each}{/if}
          </div>
          <span class="ja-poquer-aposta">{e.fora[s] ? 'Saiu' : `${e.placar[s]} de ${VITORIAS_PARTIDA}`}</span>
        </div>
      {/each}
    </div>
    <div class="pife-meio">
    <div class="pife-centro">
      <button class="pife-pilha" type="button" disabled={!minhaVez || e.comprou} aria-label="Comprar do monte ({e.monte} cartas)" onclick={() => agir({ tipo: 'comprar', de: 'monte' })}>
        <Carta carta={verso} /><span class="pife-conta">{e.monte}</span>
      </button>
      <button class="pife-pilha" type="button" disabled={!minhaVez || e.comprou || !topo} aria-label="Pegar do lixo" onclick={() => agir({ tipo: 'comprar', de: 'lixo' })}>
        {#if topo}<Carta carta={carta(topo)} />{:else}<Carta carta={null} vazia="" />{/if}<span class="pife-conta">lixo</span>
      </button>
    </div>
    {#if e.batida}
        <div class="pife-batida" aria-label="Jogos da batida">
          {#each e.batida.jogos as g, k (k)}<span class="pife-jogo">{#each g as c, q (q)}<Carta carta={carta(c)} />{/each}</span>{/each}
        </div>
      {/if}
    </div>
    <div class="ja-truco-recado" aria-live="polite"><span class="ja-cassino-faixa">{recado}</span></div>
    <div class="pife-eu" data-vez={minhaVez || undefined}>
      <div class="pife-mao" style:--n={mao.length}>
        {#each grupos.ordem as k, pos (`${e.rodada}-${k}-${mao[k]?.n}-${mao[k]?.v}`)}
          {const c = $derived(mao[k])}
          <button type="button" data-sel={sel === k || undefined} data-nova={novas.tem(k) || undefined} data-jogo={grupos.jogo.get(k)} class={['pife-carta', grupos.jogo.get(k) === 0 && 'ja-cor-1', grupos.jogo.get(k) === 1 && 'ja-cor-0', grupos.jogo.get(k) === 2 && 'ja-cor-2']} data-separa={(pos > 0 && grupos.jogo.get(k) !== grupos.jogo.get(grupos.ordem[pos - 1])) || undefined} disabled={!minhaVez || !e.comprou} aria-pressed={sel === k} onclick={() => tocarCarta(k)}>
            <Carta carta={carta(c)} />
          </button>
        {/each}
      </div>
      <span class="ja-poquer-aposta">Você: {e.placar[eu]} de {VITORIAS_PARTIDA} batidas</span>
    </div>
  </div>
  <div class="ja-cassino-acoes">
    <div class="ja-cassino-botoes">
      <button class="botao botao-primario" type="button" disabled={!minhaVez || !e.comprou || sel === null} onclick={() => { if (sel !== null) { agir({ tipo: 'descartar', carta: sel }); sel = null; } }}>
        <Icone nome="arrow-down" /><span>Descartar</span>
      </button>
    </div>
  </div>
</div>

<style>
  .pife-feltro { min-width: 0; }
  .pife-feltro > :global(*) { min-width: 0; }
  .pife-meio { display: flex; flex-direction: column; justify-content: center; gap: 12px; }
  .pife-eu { container-type: inline-size; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .pife-cartinhas { display: flex; justify-content: center; height: 22px; }
  .pife-verso {
    width: 13px; height: 20px; margin-left: -8px; border-radius: 2px; background: var(--secundaria); box-shadow: 0 0 0 1px color-mix(in oklab, var(--ja-preta) 50%, transparent);
  }
  .pife-verso:first-child { margin-left: 0; }
  .pife-centro { display: flex; justify-content: center; gap: 22px; --carta-l: clamp(52px, 15vw, 70px); }
  .pife-pilha { position: relative; padding: 0; border: 0; background: none; display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .pife-pilha:not(:disabled) :global(.ja-carta) { box-shadow: 0 0 0 3px var(--primaria); }
  .pife-conta { font: 600 0.8rem/1 var(--font-interface); color: var(--ja-branca); opacity: 0.85; }
  .pife-batida { display: flex; justify-content: center; gap: 8px; --carta-l: clamp(26px, 8vw, 36px); }
  .pife-jogo { display: flex; }
  .pife-jogo :global(.ja-carta) + :global(.ja-carta) { margin-left: calc(var(--carta-l) * -0.45); }
  .pife-mao {
    --carta-l: min(64px, calc((100cqw - 6px) / (var(--n) * 0.62 + 0.38)));
    display: flex; justify-content: center; padding-top: 14px;
  }
  .pife-carta { padding: 0; border: 0; background: none; position: relative; transition: translate 0.12s ease-out; }
  .pife-carta + .pife-carta { margin-left: calc(var(--carta-l) * -0.38); }
  .pife-carta[data-separa] { margin-left: calc(var(--carta-l) * -0.2); }
  .pife-carta[data-sel] { translate: 0 -14px; }
  .pife-carta[data-sel] :global(.ja-carta) { box-shadow: 0 0 0 3px var(--primaria); }
  .pife-carta[data-nova]:not([data-sel]) :global(.ja-carta) { box-shadow: 0 0 0 3px var(--secundaria); }
  .pife-carta:disabled { opacity: 1; }
  .pife-carta[data-jogo]::after { content: ''; position: absolute; left: 3px; right: 3px; bottom: -6px; height: 4px; border-radius: 2px; background: var(--peca); }
</style>
