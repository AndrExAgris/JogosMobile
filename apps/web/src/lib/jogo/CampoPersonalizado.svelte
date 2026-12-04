<script lang="ts">
  import { Icone } from '@ja/ui';
  import type { Personalizado } from './personalizado.svelte.ts';

  let { p, rotulo = 'Tamanho', formato = (n: number) => `${n} × ${n}` }: { p: Personalizado; rotulo?: string; formato?: (n: number) => string } = $props();
  function mudar(d: number) {
    p.valor = Math.min(p.max, Math.max(p.min, p.valor + d));
    p.ativo = true;
  }
</script>

<label class="ja-regra">
  <span class="escolha"><input type="checkbox" bind:checked={p.ativo} /></span>
  <span class="linha-texto"><span class="linha-titulo">Usar {rotulo.toLowerCase()} personalizado</span><span class="linha-descricao">No lugar do nível escolhido, de {formato(p.min)} a {formato(p.max)}</span></span>
</label>
<div class="ja-passo" role="group" aria-label={rotulo}>
  <button class="botao botao-icone" type="button" aria-label="Diminuir" disabled={p.valor <= p.min} onclick={() => mudar(-1)}><Icone nome="minus" /></button>
  <span class="ja-passo-valor numeros-tabulares">{formato(p.valor)}</span>
  <button class="botao botao-icone" type="button" aria-label="Aumentar" disabled={p.valor >= p.max} onclick={() => mudar(1)}><Icone nome="plus" /></button>
</div>
