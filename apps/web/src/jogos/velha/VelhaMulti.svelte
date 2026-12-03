<script lang="ts">
  /** Jogo da Velha no multiplayer (mesmo tabuleiro do jogo local). */
  import type { EstadoVelha } from '@ja/nucleo-tabuleiro/velha';
  import type { AcaoVelha } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import TabuleiroVelha from './TabuleiroVelha.svelte';

  let { estado, minhaVez, agir, terminou, assento }: PropsTabuleiro<EstadoVelha, EstadoVelha, AcaoVelha> = $props();
</script>

<Status texto={terminou ? '' : !minhaVez ? 'Vez do outro.' : `Sua vez (${assento === 0 ? 'X' : 'O'})${estado.modo === 'supremo' ? (estado.proximo < 0 ? ': qualquer tabuleiro aberto.' : ': jogue no tabuleiro destacado.') : '.'}`} />
<TabuleiroVelha e={estado} ativo={minhaVez && !terminou} aoTocar={(i) => agir({ i })} />
