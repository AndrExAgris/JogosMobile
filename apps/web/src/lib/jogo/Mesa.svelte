<script lang="ts">
  /*
   * Mesa (22/12/2026): jogos de informação aberta a dois (ou mais) no mesmo aparelho, com o celular
   * deitado na mesa e um jogador de cada lado. O tabuleiro fica parado no meio (nunca gira a cada
   * jogada) e cada lado da tela fica virado para quem senta ali: nome, vez, pontos ou peças, aviso da
   * vez e os botões (Desfazer, Lançar dados, Passar...). Fora da mesa (contra o computador), mostra a
   * faixa de jogadores e o aviso de sempre.
   */
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import Jogadores from './Jogadores.svelte';
  import Status from './Status.svelte';

  interface Props {
    /** Ligada nos jogos de mesa a dois ou mais no mesmo aparelho. */
    ativa: boolean;
    nomes: string[];
    /** Índice de quem joga agora (−1 no fim). */
    vez: number;
    pontos?: (number | string)[];
    pensando?: boolean;
    /**
     * Quem senta do lado de cima e de baixo, na ordem em que aparecem na tela, da esquerda para a
     * direita (como no tabuleiro). O padrão é o jogador 2 em cima e o resto embaixo.
     */
    emCima?: number[];
    embaixo?: number[];
    /** Classe da cor de cada jogador (ex.: `ja-cor-2`), quando não é a primária e a secundária. */
    cores?: string[];
    /** Aviso da vez (ex.: "Xeque!"): na mesa, aparece no lado de quem joga. Sem ele, fora da mesa não reserva a linha. */
    status?: string;
    /** Conteúdo a mais no painel de cada jogador, sempre à vista (peças tomadas, peças fora). */
    lado?: Snippet<[number]>;
    /** Botões da vez (Lançar dados, Passar), no lado de quem joga, numa linha inteira. */
    acoes?: Snippet<[number]>;
    /** Desfazer, um em cada lado (na mesa, o jogo tira o Desfazer do rodapé). */
    aoDesfazer?: () => void;
    podeDesfazer?: boolean;
    children: Snippet;
  }
  let { ativa, nomes, vez, pontos, pensando = false, emCima = [1], embaixo, cores, status, lado, acoes, aoDesfazer, podeDesfazer = false, children }: Props = $props();
  const cima = $derived(emCima.filter((i) => i < nomes.length));
  const baixo = $derived(embaixo ?? nomes.map((_, i) => i).filter((i) => !cima.includes(i)));
</script>

{#snippet ladoDaMesa(quem: number[], virado: boolean)}
  <!-- O lado de cima é girado inteiro: a lista vai ao contrário para a ordem na tela bater com o tabuleiro. -->
  <div class="ja-mesa-lado" data-virado={virado || undefined} role="group" aria-label={virado ? 'Lado de cima' : 'Lado de baixo'}>
    <div class="ja-mesa-jogadores">
      {#each virado ? [...quem].reverse() : quem as i (i)}
        <div class={['ja-mesa-jogador', cores?.[i]]} data-jogador={i + 1} data-cor={cores?.[i] ? '' : undefined} aria-current={vez === i ? 'true' : undefined}>
          <div class="ja-mesa-linha">
            <span class="ja-jogador-marca" aria-hidden="true"></span>
            <span class="ja-mesa-nome">{nomes[i]}</span>
            {#if pontos}<span class="ja-mesa-pontos numeros-tabulares">{pontos[i]}</span>{/if}
            {#if vez === i && quem.length === 1}<span class="ja-mesa-vez">Sua vez</span>{/if}
          </div>
          {@render lado?.(i)}
        </div>
      {/each}
      {#if aoDesfazer}
        <button class="botao botao-icone ja-mesa-desfazer" type="button" aria-label="Desfazer" disabled={!podeDesfazer} onclick={aoDesfazer}><Icone nome="arrow-back-up" /></button>
      {/if}
    </div>
    {#if quem.includes(vez)}
      {#if status}<p class="ja-mesa-status" aria-live="polite">{status}</p>{/if}
      {#if acoes}<div class="ja-mesa-acoes">{@render acoes(vez)}</div>{/if}
    {/if}
  </div>
{/snippet}

{#if ativa}
  {@render ladoDaMesa(cima, true)}
  {@render children()}
  {@render ladoDaMesa(baixo, false)}
{:else}
  <Jogadores {nomes} {vez} {pontos} {pensando} {cores} />
  {#if status !== undefined}<Status texto={status} />{/if}
  {@render children()}
{/if}

<style>
  .ja-mesa-lado { display: flex; flex-direction: column; gap: var(--e-2); padding-inline: var(--grade-margem-compacta); }
  .ja-mesa-lado[data-virado] { transform: rotate(180deg); }
  .ja-mesa-jogadores { display: flex; gap: var(--e-2); align-items: flex-start; }
  .ja-mesa-jogador {
    flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: var(--e-1); padding: var(--e-1) var(--e-2);
    border: var(--borda-fina) solid transparent; border-radius: var(--raio-controle); color: var(--texto-2);
    transition: background var(--duracao) var(--curva), border-color var(--duracao) var(--curva);
  }
  .ja-mesa-jogador[aria-current="true"] { color: var(--texto); border-color: var(--borda-controle); background: var(--superficie-elevada); box-shadow: var(--sombra-relevo); }
  .ja-mesa-linha { display: flex; align-items: center; gap: var(--e-2); min-height: 28px; }
  .ja-mesa-jogador[data-jogador="1"] .ja-jogador-marca { background: var(--primaria); }
  .ja-mesa-jogador[data-jogador="2"] .ja-jogador-marca { background: var(--secundaria); }
  .ja-mesa-jogador[data-cor] .ja-jogador-marca { background: var(--peca); }
  .ja-mesa-nome { flex: 1; min-width: 0; font: 600 15px/20px var(--font-interface); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ja-mesa-pontos { flex: none; font: 600 14px/20px var(--font-interface); color: var(--texto); }
  .ja-mesa-vez { flex: none; padding: 1px 6px; border-radius: var(--raio-controle); background: var(--primaria-fundo); color: var(--primaria-texto); font: 600 12px/18px var(--font-interface); }
  .ja-mesa-jogador[data-jogador="2"]:not([data-cor]) .ja-mesa-vez { background: var(--secundaria-fundo); color: var(--secundaria-texto); }
  .ja-mesa-desfazer { flex: none; align-self: center; }
  .ja-mesa-status { margin: 0; color: var(--texto); font: 500 14px/19px var(--font-interface); text-align: center; }
  .ja-mesa-acoes { display: flex; justify-content: center; gap: var(--e-2); flex-wrap: wrap; }
</style>
