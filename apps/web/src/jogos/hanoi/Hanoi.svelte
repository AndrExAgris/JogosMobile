<script lang="ts">
  /*
   * Torre de Hanói: toque numa haste para pegar o disco de cima (ele sobe) e noutra para soltar.
   * Disco maior sobre menor não vale (a haste treme). Termina com a torre inteira noutra haste.
   */
  import { onDestroy, onMount } from 'svelte';
  import { minimoHanoi, moverHanoi, novaHanoi, podeMover, resolvidaHanoi, topo, type EstadoHanoi } from '@ja/nucleo-estado/hanoi';
  import Casca from '../../lib/jogo/Casca.svelte';
  import CampoPersonalizado from '../../lib/jogo/CampoPersonalizado.svelte';
  import { Personalizado } from '../../lib/jogo/personalizado.svelte.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, tremer } from '../../lib/jogo/partida.ts';

  const s = new Sessao<{ discos: number }, EstadoHanoi>('hanoi');
  const OPCOES = [
    { id: '4', titulo: 'Fácil', descricao: '4 discos, 15 movimentos no mínimo' },
    { id: '5', titulo: 'Médio', descricao: '5 discos, 31 movimentos no mínimo' },
    { id: '6', titulo: 'Difícil', descricao: '6 discos, 63 movimentos no mínimo' },
  ];
  const COMO = [
    'Leve a torre inteira para outra haste.',
    'Toque numa haste para pegar o disco de cima e depois na haste para onde ele vai. Só se move um disco por vez, e nunca um disco maior sobre um menor.',
    'O menor número de movimentos com n discos é 2ⁿ − 1: 15 com 4 discos, 31 com 5, 63 com 6. Dica: o menor disco anda a cada dois movimentos, sempre no mesmo sentido.',
  ];
  const pers = new Personalizado('hanoi', 3, 8, 7);

  let origem = $state(-1);
  let hastes = $state<HTMLButtonElement[]>([]);
  const e = $derived(s.estado);
  const discos = $derived(s.quebra?.discos ?? 0);

  function escolher(op: string) {
    const n = pers.tamanho(Number(op));
    origem = -1;
    void s.comecar(String(n), OPCOES.find((o) => o.id === String(n))?.titulo ?? `${n} discos`, () => ({ quebra: { discos: n }, estado: novaHanoi(n) }));
  }

  function tocar(i: number) {
    if (!e || s.terminou) return;
    if (origem < 0) { if (e.hastes[i].length) origem = i; return; }
    if (origem === i) { origem = -1; return; }
    if (!podeMover(e, origem, i)) { sentir('erro'); tremer(hastes[i]); return; }
    const novo = moverHanoi(e, origem, i);
    origem = -1;
    sentir('peca');
    s.mudar(novo);
    if (resolvidaHanoi(novo)) void s.terminar('vitoria');
  }

  // Desfazer ou trocar de partida solta o disco pego.
  $effect(() => { void s.estado; if (origem >= 0 && !s.estado?.hastes[origem]?.length) origem = -1; });

  const textoFim = $derived(e && s.terminou === 'vitoria' ? `${e.movimentos} movimentos; o mínimo é ${minimoHanoi(discos)}.` : undefined);

  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Torre de Hanói" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} {textoFim} tituloEscolha="Nível" tituloExtras="Personalizado" resumoExtras={pers.resumo((n) => `${n} discos`)}>
  {#snippet depoisDaEscolha()}<CampoPersonalizado p={pers} rotulo="Número de discos" formato={(n) => `${n} discos`} />{/snippet}
  {#snippet faixa()}
    {#if e}<span class="ja-placar-item"><span class="ja-numero">{e.movimentos}</span> / mín. {minimoHanoi(discos)}</span>{/if}
  {/snippet}
  {#if e}
    <div class="hanoi" style:--n={discos}>
      {#each e.hastes as h, i (i)}
        <button type="button" class="hanoi-haste" bind:this={hastes[i]} data-origem={origem === i || undefined}
          aria-label="Haste {i + 1}: {h.length ? `discos ${h.join(', ')}` : 'vazia'}{origem === i ? ', disco pego' : ''}" aria-pressed={origem === i} onclick={() => tocar(i)}>
          <span class="hanoi-pino" aria-hidden="true"></span>
          <span class="hanoi-pilha">
            {#each h as d, k (d)}
              <span class="hanoi-disco ja-cor-{(d - 1) % 10}" data-pego={(origem === i && k === h.length - 1) || undefined} style:--d={d}><span class="hanoi-num">{d}</span></span>
            {/each}
          </span>
          <span class="hanoi-base" aria-hidden="true"></span>
        </button>
      {/each}
    </div>
    <p class="hanoi-aviso" aria-live="polite">{origem >= 0 && e ? `Disco ${topo(e.hastes[origem])} pego: toque na haste de destino` : ' '}</p>
  {/if}
</Casca>

<style>
  .hanoi {
    --alto: clamp(16px, calc((var(--altura-tela, 100dvh) - 340px) / (var(--n) + 3.7)), 46px);
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; max-width: 520px; margin-inline: auto;
    padding-inline: var(--grade-margem-compacta); box-sizing: border-box;
  }
  .hanoi-haste {
    position: relative; display: flex; flex-direction: column; justify-content: flex-end; align-items: center;
    height: calc(var(--alto) * (var(--n) + 2.5)); padding: 0 0 12px; border: 0; border-radius: var(--raio-painel, 8px);
    background: transparent; cursor: pointer; -webkit-tap-highlight-color: transparent; container-type: inline-size;
  }
  .hanoi-haste[data-origem] { background: color-mix(in oklab, var(--primaria) 10%, transparent); }
  .hanoi-pino {
    position: absolute; bottom: 12px; left: 50%; translate: -50% 0; width: 8px; height: calc(var(--alto) * (var(--n) + 1.2));
    border-radius: 4px 4px 0 0; background: color-mix(in oklab, var(--texto) 35%, transparent);
  }
  .hanoi-base { position: absolute; bottom: 4px; left: 4%; right: 4%; height: 8px; border-radius: 4px; background: color-mix(in oklab, var(--texto) 35%, transparent); }
  .hanoi-pilha { position: relative; display: flex; flex-direction: column-reverse; align-items: center; gap: 2px; width: 100%; }
  .hanoi-disco {
    display: grid; place-items: center; height: var(--alto); box-sizing: border-box;
    width: calc(22% + (100% - 22%) * (var(--d) - 1) / max(var(--n) - 1, 1)); max-width: 100%;
    border-radius: 8px; background: var(--peca); color: var(--peca-sobre);
    box-shadow: inset 0 -3px 0 color-mix(in oklab, black 22%, transparent); transition: translate 0.12s ease-out;
  }
  .hanoi-disco[data-pego] { translate: 0 calc(var(--alto) * -1.4); box-shadow: 0 0 0 3px var(--primaria), inset 0 -3px 0 color-mix(in oklab, black 22%, transparent); }
  .hanoi-num { font: 700 calc(var(--alto) * 0.55) / 1 var(--font-interface); }
  .hanoi-aviso { min-height: 1.4em; margin: 10px 0 0; text-align: center; color: var(--texto-2); font: 500 14px/1.4 var(--font-interface); }
</style>
