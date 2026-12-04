<script lang="ts">
  /*
   * Fim de partida, preso ao pé da tela: resultado, tempo e erros (quando houver) e os botões
   * "De novo" (mesmas regras) e "Mudar opções" (volta à tela antes do jogo). Vibra, toca o som
   * (se ligado) e, na vitória, faz uma animação curta.
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sentir } from '../sensacao.ts';

  interface Props {
    tipo: 'vitoria' | 'derrota' | 'empate' | 'info';
    titulo: string;
    texto?: string;
    /** Detalhes em números (ex.: [['Tempo', '3:21'], ['Erros', '1']]). */
    detalhes?: [string, string][];
    rotulo?: string;
    aoNova: () => void;
    /** Repete com as mesmas regras; sem ele, só aparece o botão principal. */
    aoDeNovo?: () => void;
  }
  let { tipo, titulo, texto, detalhes = [], rotulo = 'Nova partida', aoNova, aoDeNovo }: Props = $props();
  const dados = $derived(
    tipo === 'vitoria' ? { cor: 'sucesso', icone: 'circle-check' }
    : tipo === 'derrota' ? { cor: 'erro', icone: 'alert-triangle' }
    : { cor: 'info', icone: 'info-circle' },
  );
  onMount(() => sentir(tipo === 'vitoria' ? 'vitoria' : tipo === 'derrota' ? 'derrota' : 'peca'));
</script>

<div class="ja-fim" data-tipo={tipo}>
  {#if tipo === 'vitoria'}
    <div class="ja-confete" aria-hidden="true">{#each Array(14) as _, k (k)}<i style="--k:{k}"></i>{/each}</div>
  {/if}
  <div class="aviso" data-tipo={dados.cor} role="status">
    <Icone nome={dados.icone} />
    <div>
      <p class="aviso-titulo">{titulo}</p>
      {#if texto}<p>{texto}</p>{/if}
      {#if detalhes.length}
        <p class="ja-fim-detalhes">{#each detalhes as [n, v] (n)}<span>{n}: <strong>{v}</strong></span>{/each}</p>
      {/if}
    </div>
  </div>
  <div class="grupo-acoes">
    {#if aoDeNovo}
      <button class="botao" type="button" onclick={aoNova}><Icone nome="adjustments-horizontal" /><span>Mudar opções</span></button>
      <button class="botao botao-primario" type="button" onclick={aoDeNovo}><Icone nome="refresh" /><span>De novo</span></button>
    {:else}
      <button class="botao botao-primario" type="button" onclick={aoNova}><Icone nome="refresh" /><span>{rotulo}</span></button>
    {/if}
  </div>
</div>
