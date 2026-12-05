<script lang="ts">
  /** Gamão no multiplayer: cada um vê a própria casa embaixo, à direita. */
  import { Icone } from '@ja/ui';
  import { movimentosGamao, pips, type Movimento } from '@ja/nucleo-tabuleiro/gamao';
  import type { AcaoGamao, EstadoGamaoMulti } from '@ja/multi/jogos';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import TabuleiroGamao from './TabuleiroGamao.svelte';

  let { estado: e, assento, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoGamaoMulti, EstadoGamaoMulti, AcaoGamao> = $props();
  const eu = $derived((assento === 1 ? 1 : 0) as 0 | 1);
  const outro = $derived((eu === 0 ? 1 : 0) as 0 | 1);
  const movs = $derived(minhaVez && !terminou && e.dados.length ? movimentosGamao(e) : []);
  function mover(m: Movimento) { agir({ de: m.de, para: m.para, dado: m.dado }); }
  const aviso = $derived.by(() => {
    if (terminou) return '';
    if (e.passou) return `${e.passou.de === eu ? 'Você tirou' : `${nomes[e.passou.de]} tirou`} ${e.passou.dados.join(' e ')}, sem movimento: a vez passou.`;
    if (minhaVez && !e.dados.length) return 'Sua vez: lance os dados.';
    if (minhaVez) return `Mova: ${e.dados.join(', ')}.`;
    return `Vez de ${nomes[e.vez]}.`;
  });
</script>

<Status texto={aviso} />
<div class="ja-centro"><TabuleiroGamao {e} {eu} {movs} aoMover={mover} /></div>
<div class="ja-rodape-jogo">
  <span class="ja-placar-item">Você <span class="ja-numero">{pips(e, eu)}</span> · {nomes[outro]} <span class="ja-numero">{pips(e, outro)}</span></span>
  <button class="botao botao-primario" type="button" disabled={!minhaVez || e.dados.length > 0 || terminou} onclick={() => agir({ lancar: true })}><Icone nome="dice-5" /><span>Lançar</span></button>
</div>
