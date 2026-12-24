<script lang="ts">
  /*
   * Pistas de Cor num aparelho só (13/12/2026): passa o celular. Quem dá a dica vê a cor-alvo segurando
   * "Ver alvo" e diz uma palavra; cada um, na sua vez, marca uma casa. Depois, uma segunda dica de até duas
   * palavras e mais uma marca. As regras são as mesmas do multiplayer (`coresMulti`), aplicadas aqui
   * jogador por jogador. Foi pensado para o multiplayer, em que cada um marca no próprio celular.
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { coresMulti, faltamMarcar, type EstadoCores, type AcaoCores } from '@ja/multi/jogos/cores';
  import { CORES, nomeCasa } from '@ja/nucleo-trivia/cores';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import { guardarPartida } from '../../lib/jogo/guardada.svelte.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { vibrar } from '../../lib/sensacao.ts';
  import { registrarHistorico } from '../../lib/estatisticas.ts';
  import GradeCores from './GradeCores.svelte';

  const ID = 'pistas-cor';
  const COMO = [
    'Uma grade grande de cores, com letras nas linhas e números nas colunas. Em cada rodada, alguém dá a dica: segura "Ver alvo" sem ninguém olhar, vê a cor sorteada e diz uma palavra só (sem nomes de cor básicos como "vermelho", nem posição na grade).',
    'Cada um, na sua vez, marca a casa que acha ser a cor. Depois, quem deu a dica pode dar uma segunda dica, de até duas palavras, e todos marcam mais uma casa.',
    'O alvo aparece com o quadrado 3 × 3 em volta: a casa exata vale 3 pontos e qualquer uma das 8 em volta vale 1, para cada marca. Quem deu a dica ganha 1 ponto por marca no quadrado 3 × 3 em volta do alvo.',
    'Cada pessoa dá a dica uma ou duas vezes. Vence quem somar mais. No multiplayer, o alvo só aparece no celular de quem dá a dica, e cada um marca no próprio.',
  ];

  let jogadores = $state(4);
  let voltas = $state<'1' | '2'>('1');
  onMount(async () => {
    const p = await lerPreferencias(ID, { jogadores: 4, voltas: '1' as '1' | '2' });
    ({ jogadores, voltas } = p);
  });

  let e = $state<EstadoCores | null>(null);
  let escolhida = $state<number | null>(null);
  let vendoAlvo = $state(false);
  let ajuda = $state(false);
  let inicio = 0;
  const nome = (i: number) => `Jogador ${i + 1}`;
  const curto = (i: number) => `${i + 1}`;

  function comecar() {
    void salvarPreferencias(ID, { jogadores, voltas });
    e = coresMulti.setup(jogadores, { voltas }, sementeNova());
    escolhida = null;
    inicio = Date.now();
  }
  function agir(j: number, a: AcaoCores) {
    if (!e) return;
    const r = coresMulti.aplicarAcao(e, j, a);
    if ('erro' in r) { window.OpenDesign.toast({ texto: r.erro }); return; }
    e = r.estado;
    escolhida = null;
    vendoAlvo = false;
    const f = coresMulti.fim(e);
    if (f) void registrarHistorico(ID, f.empate ? 'empate' : 'vitoria', Date.now() - inicio).catch(() => {});
  }

  const fim = $derived(e ? coresMulti.fim(e) : null);
  const r = $derived(e && e.atual < e.rodadas.length ? e.rodadas[e.atual] : null);
  const vezDeMarcar = $derived(e ? faltamMarcar(e)[0] ?? -1 : -1);
  const etapa = $derived(e?.fase === 'marca2' || e?.fase === 'pista2' ? 2 : 1);
  // Num aparelho só as marcas ficam à vista, como no tabuleiro de verdade.
  const marcas = $derived(e ? e.marcas.flatMap((m, i) => m.filter((c): c is number => c !== null).map((casa) => ({ casa, rotulo: curto(i) }))) : []);
  const partida = guardarPartida(ID, () => (e && !fim ? { e, gasto: Date.now() - inicio } : null), (g) => { e = g.e; escolhida = null; inicio = Date.now() - g.gasto; });
  const ranking = $derived(e ? e.pontos.map((p, i) => ({ i, p })).sort((a, b) => b.p - a.p) : []);
</script>

<TelaJogo titulo="Pistas de Cor" comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={e ? () => (e = null) : undefined} ajudaNaBarra={!!e} confirmarNova={!!e && !fim}>
  <div class="ja-escala-tela">
    {#if !e}
      <PreJogo aoContinuar={partida.continuar} aoComoJogar={() => (ajuda = true)} aoJogar={comecar}>
        {#snippet pe()}
          <div class="ja-grupo-linha">
            <span><strong>Jogadores</strong><small>De 3 a 10, passando o celular</small></span>
            <div class="ja-contador-botoes">
              <button class="botao botao-icone" type="button" aria-label="Menos jogadores" disabled={jogadores <= 3} onclick={() => jogadores--}><Icone nome="minus" /></button>
              <span class="ja-numero">{jogadores}</span>
              <button class="botao botao-icone" type="button" aria-label="Mais jogadores" disabled={jogadores >= 10} onclick={() => jogadores++}><Icone nome="plus" /></button>
            </div>
          </div>
          <div class="segmentado ja-segmentado-largo" role="group" aria-label="Voltas">
            <button type="button" aria-pressed={voltas === '1'} onclick={() => (voltas = '1')}>Cada um dá 1 dica</button>
            <button type="button" aria-pressed={voltas === '2'} onclick={() => (voltas = '2')}>2 dicas</button>
          </div>
        {/snippet}
      </PreJogo>
    {:else if fim}
      <div class="ja-passar">
        <Icone nome="trophy" />
        <p class="ui-subtitulo">{fim.empate ? 'Empate' : `${fim.vencedores.map(nome).join(' e ')} ${fim.vencedores.length > 1 ? 'venceram' : 'venceu'}`}</p>
        <div class="ja-ganhos">{#each ranking as x (x.i)}<span>{nome(x.i)}: <b>{x.p}</b></span>{/each}</div>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={comecar}><Icone nome="refresh" /><span>Jogar de novo</span></button>
        <button class="botao ja-botao-largo" type="button" onclick={() => (e = null)}><Icone nome="settings" /><span>Mudar opções</span></button>
      </div>
    {:else if r}
      <div class="ja-escala-topo"><span>Rodada {e.atual + 1} de {e.rodadas.length}</span><span>Dica: <strong>{nome(r.dador)}</strong></span></div>
      {#if e.fase === 'pista1' || e.fase === 'pista2'}
        <p class="ja-escala-instrucao">{nome(r.dador)}: {etapa === 1 ? 'uma palavra' : 'mais uma dica, de até duas palavras'}. Os outros não olham.</p>
        <!-- Espaço sempre reservado: se o cartão aparecesse só ao segurar, empurraria o botão para fora do dedo. -->
        <div class="ja-cor-alvo">
          {#if vendoAlvo}<i style="background: {CORES[r.alvo]}"></i><span>Cor-alvo<strong>Casa {nomeCasa(r.alvo)}</strong></span>
          {:else}<i class="ja-cor-escondida"></i><span>Cor-alvo<strong>Escondida</strong></span>{/if}
        </div>
        <GradeCores alvo={vendoAlvo ? r.alvo : null} marcas={etapa === 2 ? marcas : []} />
        <div class="ja-escala-acoes ja-acoes-lado">
          <button class="botao ja-botao-alto ja-botao-largo ja-ver-alvo" type="button"
            onpointerdown={(ev) => { ev.preventDefault(); (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId); vendoAlvo = true; vibrar(15); }} onpointerup={() => (vendoAlvo = false)} onpointerleave={() => (vendoAlvo = false)} onpointercancel={() => (vendoAlvo = false)} oncontextmenu={(ev) => ev.preventDefault()}>
            <Icone nome={vendoAlvo ? 'eye' : 'eye-off'} /><span>{vendoAlvo ? 'Solte para esconder' : 'Segure e veja o alvo'}</span>
          </button>
          <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => agir(r.dador, { tipo: 'dei-dica' })}><Icone nome="message-circle" /><span>{etapa === 1 ? 'Dei a dica' : 'Dei a 2ª dica'}</span></button>
        </div>
      {:else if e.fase === 'marca1' || e.fase === 'marca2'}
        <p class="ja-escala-instrucao">{nome(vezDeMarcar)}: marque {etapa === 1 ? 'uma casa' : 'a segunda casa'}.</p>
        <GradeCores marcas={marcas} {escolhida} interativo aoTocar={(c) => (escolhida = c)} />
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={escolhida === null}
          onclick={() => escolhida !== null && agir(vezDeMarcar, { tipo: 'marcar', casa: escolhida })}>
          <Icone nome="check" /><span>{escolhida === null ? 'Toque numa casa' : `Marcar ${nomeCasa(escolhida)}`}</span>
        </button>
      {:else}
        <div class="ja-cor-alvo"><i style="background: {CORES[r.alvo]}"></i><span>Era a casa<strong>{nomeCasa(r.alvo)}</strong></span></div>
        <GradeCores alvo={r.alvo} {marcas} />
        <div class="ja-ganhos">{#each e.ganhos as g, i (i)}{#if !e.saiu.includes(i)}<span>{nome(i)}{i === r.dador ? ' (dica)' : ''}: <b>+{g}</b></span>{/if}{/each}</div>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => agir(r.dador, { tipo: 'proxima' })}>
          <Icone nome={e.atual + 1 >= e.rodadas.length ? 'trophy' : 'arrow-right'} /><span>{e.atual + 1 >= e.rodadas.length ? 'Ver o resultado' : 'Próxima rodada'}</span>
        </button>
      {/if}
    {/if}
  </div>
</TelaJogo>
