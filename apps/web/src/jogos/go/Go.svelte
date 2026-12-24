<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { jogarGo, novoGo, passarGo, pontuacaoGo, type EstadoGo } from '@ja/nucleo-tabuleiro/go';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Mesa from '../../lib/jogo/Mesa.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { vibrar } from '../../lib/sensacao.ts';
  import { usarComputador } from '../../lib/jogo/computador.svelte.ts';
  import { nivelDoId, opcoesIA, type NivelIA } from '../../lib/jogo/ia.ts';

  const s = new Sessao<{ modo: string; ia?: NivelIA; lado?: number }, EstadoGo>('go', { semRelogio: true, semEstatisticas: true });
  const OPCOES = [...opcoesIA('Você com as pretas'), { id: '2', titulo: 'Dois jogadores', descricao: 'No mesmo aparelho' }];
  const LADOS = [9, 13, 19];
  let lado = $state(9);
  const ia = $derived(s.quebra?.ia);
  const pc = usarComputador<EstadoGo, number>({ jogo: 'go', sessao: s, vez: (e) => e.vez === 2 && !e.fim, aplicar: (i) => (i < 0 ? passar() : tocar(i, true)) });
  function comecar(id: string) {
    void salvarPreferencias('go', { lado });
    void s.comecar(`${lado}-${id}`, `${lado} × ${lado}, ${OPCOES.find((o) => o.id === id)!.titulo}`, () => ({ quebra: { modo: id, ia: nivelDoId(id), lado }, estado: novoGo(lado) }));
    ultima = -1;
  }
  const COMO = [
    'As pretas começam. Na vez, ponha uma pedra num cruzamento livre. Pedras sem nenhuma liberdade (cruzamento vazio ao lado) saem do tabuleiro.',
    'Não vale jogar onde sua pedra ficaria sem liberdade (a não ser que capture), nem repetir a posição de um lance atrás (ko).',
    'Dois passes seguidos encerram a partida. A contagem é por área: pedras + território cercado; as brancas ganham 6,5 de komi. Capture as pedras mortas antes de passar.',
  ];
  const pontos = $derived(s.estado ? pontuacaoGo(s.estado) : null);
  const textoFim = $derived(pontos ? `${pontos.pretas > pontos.brancas ? (ia ? 'Você venceu' : 'Pretas venceram') : ia ? 'O computador venceu' : 'Brancas venceram'}: ${pontos.pretas} a ${pontos.brancas}.` : '');

  /** Última pedra posta: marca no meio dela, como nos diagramas de Go. */
  let ultima = $state(-1);
  function desfazer() { ultima = -1; pc.desfazer(); }
  function tocar(i: number, doComputador = false) {
    if (!s.estado || s.terminou || (ia && s.estado.vez === 2 && !doComputador)) return;
    const n = jogarGo(s.estado, i);
    if (!n) {
      vibrar(60);
      if (!s.estado.casas[i]) avisar('Aí não vale: a pedra ficaria sem liberdade ou repetiria a posição (ko).');
      return;
    }
    ultima = i;
    s.mudar(n);
  }
  function passar() {
    if (!s.estado || s.terminou) return;
    const n = passarGo(s.estado);
    ultima = -1;
    s.mudar(n);
    if (n.fim) { const p = pontuacaoGo(n); void s.terminar(ia && p.brancas > p.pretas ? 'derrota' : 'vitoria'); }
    else window.OpenDesign.toast({ texto: ia ? (n.vez === 1 ? 'O computador passou.' : 'Você passou.') : `${n.vez === 1 ? 'Brancas' : 'Pretas'} passaram.` });
  }
  const estrelas = (lado: number) => {
    const p = lado === 9 ? [2, 6] : lado === 13 ? [3, 6, 9] : [3, 9, 15];
    return p.flatMap((a) => p.map((b) => [a, b])).filter(([a, b]) => lado !== 9 || (a !== 4 && b !== 4) || true);
  };
  onMount(async () => {
    const l = (await lerPreferencias('go', { lado: 9 })).lado;
    lado = LADOS.includes(l) ? l : 9;
    await s.carregar();
  });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Go" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} aoDesfazer={desfazer} tituloFim={textoFim} textoFim="" semRelogio tituloEscolha="Quem joga?" semDesfazer={!ia}>
  {#snippet antesDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Tamanho">
      {#each LADOS as l (l)}<button type="button" aria-pressed={lado === l} onclick={() => (lado = l)}>{l} × {l}</button>{/each}
    </div>
  {/snippet}
  {#snippet rodape()}
    {#if ia}<button class="botao" type="button" disabled={!!s.terminou || s.estado?.vez === 2} onclick={passar}><span>Passar</span></button>{/if}
  {/snippet}
  {#if s.estado && pontos}
    {const L = $derived(s.estado.lado)}
    <Mesa ativa={!ia} nomes={ia ? ['Você (pretas)', 'Computador'] : ['Pretas', 'Brancas']} vez={s.terminou ? -1 : s.estado.vez - 1} pensando={pc.pensando} pontos={[`${s.estado.capturas[0]} capt.`, `${s.estado.capturas[1]} capt.`]}
      aoDesfazer={desfazer} podeDesfazer={s.podeDesfazer && !s.terminou}>
      {#snippet acoes()}
        {#if !s.terminou}<button class="botao" type="button" onclick={passar}><span>Passar a vez</span></button>{/if}
      {/snippet}
    <div class="ja-centro">
      <svg class="ja-tab ja-go" viewBox="-1 -1 {L + 1} {L + 1}" role="group" aria-label="Tabuleiro de Go {L} por {L}">
        <rect x="-1" y="-1" width={L + 1} height={L + 1} class="ja-go-fundo" />
        {#each Array(L) as _, k (k)}
          <line x1="0" y1={k} x2={L - 1} y2={k} /><line x1={k} y1="0" x2={k} y2={L - 1} />
        {/each}
        {#each estrelas(L) as [a, b] (`${a}-${b}`)}<circle cx={a} cy={b} r="0.1" class="ja-go-estrela" />{/each}
        {#each s.estado.casas as c, i (i)}
          {const x = $derived(i % L)}
          {const y = $derived(Math.floor(i / L))}
          <g role="button" tabindex="-1" aria-label="Cruzamento {x + 1}, {y + 1}{c ? (c === 1 ? ', pedra preta' : ', pedra branca') : ''}" onclick={() => tocar(i)} onkeydown={(e) => e.key === 'Enter' && tocar(i)}>
            <rect x={x - 0.5} y={y - 0.5} width="1" height="1" class="ja-toque" />
            {#if c}<circle cx={x} cy={y} r="0.46" class="ja-pedra" data-cor={c} />{#if ultima === i}<circle cx={x} cy={y} r="0.2" class="ja-go-ultima" data-cor={c} />{/if}
            {:else if s.terminou && pontos.territorio[i]}<rect x={x - 0.15} y={y - 0.15} width="0.3" height="0.3" class="ja-pedra" data-cor={pontos.territorio[i]} />{/if}
          </g>
        {/each}
      </svg>
    </div>
    </Mesa>
  {/if}
</Casca>
