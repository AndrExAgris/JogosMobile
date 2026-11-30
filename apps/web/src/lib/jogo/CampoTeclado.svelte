<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';

  /**
   * Campo de busca com o teclado do sistema e sugestões em botões, preso ao pé da tela. Quando o
   * teclado abre, a tela encolhe (ver `ligarTeclado`) e o campo fica logo acima dele. Tocar numa
   * sugestão não tira o foco do campo, então o teclado não fecha entre um palpite e outro.
   */
  interface Sugestao { id: string | number; titulo: string; sub?: string }
  interface Props {
    texto: string;
    dica: string;
    rotulo: string;
    erro?: string;
    sugestoes: Sugestao[];
    aoEscolher: (id: string | number) => void;
    /** Enter: sem isto, escolhe a única sugestão. */
    aoEnviar?: () => void;
    desabilitado?: boolean;
    /** Botões extras ao lado do campo. */
    extra?: Snippet;
  }
  let { texto = $bindable(''), dica, rotulo, erro = $bindable(''), sugestoes, aoEscolher, aoEnviar, desabilitado = false, extra }: Props = $props();
  let campo = $state<HTMLInputElement>();

  function enviar(ev: SubmitEvent) {
    ev.preventDefault();
    if (desabilitado || !texto.trim()) return;
    erro = '';
    if (aoEnviar) aoEnviar();
    else if (sugestoes.length === 1) aoEscolher(sugestoes[0].id);
    else if (sugestoes.length) erro = 'Escolha uma das sugestões.';
  }
  /** Mantém o foco no campo (e o teclado aberto) ao tocar num botão. */
  const manterFoco = (ev: PointerEvent) => { if (document.activeElement === campo) ev.preventDefault(); };
</script>

<form class="ja-campo-pais" onsubmit={enviar}>
  {#if sugestoes.length && texto.trim()}
    <div class="ja-sugestoes-chips" role="listbox" aria-label="Sugestões">
      {#each sugestoes as p (p.id)}
        <button class="botao ja-sugestao" type="button" role="option" aria-selected="false" onpointerdown={manterFoco} onclick={() => aoEscolher(p.id)}>
          <span>{p.titulo}</span>{#if p.sub}<small>{p.sub}</small>{/if}
        </button>
      {/each}
    </div>
  {:else if texto.trim().length >= 2}
    <p class="ja-dica">Nada encontrado com “{texto.trim()}”.</p>
  {/if}
  <div class="campo" data-estado={erro ? 'erro' : undefined}>
    <div class="ja-campo-linha">
      <div class="ja-campo-entrada">
        <input bind:this={campo} class="entrada" type="text" bind:value={texto} placeholder={dica} aria-label={rotulo} disabled={desabilitado}
          autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="send" oninput={() => (erro = '')} />
        {#if texto}<button class="botao botao-terciario botao-icone ja-campo-limpar" type="button" aria-label="Limpar" onpointerdown={manterFoco} onclick={() => { texto = ''; erro = ''; campo?.focus(); }}><Icone nome="x" /></button>{/if}
      </div>
      <button class="botao botao-primario botao-icone" type="submit" aria-label="Enviar" disabled={desabilitado || !texto.trim()} onpointerdown={manterFoco}><Icone nome="send" /></button>
      {@render extra?.()}
    </div>
    {#if erro}<span class="mensagem mensagem-erro"><Icone nome="alert-triangle" pequeno />{erro}</span>{/if}
  </div>
</form>
