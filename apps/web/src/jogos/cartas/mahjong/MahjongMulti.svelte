<script lang="ts">
  /** Mahjong em rede: a mesma mesa do jogo local; os lugares sem gente são do computador. */
  import type { AcaoMahjong, VisaoMahjong } from '@ja/nucleo-cartas/mahjong';
  import type { EstadoMahjongMulti } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../../lib/multi/tabuleiros.ts';
  import MesaMahjong from './MesaMahjong.svelte';

  let { visao, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoMahjongMulti, VisaoMahjong, AcaoMahjong> = $props();
  const robos = $derived(visao.robos ?? []);
  const todos = $derived([0, 1, 2, 3].map((j) => (robos.includes(j) ? `PC ${robos.indexOf(j) + 1}` : nomes[j] ?? `Lugar ${j + 1}`)));
</script>

<MesaMahjong e={visao} eu={assento} nomes={todos} ativo={minhaVez && !terminou} agir={(a) => agir(a)} />
