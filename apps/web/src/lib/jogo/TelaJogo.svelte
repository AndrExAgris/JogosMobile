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
    /** Em jogo, sem a faixa comum: o "?" fica na barra superior. */
    ajudaNaBarra?: boolean;
    /** Reiniciar pergunta antes (há partida no meio). */
    confirmarNova?: boolean;
    ajudaAberta?: boolean;
    /** Exemplo desenhado (mini tabuleiro) no alto do "Como jogar". */
    exemplo?: Snippet;
    children: Snippet;
  }
  let { titulo, comoJogar, aoNova, ajudaNaBarra = false, confirmarNova = false, ajudaAberta = $bindable(false), exemplo, children }: Props = $props();
  let confirmando = $state(false);
  // Sem tela anterior (link direto), o voltar leva à categoria do jogo.
  const idJogo = rota.caminho.replace(/^\/jogo\//, '').split('?')[0];
  const grupo = grupoDoJogo(idJogo);
  const item = acharJogo(idJogo);
  const voltarPara = grupo ? `/categoria/${grupo.id}` : '/';
  // Exemplo de partida de cada jogo (no Difícil, quando há níveis), capturado por tools/como-jogar/capturar.mjs.
  // Só os endereços entram no pacote; a imagem carrega quando o "Como jogar" abre.
  const IMAGENS = import.meta.glob<string>('../../assets/como-jogar/*.webp', { eager: true, query: '?url', import: 'default' });
  const imagem = item ? IMAGENS[`../../assets/como-jogar/${item.id}.webp`] : undefined;
</script>

<Tela {titulo} {voltarPara} livre>
  {#snippet acoes()}
    {#if ajudaNaBarra}
      <button class="botao botao-terciario botao-icone" type="button" aria-label="Como jogar" title="Como jogar" onclick={() => (ajudaAberta = true)}><Icone nome="help-circle" /></button>
    {/if}
    {#if aoNova}
      <button class="botao botao-terciario botao-icone" type="button" aria-label="Reiniciar partida" title="Reiniciar partida" onclick={() => (confirmarNova ? (confirmando = true) : aoNova?.())}>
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
      {#if imagem && ajudaAberta}
        <figure class="ja-como-imagem"><img src={imagem} alt="Exemplo de partida de {item.nome}" width="360" height="454" loading="lazy" decoding="async" /><figcaption>Exemplo de partida</figcaption></figure>
      {/if}
    {/if}
    {#each comoJogar as p, i (i)}<p>{p}</p>{/each}
  </div>
  {#snippet acoes()}
    <button class="botao botao-primario" type="button" onclick={() => (ajudaAberta = false)}><span>Entendi</span></button>
  {/snippet}
</Dialogo>

<Dialogo bind:aberto={confirmando} titulo="Começar outra partida?">
  <p>A partida atual será descartada.</p>
  {#snippet acoes()}
    <button class="botao botao-terciario" type="button" onclick={() => (confirmando = false)}><span>Continuar jogando</span></button>
    <button class="botao botao-primario" type="button" onclick={() => { confirmando = false; aoNova?.(); }}><Icone nome="refresh" /><span>Outra partida</span></button>
  {/snippet}
</Dialogo>
