<script lang="ts">
  /*
   * Fim de partida num pop-up no centro da tela (pedido de 08/12/2026, igual em todos os jogos):
   * cartão neutro com "Vitória" (verde), "Derrota" (vermelho), "Empate" ou "Fim de jogo" (cor do
   * texto), o título próprio do jogo embaixo ("Novo recorde!", "Pretas venceram"), o texto, os
   * detalhes (tempo, erros) e os botões "Mudar opções" e "Novo jogo". "Ver tabuleiro" esconde o
   * pop-up e deixa um botão no pé para abrir de novo. Vibra, toca o som (se ligado) e, na vitória,
   * solta confete.
   */
  import { onMount, type Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sentir } from '../sensacao.ts';

  interface Props {
    /** 'info': partida sem vencedor nem perdedor (jogos de pontuação), aparece "Fim de jogo". */
    tipo: 'vitoria' | 'derrota' | 'empate' | 'info';
    titulo?: string;
    texto?: string;
    /** Detalhes em números (ex.: [['Tempo', '3:21'], ['Erros', '1']]). */
    detalhes?: [string, string][];
    rotulo?: string;
    /** Troca o cabeçalho padrão ("Você fez 120 pontos", "Concluído"). */
    cabecalho?: string;
    /** Confete e som de vitória também sem vencedor (recorde nos jogos de pontos). */
    festa?: boolean;
    aoNova?: () => void;
    /** Repete com as mesmas regras ("Novo jogo"); com ele, o aoNova vira "Mudar opções". */
    aoDeNovo?: () => void;
    /** Conteúdo extra no cartão (placar da sala no multiplayer). */
    children?: Snippet;
    /** Botões próprios no lugar de "Mudar opções" e "Novo jogo". */
    acoes?: Snippet;
  }
  let { tipo, titulo = '', texto, detalhes = [], rotulo = 'Novo jogo', cabecalho: proprio, festa = false, aoNova, aoDeNovo, children, acoes }: Props = $props();
  const CABECALHO = { vitoria: 'Vitória', derrota: 'Derrota', empate: 'Empate', info: 'Fim de jogo' } as const;
  const cabecalho = $derived(proprio ?? CABECALHO[tipo]);
  /** O título do jogo só aparece quando diz algo além do cabeçalho. */
  const subtitulo = $derived.by(() => {
    const t = titulo.trim().replace(/[!.]$/, '').toLowerCase();
    return t && t !== cabecalho.toLowerCase() && t !== 'empate' && t !== 'fim de jogo' ? titulo : '';
  });
  let aberto = $state(true);
  // O pop-up espera um instante (a última jogada aparece antes; ver .ja-fim no app.css) e o som vem com ele.
  onMount(() => {
    const espera = setTimeout(() => sentir(tipo === 'vitoria' || festa ? 'vitoria' : tipo === 'derrota' ? 'derrota' : 'peca'), 350);
    return () => clearTimeout(espera);
  });
</script>

{#if aberto}
  <div class="ja-fim-fundo" data-tipo={tipo}>
    {#if tipo === 'vitoria' || festa}
      <div class="ja-confete" aria-hidden="true">{#each Array(14) as _, k (k)}<i style="--k:{k}"></i>{/each}</div>
    {/if}
    <div class="ja-fim" role="dialog" aria-modal="true" aria-labelledby="ja-fim-t">
      <h2 class="ja-fim-cabecalho" id="ja-fim-t">{cabecalho}</h2>
      {#if subtitulo}<p class="ja-fim-titulo">{subtitulo}</p>{/if}
      {#if texto}<p class="ja-fim-texto">{texto}</p>{/if}
      {#if detalhes.length}
        <p class="ja-fim-detalhes">{#each detalhes as [n, v] (n)}<span><small>{n}</small><strong>{v}</strong></span>{/each}</p>
      {/if}
      {@render children?.()}
      <div class="ja-fim-acoes">
        {#if acoes}
          {@render acoes()}
        {:else if aoDeNovo}
          <button class="botao" type="button" onclick={aoNova}><Icone nome="adjustments-horizontal" /><span>Mudar opções</span></button>
          <button class="botao botao-primario" type="button" onclick={aoDeNovo}><Icone nome="refresh" /><span>Novo jogo</span></button>
        {:else if aoNova}
          <button class="botao botao-primario" type="button" onclick={aoNova}><Icone nome="refresh" /><span>{rotulo}</span></button>
        {/if}
      </div>
      <button class="botao botao-terciario ja-fim-ver" type="button" onclick={() => (aberto = false)}><Icone nome="eye" /><span>Ver tabuleiro</span></button>
    </div>
  </div>
{:else}
  <button class="botao ja-fim-reabrir" type="button" data-tipo={tipo} onclick={() => (aberto = true)}>
    <Icone nome="trophy" /><span>{proprio ? 'Ver resultado' : `${cabecalho}: ver resultado`}</span>
  </button>
{/if}
