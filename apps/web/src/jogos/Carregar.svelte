<script lang="ts">
  import { untrack, type Component } from 'svelte';
  import { acharJogo } from './registro.ts';
  import NaoEncontrada from '../telas/NaoEncontrada.svelte';
  import { inicio } from '../lib/inicio.svelte.ts';
  import Carregando from '../lib/Carregando.svelte';

  let { id }: { id: string } = $props();
  const item = $derived(acharJogo(id));
  let Comp = $state<Component | null>(null);
  let falhou = $state(false);

  $effect(() => {
    const atual = item;
    Comp = null;
    falhou = false;
    if (!atual?.carregar) return;
    untrack(() => inicio.abriu(atual.id));
    atual.carregar().then((m) => (Comp = m.default)).catch(() => (falhou = true));
  });
</script>

{#if !item?.carregar || falhou}
  <NaoEncontrada />
{:else if Comp}
  <Comp />
{:else}
  <div class="ja-carregando-tela"><Carregando texto="Abrindo o jogo…" /></div>
{/if}
