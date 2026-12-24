<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { iaGamao, lancarGamao, moverGamao, movimentosGamao, novoGamao, passarGamao, pips, sortearInicio, valorVitoria, type EstadoGamao, type Movimento, type NivelGamao } from '@ja/nucleo-tabuleiro/gamao';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Status from '../../lib/jogo/Status.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { agendar } from '../../lib/jogo/ia.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import TabuleiroGamao from './TabuleiroGamao.svelte';

  interface Estado { jogo: EstadoGamao; inicioVez: EstadoGamao | null; aviso: string }
  const s = new Sessao<{ nivel: NivelGamao }, Estado>('gamao', { semRelogio: true });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Computador que ainda está aprendendo' },
    { id: 'medio', titulo: 'Médio', descricao: 'Computador que joga pela posição' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Pensa na sua resposta a cada lançamento' },
  ];
  const COMO = [
    'Você joga com as peças claras e anda no sentido do seu canto (embaixo, à direita). O computador anda ao contrário, com as escuras. Ganha quem tirar as 15 peças primeiro.',
    'Lance os dados e mova uma peça por dado: toque na pilha e depois no ponto destacado. Dados iguais valem quatro movimentos. É obrigatório usar o máximo de dados possível (e, se só der para usar um, o maior).',
    'Não dá para parar onde o outro tem 2 ou mais peças. Parar sobre uma peça sozinha do outro manda ela para a barra, e ela precisa entrar de novo pela casa do adversário antes de qualquer outro movimento.',
    'Com todas as peças na sua casa (os 6 pontos do canto), comece a tirá-las: toque na pilha e depois na bandeja à direita. Gamão: vencer antes de o outro tirar alguma peça vale 2; gamão duplo vale 3.',
  ];

  const e = $derived(s.estado?.jogo ?? null);
  const nivel = $derived(s.quebra?.nivel ?? 'medio');
  const minhaVez = $derived(!!e && e.vez === 0 && e.vencedor === null && !s.terminou);
  const movs = $derived(minhaVez && e && e.dados.length ? movimentosGamao(e) : []);

  function comecar(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => {
      const jogo = sortearInicio(novoGamao(), criarAleatorio(sementeNova()));
      const aviso = jogo.vez === 0 ? `Você começa, com ${jogo.dados.join(' e ')}.` : `O computador começa, com ${jogo.dados.join(' e ')}.`;
      return { quebra: { nivel: id as NivelGamao }, estado: { jogo, inicioVez: jogo.vez === 0 ? jogo : null, aviso } };
    });
  }

  const dado = () => 1 + Math.floor(Math.random() * 6);
  function aplicarJogo(jogo: EstadoGamao, aviso = '') {
    if (!s.estado) return;
    const inicioVez = jogo.vez === 0 && jogo.dados.length ? (s.estado.jogo.vez === 0 && s.estado.inicioVez ? s.estado.inicioVez : jogo) : null;
    s.mudar({ jogo, inicioVez, aviso }, false);
    if (jogo.vencedor !== null) void s.terminar(jogo.vencedor === 0 ? 'vitoria' : 'derrota');
  }
  function lancar() {
    if (!e || !minhaVez || e.dados.length) return;
    sentir('toque');
    const n = lancarGamao(e, dado(), dado());
    if (!movimentosGamao(n).length) { aplicarJogo(passarGamao(n), `Saiu ${n.lancados.join(' e ')}: sem movimento, a vez passa.`); return; }
    aplicarJogo(n);
  }
  function mover(m: Movimento) {
    if (!e || !minhaVez) return;
    const n = moverGamao(e, m);
    if (!n) return;
    sentir(n.barra[1] > e.barra[1] ? 'acerto' : 'peca');
    aplicarJogo(n);
  }
  function desfazerVez() {
    if (!s.estado?.inicioVez || !minhaVez) return;
    s.mudar({ ...s.estado, jogo: s.estado.inicioVez }, false);
  }

  // Vez do computador: lança, pensa e move peça por peça, com pausas para dar para ver.
  let fila: Movimento[] = [];
  $effect(() => {
    if (!e || e.vez !== 1 || e.vencedor !== null || s.terminou) return;
    const jogo = $state.snapshot(e) as EstadoGamao;
    if (!jogo.dados.length) {
      return agendar(() => {
        const n = lancarGamao(jogo, dado(), dado());
        if (!movimentosGamao(n).length) aplicarJogo(passarGamao(n), `O computador tirou ${n.lancados.join(' e ')} e não pôde mover.`);
        else { fila = []; aplicarJogo(n, `O computador tirou ${n.lancados.join(' e ')}.`); }
      }, 700);
    }
    return agendar(() => {
      if (!fila.length) fila = iaGamao(jogo, nivel);
      const m = fila.shift();
      if (!m) { aplicarJogo(passarGamao(jogo)); return; }
      const n = moverGamao(jogo, m);
      if (!n) { fila = []; aplicarJogo(passarGamao(jogo)); return; }
      // Peça sua mandada para a barra soa como erro.
      sentir(n.barra[0] > jogo.barra[0] ? 'erro' : 'toque');
      aplicarJogo(n, s.estado?.aviso ?? '');
    }, 650);
  });

  const aviso = $derived.by(() => {
    if (!e || s.terminou) return '';
    if (minhaVez && !e.dados.length) return s.estado?.aviso || 'Sua vez: lance os dados.';
    if (minhaVez) return movs.some((m) => m.de === -1) ? 'Você tem peça na barra: entre com ela primeiro.' : `Mova: ${e.dados.join(', ')}.`;
    return s.estado?.aviso || 'Vez do computador.';
  });
  const pontosFim = $derived(e ? valorVitoria(e) : 0);

  onMount(async () => { await s.carregar(); });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Gamão" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} tituloEscolha="Computador" semDesfazer semRelogio
  tituloFim={s.terminou === 'vitoria' ? (pontosFim === 3 ? 'Gamão duplo!' : pontosFim === 2 ? 'Gamão!' : 'Vitória!') : 'O computador venceu'}
  textoFim={pontosFim > 1 ? `Vale ${pontosFim} pontos: ${s.terminou === 'vitoria' ? 'o computador' : 'você'} não tirou nenhuma peça.` : 'Todas as peças fora.'}>
  {#snippet faixa()}
    {#if e}<span class="ja-placar-item">Você <span class="ja-numero">{pips(e, 0)}</span></span>{/if}
  {/snippet}
  {#snippet centro()}
    {#if e}<span class="ja-placar-item">Computador <span class="ja-numero">{pips(e, 1)}</span></span>{/if}
  {/snippet}
  {#snippet rodape()}
    {#if e && !s.terminou}
      <button class="botao" type="button" disabled={!minhaVez || !s.estado?.inicioVez || JSON.stringify(s.estado.inicioVez) === JSON.stringify(e)} onclick={desfazerVez}><Icone nome="arrow-back-up" /><span>Desfazer</span></button>
      <button class="botao botao-primario" type="button" disabled={!minhaVez || e.dados.length > 0} onclick={lancar}><Icone nome="dice-5" /><span>Lançar</span></button>
    {/if}
  {/snippet}
  {#if e}
    <Status texto={aviso} />
    <div class="ja-centro"><TabuleiroGamao {e} eu={0} {movs} aoMover={mover} /></div>
    <p class="ja-dica gamao-legenda">Números no alto: quanto falta andar (pips) de cada um.</p>
  {/if}
</Casca>

<style>
  .gamao-legenda { text-align: center; margin: 4px 0 0; }
</style>
