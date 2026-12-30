<script lang="ts">
  /*
   * Tela antes do jogo, igual em todos os jogos (pedido do André em 03/12/2026):
   * no alto, ícone, nome, descrição, "Como jogar" e as estatísticas; no pé, sempre à vista,
   * as opções como botões compactos (cada um abre uma folha e recolhe ao escolher) e o "Jogar".
   * A última escolha fica guardada por jogo, então "Jogar" repete as mesmas regras.
   */
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import type { Opcao } from './tipos.ts';
  import Dialogo from './Dialogo.svelte';
  import PreJogo from './PreJogo.svelte';
  import { formatarTempo } from '../estatisticas.ts';
  import { rota } from '../rotas.svelte.ts';
  import { acharJogo } from '../../jogos/registro.ts';

  interface Props {
    titulo?: string;
    opcoes: Opcao[];
    /** Chave dos dados, quando não é o id do jogo (jogos unidos). */
    fonte?: string;
    aoEscolher: (id: string) => void;
    /** Abre o "Como jogar" da tela do jogo. */
    aoComoJogar?: () => void;
    /** Conteúdo no meio da tela (continuar o jogo anterior, avisos). */
    antes?: Snippet;
    /** Partida guardada que começar outra descarta. Com tempo de jogo de verdade, pede confirmação. */
    guardada?: { nomeVariante: string; tempo: number } | null;
    /** A partida guardada não se perde ao começar outra (vira o "jogo anterior"). */
    guardaUltimo?: boolean;
    /** Controle compacto do jogo (um segmentado), no pé, logo acima das opções. Recebe a opção marcada. */
    noPe?: Snippet<[string]>;
    /** Opções extras do jogo (listas, interruptores): ficam na folha "Opções". */
    extras?: Snippet;
    /** Nome do botão das opções extras. */
    tituloExtras?: string;
    /** Resumo das opções extras, mostrado no botão. */
    resumoExtras?: string;
    /** Opção que vem marcada sem escolha guardada (o normal é a do meio). */
    opcaoPadrao?: string;
    /** Rótulo (não botão) à esquerda do botão das opções extras: diz como a partida vai ser ("Jogo normal", "2 modificações"). */
    rotuloExtras?: { titulo: string; valor: string };
  }
  let { titulo = 'Partida', opcoes, fonte, aoEscolher, aoComoJogar, antes, guardada = null, guardaUltimo = false, noPe, extras, tituloExtras = 'Opções', resumoExtras = '', opcaoPadrao, rotuloExtras }: Props = $props();
  const id = rota.caminho.replace(/^\/jogo\//, '').split('?')[0];

  /*
   * Opções agrupadas em dois passos: as do computador viram o modo "Contra o computador" com a
   * dificuldade num segundo botão; as quantidades de jogadores viram "No mesmo aparelho" com a
   * quantidade no segundo botão.
   */
  const NIVEIS: Record<string, string> = { 'ia-facil': 'Fácil', 'ia-medio': 'Médio', 'ia-dificil': 'Difícil' };
  const ehIA = (o: Opcao) => o.id.startsWith('ia-');
  // Números só são quantidade de jogadores em jogo para mais de um (na Aritmética, no Nonograma etc. são outra coisa).
  const variosJogadores = (acharJogo(id)?.jogadores ?? '1') !== '1';
  const ehQtd = (o: Opcao) => variosJogadores && /^\d+$/.test(o.id) && Number(o.id) >= 2;
  // Níveis (Fácil, Médio, Difícil) junto de outra opção (ex.: "A dois" na Forca): a linha dos níveis
  // fica só com eles, embaixo do modo "Sozinho" (pedido de 07/12/2026).
  const ehNivel = (o: Opcao) => !ehIA(o) && !ehQtd(o) && ['Fácil', 'Médio', 'Difícil', 'Especialista'].includes(o.titulo);
  const niveis = $derived(opcoes.filter(ehNivel));
  const agruparNivel = $derived(niveis.length > 1 && niveis.length < opcoes.length);
  const ia = $derived(opcoes.filter(ehIA));
  const qtd = $derived(opcoes.filter(ehQtd));
  const agruparIA = $derived(ia.length > 1);
  const agruparQtd = $derived(qtd.length > 1 && qtd.length < opcoes.length);
  type Modo = { id: string; titulo: string; curto?: string; descricao?: string; sub?: Opcao[]; subTitulo?: string };
  const modos = $derived.by(() => {
    const r: Modo[] = [];
    for (const o of opcoes) {
      if (agruparNivel && ehNivel(o)) {
        if (o === niveis[0]) r.push({ id: 'g-nivel', titulo: 'Sozinho', descricao: 'Para jogar sozinho', subTitulo: 'Nível', sub: niveis.map((x) => ({ ...x, descricao: undefined })) });
      } else if (agruparIA && ehIA(o)) {
        if (o === ia[0]) r.push({ id: 'g-ia', titulo: 'Contra o computador', curto: 'Computador', descricao: o.descricao ?? 'Você contra o computador', subTitulo: 'Dificuldade', sub: ia.map((x) => ({ ...x, titulo: NIVEIS[x.id] ?? x.titulo, descricao: undefined })) });
      } else if (agruparQtd && ehQtd(o)) {
        if (o === qtd[0]) r.push({ id: 'g-qtd', titulo: 'No mesmo aparelho', curto: 'Vários', descricao: `De ${qtd[0].id} a ${qtd[qtd.length - 1].id} jogadores, ${/^no mesmo aparelho, /i.test(o.descricao ?? '') ? o.descricao!.replace(/^no mesmo aparelho, /i, '') : 'passando a vez'}`, subTitulo: 'Jogadores', sub: qtd.map((x) => ({ ...x, titulo: `${x.id} jogadores`, descricao: undefined })) });
      } else if (ehQtd(o) && qtd.length === 1 && o.id === '2' && opcoes.length > 1) {
        const d = (o.descricao ?? '').replace(/,?\s*no mesmo aparelho/i, '').trim();
        r.push({ id: o.id, titulo: 'Dois no mesmo aparelho', curto: 'Dois jogadores', descricao: d ? d[0].toUpperCase() + d.slice(1) : undefined });
      } else r.push({ id: o.id, titulo: o.titulo, descricao: o.descricao });
    }
    return r;
  });

  // Última escolha guardada (id da opção).
  const CHAVE = `ja-escolha:${id}`;
  let anterior = '';
  try { anterior = localStorage.getItem(CHAVE) ?? ''; } catch { /* sem armazenamento */ }
  let escolhida = $state(anterior);
  // Sem escolha guardada, vem a opção do meio (Médio, quando são Fácil, Médio e Difícil).
  const padrao = $derived.by(() => {
    if (opcaoPadrao && opcoes.some((o) => o.id === opcaoPadrao)) return opcaoPadrao;
    const m = modos[Math.floor((modos.length - 1) / 2)];
    if (!m) return opcoes[0]?.id ?? '';
    return m.sub ? m.sub[Math.floor((m.sub.length - 1) / 2)].id : m.id;
  });
  const valida = $derived(opcoes.some((o) => o.id === escolhida) ? escolhida : padrao);
  /** Cabe numa faixa segmentada (como a dificuldade do Sudoku)? Até 4 opções de nome curto. */
  const cabe = (itens: { titulo: string; curto?: string }[]) => itens.length <= 4 && itens.reduce((t, x) => t + (x.curto ?? x.titulo).length, 0) <= 40;
  const modoAtual = $derived(modos.find((m) => m.id === valida || m.sub?.some((s) => s.id === valida)) ?? modos[0]);
  const subAtual = $derived(modoAtual?.sub?.find((s) => s.id === valida));

  let folha = $state<'' | 'modo' | 'sub' | 'extras'>('');
  function escolherModo(m: Modo) {
    if (m.sub) {
      // Mantém a dificuldade (ou quantidade) já escolhida, se houver; senão a do meio.
      const atual = m.sub.find((s) => s.id === valida) ?? m.sub[Math.floor((m.sub.length - 1) / 2)];
      escolhida = atual.id;
    } else escolhida = m.id;
    folha = '';
  }
  /** Menos que isto não é partida que faça falta: começa outra sem perguntar. */
  const TEMPO_QUE_CONTA = 10_000;
  let confirmar = $state(false);
  function pedirJogar() {
    if (guardada && !guardaUltimo && guardada.tempo >= TEMPO_QUE_CONTA) confirmar = true;
    else jogar();
  }
  function jogar() {
    try { localStorage.setItem(CHAVE, valida); } catch { /* sem armazenamento */ }
    aoEscolher(valida);
  }

</script>

<PreJogo {fonte} {aoComoJogar} aoJogar={pedirJogar} haGuardada={!!guardada} desativado={!valida} variante={valida}>
  {@render antes?.()}
  {#snippet pe()}
    {@render noPe?.(valida)}
    <div class="ja-escolha-opcoes">
      {#if modos.length > 1 && cabe(modos)}
        <div class="segmentado ja-segmentado-largo" role="group" aria-label={titulo}>
          {#each modos as m (m.id)}<button type="button" aria-pressed={m === modoAtual} onclick={() => escolherModo(m)}>{m.curto ?? m.titulo}</button>{/each}
        </div>
      {:else if modos.length > 1}
        <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'modo')}>
          <small>{titulo}</small><span>{modoAtual?.curto ?? modoAtual?.titulo}</span><Icone nome="chevron-up" />
        </button>
      {/if}
      {#if modoAtual?.sub && cabe(modoAtual.sub)}
        <div class="segmentado ja-segmentado-largo" role="group" aria-label={modoAtual.subTitulo}>
          {#each modoAtual.sub as x (x.id)}<button type="button" aria-pressed={x.id === valida} onclick={() => (escolhida = x.id)}>{x.titulo}</button>{/each}
        </div>
      {:else if modoAtual?.sub}
        <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'sub')}>
          <small>{modoAtual.subTitulo}</small><span>{subAtual?.titulo}</span><Icone nome="chevron-up" />
        </button>
      {/if}
      {#if rotuloExtras}
        <div class="ja-rotulo-opcao" aria-live="polite"><small>{rotuloExtras.titulo}</small><span>{rotuloExtras.valor}</span></div>
      {/if}
      {#if extras}
        <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'extras')}>
          <small>{tituloExtras}</small><span>{resumoExtras || 'Ajustar'}</span><Icone nome="adjustments-horizontal" />
        </button>
      {/if}
    </div>
  {/snippet}
</PreJogo>

<Dialogo aberto={folha === 'modo'} folha titulo={titulo} aoFechar={() => folha === 'modo' && (folha = '')}>
  <div class="ja-grade-opcoes">
    {#each modos as m (m.id)}
      <button class="ja-cartao-opcao" type="button" aria-pressed={m === modoAtual} onclick={() => escolherModo(m)}>
        <strong>{m.titulo}</strong>{#if m.descricao}<small>{m.descricao}</small>{/if}
      </button>
    {/each}
  </div>
</Dialogo>
<Dialogo aberto={folha === 'sub'} folha titulo={modoAtual?.subTitulo ?? ''} aoFechar={() => folha === 'sub' && (folha = '')}>
  <div class="ja-grade-opcoes">
    {#each modoAtual?.sub ?? [] as s (s.id)}
      <button class="ja-cartao-opcao" type="button" aria-pressed={s.id === valida} onclick={() => { escolhida = s.id; folha = ''; }}>
        <strong>{s.titulo}</strong>
      </button>
    {/each}
  </div>
</Dialogo>
{#if extras}
  <Dialogo aberto={folha === 'extras'} folha titulo={tituloExtras} aoFechar={() => folha === 'extras' && (folha = '')}>
    <div class="ja-escolha-extras">{@render extras()}</div>
    {#snippet acoes()}
      <button class="botao botao-primario" type="button" onclick={() => (folha = '')}><span>Pronto</span></button>
    {/snippet}
  </Dialogo>
{/if}
<Dialogo bind:aberto={confirmar} titulo="Começar outra partida?">
  <p>A partida guardada ({guardada?.nomeVariante}, {formatarTempo(guardada?.tempo ?? 0)}) será descartada.</p>
  {#snippet acoes()}
    <button class="botao botao-terciario" type="button" onclick={() => (confirmar = false)}><span>Cancelar</span></button>
    <button class="botao botao-primario" type="button" onclick={() => { confirmar = false; jogar(); }}><Icone nome="refresh" /><span>Nova partida</span></button>
  {/snippet}
</Dialogo>
