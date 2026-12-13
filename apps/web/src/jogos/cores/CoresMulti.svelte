<script lang="ts">
  /** Pistas de Cor no multiplayer: o alvo só no celular de quem dá a dica; cada um marca no próprio. */
  import { Icone } from '@ja/ui';
  import type { AcaoCores, EstadoCores } from '@ja/multi/jogos';
  import { CORES, nomeCasa } from '@ja/nucleo-trivia/cores';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import { vibrar } from '../../lib/jogo/partida.ts';
  import GradeCores from './GradeCores.svelte';

  let { estado, assento, agir, terminou, nomes }: PropsTabuleiro<EstadoCores, EstadoCores, AcaoCores> = $props();
  const acabou = $derived(terminou || estado.atual >= estado.rodadas.length);
  const r = $derived(estado.rodadas[Math.min(estado.atual, estado.rodadas.length - 1)]);
  const souDador = $derived(r.dador === assento);
  const etapa = $derived(estado.fase === 'marca2' || estado.fase === 'pista2' ? 1 : 0);
  let escolhida = $state<number | null>(null);
  let vendoAlvo = $state(false);
  $effect(() => { void estado.fase; void estado.atual; escolhida = null; vendoAlvo = false; });
  const revelado = $derived(estado.fase === 'revelado');
  const curto = (i: number) => (i === assento ? 'Eu' : (nomes[i] ?? `J${i + 1}`).slice(0, 2));
  // Marcas de etapas já fechadas (todos marcaram), as minhas sempre.
  const marcas = $derived(estado.marcas.flatMap((m, i) => m.map((casa, k) => ({ casa, k, i }))
    .filter((x) => x.casa !== null && (x.i === assento || revelado || x.k < etapa))
    .map((x) => ({ casa: x.casa as number, rotulo: curto(x.i), minha: x.i === assento }))));
  const minha = $derived(assento >= 0 ? estado.marcas[assento]?.[etapa] ?? null : null);
  const marcando = $derived((estado.fase === 'marca1' || estado.fase === 'marca2') && !souDador && assento >= 0 && minha === null && !acabou);
  const texto = $derived(
    acabou ? '' : estado.fase === 'pista1' || estado.fase === 'pista2'
      ? (souDador ? (etapa === 0 ? 'Diga uma palavra para a cor-alvo.' : 'Dê a segunda dica, de até duas palavras.') : `${nomes[r.dador] ?? 'Alguém'} vai dar ${etapa === 0 ? 'a dica' : 'a segunda dica'}.`)
      : estado.fase === 'revelado' ? 'Alvo revelado.'
      : souDador ? 'Esperando as marcas.' : minha !== null ? 'Marcado. Esperando os outros.' : `Marque ${etapa === 0 ? 'uma casa' : 'a segunda casa'}.`,
  );
</script>

<div class="ja-escala-tela">
  <div class="ja-escala-topo"><span>Rodada {Math.min(estado.atual + 1, estado.rodadas.length)} de {estado.rodadas.length}</span><span>Seus pontos: <strong>{assento >= 0 ? estado.pontos[assento] : 0}</strong></span></div>
  <Status {texto} />
  {#if souDador && !acabou && !revelado}
    <div class="ja-cor-alvo"><i style="background: {CORES[r.alvo]}"></i><span>Sua cor-alvo<strong>Casa {nomeCasa(r.alvo)}</strong></span></div>
  {:else if revelado}
    <div class="ja-cor-alvo"><i style="background: {CORES[r.alvo]}"></i><span>Era a casa<strong>{nomeCasa(r.alvo)}</strong></span></div>
  {/if}
  <GradeCores alvo={revelado || souDador ? r.alvo : null} {marcas} escolhida={marcando ? escolhida : null} interativo={marcando} aoTocar={(c) => (escolhida = c)} />
  {#if !acabou}
    {#if (estado.fase === 'pista1' || estado.fase === 'pista2') && souDador}
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => { vibrar(15); agir({ tipo: 'dei-dica' }); }}><Icone nome="message-circle" /><span>{etapa === 0 ? 'Dei a dica' : 'Dei a segunda dica'}</span></button>
    {:else if marcando}
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={escolhida === null} onclick={() => escolhida !== null && agir({ tipo: 'marcar', casa: escolhida })}>
        <Icone nome="check" /><span>{escolhida === null ? 'Toque numa casa' : `Marcar ${nomeCasa(escolhida)}`}</span>
      </button>
    {:else if revelado}
      <div class="ja-ganhos">{#each estado.ganhos as g, i (i)}{#if !estado.saiu.includes(i)}<span>{i === assento ? 'Você' : nomes[i]}: <b>+{g}</b></span>{/if}{/each}</div>
      {#if souDador}<button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => agir({ tipo: 'proxima' })}><Icone nome="arrow-right" /><span>{estado.atual + 1 >= estado.rodadas.length ? 'Terminar' : 'Próxima rodada'}</span></button>{/if}
    {/if}
  {/if}
</div>
