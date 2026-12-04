<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import Tela from '../Tela.svelte';
  import Dialogo from './Dialogo.svelte';
  import { rota } from '../rotas.svelte.ts';
  import { acharJogo, grupoDoJogo } from '../../jogos/registro.ts';
  import Miniatura from '../../jogos/Miniatura.svelte';

  interface Props {
    titulo: string;
    /** Parágrafos do "Como jogar". */
    comoJogar: string[];
    /** Botão de reiniciar (nova partida) no canto direito da barra superior. */
    aoNova?: () => void;
    ajudaAberta?: boolean;
    /** Exemplo desenhado (mini tabuleiro) no alto do "Como jogar". */
    exemplo?: Snippet;
    children: Snippet;
  }
  let { titulo, comoJogar, aoNova, ajudaAberta = $bindable(false), exemplo, children }: Props = $props();
  // Sem tela anterior (link direto), o voltar leva à categoria do jogo.
  const idJogo = rota.caminho.replace(/^\/jogo\//, '').split('?')[0];
  const grupo = grupoDoJogo(idJogo);
  const item = acharJogo(idJogo);
  const voltarPara = grupo ? `/categoria/${grupo.id}` : '/';
</script>

<Tela {titulo} {voltarPara} livre>
  {#snippet acoes()}
    {#if aoNova}
      <button class="botao botao-terciario botao-icone" type="button" aria-label="Reiniciar partida" title="Reiniciar partida" onclick={aoNova}>
        <Icone nome="refresh" />
      </button>
    {/if}
  {/snippet}
  <div class="ja-jogo">{@render children()}</div>
</Tela>

<Dialogo bind:aberto={ajudaAberta} titulo="Como jogar">
  <div class="ja-como-jogar">
    {#if exemplo}
      <div class="ja-como-exemplo">{@render exemplo()}</div>
    {:else if item}
      <div class="ja-como-topo"><Miniatura id={item.id} icone={item.icone} /><span><strong>{item.nome}</strong><small>{item.descricao}</small></span></div>
    {/if}
    {#each comoJogar as p, i (i)}<p>{p}</p>{/each}
  </div>
  {#snippet acoes()}
    <button class="botao botao-primario" type="button" onclick={() => (ajudaAberta = false)}><span>Entendi</span></button>
  {/snippet}
</Dialogo>
