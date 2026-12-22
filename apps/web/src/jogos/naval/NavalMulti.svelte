<script lang="ts">
  /**
   * Batalha Naval no multiplayer. Preparação: cada um monta a frota no próprio aparelho
   * (mesmos controles do jogo local) e toca em Pronto. Depois, o mar do outro em cima
   * (tocar atira, na sua vez) e a própria frota embaixo.
   */
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { LADO, NOMES_NAVIOS, afundado, casasDoNavio, colocar, faltam, navioEm, posicionar, type Mar, type Navio } from '@ja/nucleo-tabuleiro/naval';
  import type { AcaoNaval, EstadoNavalMulti, VisaoNaval } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import { vibrar } from '../../lib/sensacao.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { visao: v, minhaVez, agir, terminou, assento }: PropsTabuleiro<EstadoNavalMulti, VisaoNaval, AcaoNaval> = $props();

  // Frota sendo montada neste aparelho (só vai para a sala no Pronto).
  let navios = $state<Navio[]>([]);
  let escolhido = $state(0);
  let deitado = $state(true);
  const lista = $derived(faltam(navios));
  function mudar(n: Navio[]) {
    navios = n;
    escolhido = Math.min(escolhido, Math.max(0, faltam(n).length - 1));
  }
  function tocarPosicionar(i: number) {
    const ja = navios.find((n) => n.casas.includes(i));
    if (ja) {
      const resto = navios.filter((n) => n !== ja);
      deitado = ja.casas[1] - ja.casas[0] === 1;
      mudar(resto);
      escolhido = Math.max(0, faltam(resto).indexOf(ja.casas.length));
      return;
    }
    const t = lista[escolhido];
    if (!t) return;
    const x = i % LADO, y = Math.floor(i / LADO);
    const origem = casasDoNavio(t, i, deitado) ? i : deitado ? y * LADO + (LADO - t) : (LADO - t) * LADO + x;
    const novo = colocar(navios, t, origem, deitado);
    if (!novo) { avisar('Não cabe aí: os navios não podem se encostar.'); vibrar(40); return; }
    vibrar(15);
    mudar(novo);
  }
  const preparo: Mar = $derived({ navios, tiros: [] });

  const eu = $derived((assento === 1 ? 1 : 0) as 0 | 1);
  const ultimoEmMim = $derived(v.ultimo && v.ultimo.de !== eu ? v.ultimo.i : -1);
  const ultimoMeu = $derived(v.ultimo && v.ultimo.de === eu ? v.ultimo.i : -1);
  const status = $derived.by(() => {
    if (terminou || v.fase === 'fim') return '';
    if (v.fase === 'preparar') return v.pronto ? (v.outroPronto ? '' : 'Frota no mar. Esperando o outro posicionar a dele.') : lista.length ? 'Sua frota: toque onde o navio começa.' : 'Frota pronta. Toque num navio para mudar de lugar.';
    const u = v.ultimo;
    if (minhaVez) return u?.de === eu ? (u.resultado === 'afundou' ? 'Afundou! Atire de novo.' : 'Acertou! Atire de novo.') : u && u.de !== eu ? 'O outro errou. Sua vez de atirar.' : 'Toque no mar do outro para atirar.';
    return u?.de === eu && u.resultado === 'agua' ? 'Água. Vez do outro.' : u && u.de !== eu ? (u.resultado === 'agua' ? 'Vez do outro.' : 'O outro acertou e atira de novo.') : 'Vez do outro.';
  });
</script>

{#snippet grade(m: Mar, mostrarNavios: boolean, aoTocar: ((i: number) => void) | null, pequena: boolean, ultimo: number, acertos: Set<number> = new Set())}
  <div class="ja-naval" data-pequena={pequena || undefined} role="grid">
    {#each { length: LADO * LADO } as _, i (i)}
      {const navio = $derived(navioEm(m, i))}
      {const atingida = $derived(m.tiros.includes(i))}
      {const afund = $derived(navio && afundado(m, navio))}
      {const acertoOculto = $derived((k: number) => acertos.has(k))}
      <button type="button" class="ja-naval-casa" disabled={!aoTocar || atingida}
        data-navio={(navio && (mostrarNavios || afund)) || undefined}
        data-agua={(atingida && !navio && !acertoOculto(i)) || undefined}
        data-acerto={(atingida && (navio || acertoOculto(i))) || undefined}
        data-afundado={afund || undefined}
        data-ultimo={ultimo === i || undefined}
        aria-label="{String.fromCharCode(65 + Math.floor(i / LADO))}{(i % LADO) + 1}{atingida ? (navio || acertoOculto(i) ? ', acerto' : ', água') : ''}"
        onclick={() => aoTocar?.(i)}>
        {#if atingida && (navio || acertoOculto(i))}<Icone nome="x" />{:else if atingida}<span class="ja-naval-pingo"></span>{/if}
      </button>
    {/each}
  </div>
{/snippet}

{#if v.fase === 'preparar' && !v.pronto}
  <Status texto={status} />
  <div class="ja-centro">{@render grade(preparo, true, tocarPosicionar, false, -1)}</div>
  <div class="ja-naval-doca">
    <div class="ja-naval-navios" role="group" aria-label="Navios que faltam">
      {#each lista as t, k (k)}
        <button type="button" class="ja-naval-peca" aria-pressed={escolhido === k} aria-label="{NOMES_NAVIOS[t]}, {t} casas" onclick={() => (escolhido = k)}>
          {#each { length: t } as _, c (c)}<span></span>{/each}
        </button>
      {:else}
        <span class="ja-dica">Todos os navios no mar.</span>
      {/each}
    </div>
    <button class="botao" type="button" disabled={!lista.length} onclick={() => (deitado = !deitado)} aria-label="Girar o navio"><Icone nome="rotate-clockwise" /><span>{deitado ? 'Deitado' : 'Em pé'}</span></button>
  </div>
  <div class="ja-botoes">
    <button class="botao" type="button" onclick={() => mudar(posicionar(sementeNova()))}><Icone nome="dice" /><span>Sortear</span></button>
    <button class="botao" type="button" disabled={!navios.length} onclick={() => mudar([])}><Icone nome="eraser" /><span>Limpar</span></button>
    <button class="botao botao-primario" type="button" disabled={lista.length > 0} onclick={() => agir({ tipo: 'frota', navios: $state.snapshot(navios) })}><Icone nome="check" /><span>Pronto</span></button>
  </div>
{:else if v.fase === 'preparar'}
  <Status texto={status} />
  <p class="ja-dica ja-dica-curta">Sua frota</p>
  <div class="ja-centro">{@render grade(v.meu, true, null, false, -1)}</div>
{:else}
  <Status texto={status} />
  <p class="ja-dica ja-dica-curta">Mar do outro · restam {v.restam[1 - eu]} navios</p>
  <div class="ja-centro">{@render grade(v.alvo, terminou || v.fase === 'fim', minhaVez ? (i) => agir({ tipo: 'tiro', i }) : null, false, ultimoMeu, new Set(v.acertos))}</div>
  <p class="ja-dica ja-dica-curta">Sua frota · restam {v.restam[eu]} navios</p>
  <div class="ja-centro">{@render grade(v.meu, true, null, true, ultimoEmMim)}</div>
{/if}
