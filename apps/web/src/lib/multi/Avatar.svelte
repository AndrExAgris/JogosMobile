<script lang="ts">
  /** Imagem do jogador: a foto, ou a inicial do apelido sobre a cor escolhida. */
  import type { Perfil } from '@ja/multi';
  let { perfil, tamanho = 40 }: { perfil: Perfil; tamanho?: number } = $props();
  const inicial = $derived((perfil.apelido.trim()[0] ?? '?').toUpperCase());
</script>

<span class="ja-avatar ja-cor-{perfil.cor}" style="--lado:{tamanho}px" aria-hidden="true">
  {#if perfil.foto}<img src={perfil.foto} alt="">{:else}{inicial}{/if}
</span>
