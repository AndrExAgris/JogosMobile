<script lang="ts">
  /**
   * Ícone de um jogo (ou de uma categoria) num quadro. O estilo do quadro e a cor vêm das
   * preferências (`data-ja-icone` e `data-ja-cor-icone` na raiz, ver app.css): com "cor do acento"
   * todos usam a primária; com "cor por categoria", a cor fixa da categoria do jogo.
   */
  import { Icone } from '@ja/ui';
  import { COR_CATEGORIA, ICONE_CATEGORIA, ICONE_JOGO, svgIcone } from './icones.ts';
  import { grupoDoJogo } from './registro.ts';

  let { id = '', icone = 'device-gamepad-2', categoria = '' }: { id?: string; icone?: string; categoria?: string } = $props();
  const cat = $derived(categoria || grupoDoJogo(id)?.id || '');
  const svg = $derived(svgIcone(categoria ? ICONE_CATEGORIA[categoria] : ICONE_JOGO[id]));
  const cor = $derived(COR_CATEGORIA[cat] ?? 'orange');
</script>

<span class="quadro-icone ja-icone-quadro" data-categoria={cor} style="--cor-categoria: var(--primitive-color-{cor}-action)" aria-hidden="true">
  {#if svg}{@html svg}{:else}<Icone nome={icone} />{/if}
</span>
