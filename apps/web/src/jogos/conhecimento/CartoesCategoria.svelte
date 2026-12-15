<script lang="ts">
  /**
   * Cartões das 6 categorias do Quiz (15/12/2026): o mesmo `.cartao-atalho` das categorias de jogos da tela
   * inicial, com o fundo na cor suave da categoria, o ícone na cor forte e o texto claro. Usado no Quiz e no
   * Quiz em grupo.
   */
  import { Icone } from '@ja/ui';
  import { CATEGORIAS } from '@ja/nucleo-trivia/perguntas';

  let { aoEscolher }: { aoEscolher: (c: string) => void } = $props();
  const ICONES: Record<string, string> = {
    Mundo: 'world', 'Artes e Entretenimento': 'movie', Sociedade: 'users', 'Ciência e Tecnologia': 'flask', 'Esporte e Lazer': 'ball-football', Variedades: 'sparkles',
  };
  const CORES: Record<string, string> = {
    Mundo: 'teal', 'Artes e Entretenimento': 'violet', Sociedade: 'copper', 'Ciência e Tecnologia': 'abyssal', 'Esporte e Lazer': 'emerald', Variedades: 'gold',
  };
</script>

<div class="ja-temas">
  {#each CATEGORIAS as c (c)}
    <button class="cartao-atalho ja-tema-cartao" type="button" data-categoria={CORES[c] ?? 'orange'} style="--cor-categoria: var(--primitive-color-{CORES[c] ?? 'orange'}-action)" onclick={() => aoEscolher(c)}>
      <span class="cartao-atalho-icone" aria-hidden="true"><Icone nome={ICONES[c] ?? 'help'} /></span>
      <span class="cartao-atalho-nome">{c}</span>
    </button>
  {/each}
</div>
