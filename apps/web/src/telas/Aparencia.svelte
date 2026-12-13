<script lang="ts">
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import Tela from '../lib/Tela.svelte';
  import Miniatura from '../jogos/Miniatura.svelte';
  import { mudarPreferencia, pref } from '../lib/preferencias.svelte.ts';

  // A Aparência do Open Design 2.0 (cor de destaque, OLED, profundidade ao toque, animações e
  // densidade) é montada pelo script dele dentro de [data-od-aparencia], igual em todos os projetos.
  onMount(() => window.OpenDesign.montarAparencia());
</script>

<Tela titulo="Aparência" voltarPara="/mais">
  <section class="grupo-config">
    <div class="pilha" data-od-aparencia></div>
  </section>
  <section class="grupo-config">
    <h2 class="grupo-config-titulo">Ícones dos jogos</h2>
    <div class="ja-amostra-icones" aria-hidden="true">
      {#each ['sudoku', 'cruzadas', 'perguntas', 'paciencia', 'xadrez'] as id (id)}<span class="ja-amostra-icone"><Miniatura {id} /></span>{/each}
    </div>
    <div class="lista-config">
      <div class="linha-config linha-config-empilhada">
        <Icone nome="square-rounded" />
        <span class="linha-texto"><span class="linha-titulo">Estilo do quadro</span><span class="linha-descricao">Fundo escuro com o ícone colorido, ou fundo colorido com o ícone escuro</span></span>
        <div class="segmentado" role="group" aria-label="Estilo do quadro">
          <button type="button" aria-pressed={pref.estiloIcone === 'escuro'} onclick={() => mudarPreferencia('estiloIcone', 'escuro')}>Escuro com ícone vivo</button>
          <button type="button" aria-pressed={pref.estiloIcone === 'colorido'} onclick={() => mudarPreferencia('estiloIcone', 'colorido')}>Fundo colorido</button>
        </div>
      </div>
      <div class="linha-config linha-config-empilhada">
        <Icone nome="color-swatch" />
        <span class="linha-texto"><span class="linha-titulo">Cor dos ícones</span><span class="linha-descricao">Todos na cor principal, ou uma cor para cada categoria</span></span>
        <div class="segmentado" role="group" aria-label="Cor dos ícones">
          <button type="button" aria-pressed={pref.corIcone === 'acento'} onclick={() => mudarPreferencia('corIcone', 'acento')}>Cor do acento</button>
          <button type="button" aria-pressed={pref.corIcone === 'categoria'} onclick={() => mudarPreferencia('corIcone', 'categoria')}>Cor por categoria</button>
        </div>
      </div>
    </div>
  </section>
</Tela>
