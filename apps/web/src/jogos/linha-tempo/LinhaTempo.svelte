<script lang="ts">
  /*
   * Linha do Tempo (13/12/2026). O acontecimento da vez fica no alto; o jogador arrasta o cartão até o espaço
   * da linha onde ele entra (ou toca no espaço). Certo: fica, com o ano. Errado: perde uma vida e o cartão
   * vai para o lugar certo, marcado. Três erros acabam a partida; vale o número de acertos.
   * 15/12/2026: o mais recente em cima e o mais antigo embaixo (o núcleo continua em ordem crescente; só a tela
   * inverte); cartões compactos, rolagem automática mais rápida perto das bordas e, durante o arrasto, o
   * intervalo de anos do espaço escolhido; os acontecimentos das últimas partidas ficam para o fim do baralho.
   */
  import { tick } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { acabou, atual, colocar, formatarAno, novaLinha, VIDAS, type EstadoLinha } from '@ja/nucleo-trivia/linha-tempo';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import { vibrar } from '../../lib/sensacao.ts';
  import { registrarHistorico, registrarPartida } from '../../lib/estatisticas.ts';
  import { fraseDosPontos } from '../../lib/tipos-jogo.ts';

  const ID = 'linha-tempo';
  const COMO = [
    'A linha começa com um acontecimento histórico e o ano dele. A cada vez aparece um acontecimento novo, sem o ano.',
    'A linha fica em pé: o mais recente em cima e o mais antigo embaixo. Arraste o cartão até o espaço onde ele entra (acima = depois, abaixo = antes). Perto da borda da lista, ela rola sozinha; também dá para tocar no espaço.',
    'Acertou: o cartão fica na linha, com o ano. Errou: perde uma vida e o cartão vai para o lugar certo, marcado em vermelho.',
    'Acontecimentos do mesmo ano podem ficar em qualquer ordem entre si. Com três erros a partida acaba; a pontuação é o número de acertos.',
  ];

  let e = $state<EstadoLinha | null>(null);
  let ajuda = $state(false);
  let ultimo = $state<{ onde: number; certo: boolean } | null>(null);
  let recorde = $state(false);
  let inicio = 0;
  let lista = $state<HTMLOListElement>();

  // Acontecimentos das últimas partidas, guardados no aparelho para não repetir logo.
  const CHAVE_VISTOS = 'ja-linha-tempo-vistos';
  const lerVistos = (): string[] => { try { const v = JSON.parse(localStorage.getItem(CHAVE_VISTOS) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  function guardarVistos() {
    if (!e) return;
    const novos = e.linha.map((x) => x.texto);
    const todos = [...lerVistos().filter((t) => !novos.includes(t)), ...novos].slice(-300);
    try { localStorage.setItem(CHAVE_VISTOS, JSON.stringify(todos)); } catch { /* sem armazenamento */ }
  }

  function comecar() {
    e = novaLinha(criarAleatorio(sementeNova()), lerVistos());
    ultimo = null;
    recorde = false;
    inicio = Date.now();
  }

  async function escolher(pos: number) {
    if (!e || acabou(e)) return;
    const r = colocar(e, pos);
    e = r.estado;
    ultimo = { onde: r.onde, certo: r.certo };
    vibrar(r.certo ? 20 : [40, 60, 40]);
    guardarVistos();
    if (acabou(e)) {
      const t = Date.now() - inicio;
      recorde = await registrarPartida(ID, 'padrao', e.erros < VIDAS, t, 'Linha do Tempo', e.acertos).catch(() => false);
      void registrarHistorico(ID, e.erros < VIDAS ? 'vitoria' : 'derrota', t).catch(() => {});
    }
    await tick();
    lista?.querySelector(`[data-indice="${r.onde}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  // Arrasto: o cartão segue o dedo e o espaço mais perto do dedo fica marcado.
  let arrasto = $state<{ x: number; y: number; dx: number; dy: number; largura: number } | null>(null);
  let alvo = $state<number | null>(null);
  let rolando = 0;
  function pegar(ev: PointerEvent) {
    if (!e || acabou(e)) return;
    const el = ev.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    el.setPointerCapture(ev.pointerId);
    arrasto = { x: ev.clientX, y: ev.clientY, dx: ev.clientX - r.left, dy: ev.clientY - r.top, largura: r.width };
    alvo = null;
  }
  function espacoMaisPerto(y: number): number | null {
    const espacos = [...(lista?.querySelectorAll<HTMLElement>('[data-espaco]') ?? [])];
    let melhor: number | null = null, d = Infinity;
    for (const s of espacos) {
      const r = s.getBoundingClientRect();
      const m = Math.abs(r.top + r.height / 2 - y);
      if (m < d) { d = m; melhor = Number(s.dataset.espaco); }
    }
    return melhor;
  }
  function mover(ev: PointerEvent) {
    if (!arrasto) return;
    arrasto = { ...arrasto, x: ev.clientX, y: ev.clientY };
    alvo = espacoMaisPerto(ev.clientY);
    // Perto das bordas da lista (ou fora dela), rola sozinho, mais rápido quanto mais perto da borda.
    const r = lista?.getBoundingClientRect();
    cancelAnimationFrame(rolando);
    if (r && lista) {
      const ZONA = 90;
      const f = ev.clientY < r.top + ZONA ? -(r.top + ZONA - ev.clientY) / ZONA : ev.clientY > r.bottom - ZONA ? (ev.clientY - (r.bottom - ZONA)) / ZONA : 0;
      if (f) {
        const v = Math.sign(f) * (4 + 26 * Math.min(1.5, Math.abs(f)) ** 2);
        const passo = () => { lista!.scrollTop += v; alvo = arrasto ? espacoMaisPerto(arrasto.y) : alvo; rolando = requestAnimationFrame(passo); };
        rolando = requestAnimationFrame(passo);
      }
    }
  }
  function soltar() {
    cancelAnimationFrame(rolando);
    const a = alvo;
    arrasto = null;
    alvo = null;
    if (a !== null) void escolher(a);
  }
  const ev = $derived(e ? atual(e) : null);
  /** Texto do espaço sob o dedo: "entre 1500 e 1822", "depois de 2010", "antes de 1066". */
  const intervalo = $derived.by(() => {
    if (!e || alvo === null) return '';
    const antes = e.linha[alvo - 1], depois = e.linha[alvo];
    if (antes && depois) return `Entre ${formatarAno(antes.ano)} e ${formatarAno(depois.ano)}`;
    if (antes) return `Depois de ${formatarAno(antes.ano)}`;
    return depois ? `Antes de ${formatarAno(depois.ano)}` : '';
  });
  /** Índices da linha do mais recente ao mais antigo (a tela mostra invertido). */
  const ordem = $derived(e ? e.linha.map((_, i) => e!.linha.length - 1 - i) : []);
  const fim = $derived(e ? acabou(e) : false);
</script>

<TelaJogo titulo="Linha do Tempo" comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={e ? () => (e = null) : undefined}>
  <div class="ja-escala-tela ja-lt">
    {#if !e}
      <PreJogo aoComoJogar={() => (ajuda = true)} aoJogar={comecar} />
    {:else}
      <div class="ja-escala-topo">
        <span>Acertos: <strong>{e.acertos}</strong></span>
        <span class="ja-lt-vidas" aria-label="{VIDAS - e.erros} vidas">{#each Array(VIDAS) as _, i (i)}<Icone nome="heart" preenchido={i < VIDAS - e.erros} />{/each}</span>
      </div>
      {#if ev && !fim}
        <div class="ja-lt-novo" role="button" tabindex="-1" aria-label="Acontecimento da vez: {ev.texto}. Arraste até a linha ou toque num espaço."
          onpointerdown={pegar} onpointermove={mover} onpointerup={soltar} onpointercancel={soltar} data-arrastando={arrasto ? '' : undefined}>
          <Icone nome="grip-vertical" /><span>{ev.texto}</span><b>?</b>
        </div>
        <p class="ja-dica ja-sem-margem ja-centro-texto">Arraste até o lugar certo na linha (ou toque num espaço).</p>
      {:else}
        <div class="ja-lt-fim">
          <strong>{fraseDosPontos(ID, e.acertos)}</strong>
          {#if recorde}<span class="etiqueta">Recorde</span>{/if}
          <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={comecar}><Icone nome="refresh" /><span>Jogar de novo</span></button>
        </div>
      {/if}
      <ol class="ja-lt-linha" bind:this={lista}>
        <li class="ja-lt-ponta"><Icone nome="arrow-up" pequeno />Mais recente (depois)</li>
        {#if !fim}
          <li class="ja-lt-espaco-item"><button type="button" class="ja-lt-espaco" data-espaco={e.linha.length} data-alvo={alvo === e.linha.length || undefined} aria-label="Depois de {e.linha[e.linha.length - 1].texto}" onclick={() => escolher(e!.linha.length)}></button></li>
        {/if}
        {#each ordem as i (e.linha[i].texto)}
          {const x = $derived(e.linha[i])}
          <li class="ja-lt-cartao" data-indice={i} data-errado={x.errado || undefined} data-novo={ultimo?.onde === i || undefined}>
            <b>{formatarAno(x.ano)}</b><span>{x.texto}</span>
            {#if x.errado}<Icone nome="x" />{/if}
          </li>
          {#if !fim}
            <li class="ja-lt-espaco-item"><button type="button" class="ja-lt-espaco" data-espaco={i} data-alvo={alvo === i || undefined} aria-label={i === 0 ? `Antes de ${x.texto}` : `Entre ${e.linha[i - 1].texto} e ${x.texto}`} onclick={() => escolher(i)}></button></li>
          {/if}
        {/each}
        <li class="ja-lt-ponta"><Icone nome="arrow-down" pequeno />Mais antigo (antes)</li>
      </ol>
    {/if}
  </div>
  {#if arrasto && ev}
    <div class="ja-lt-novo ja-lt-fantasma" style="left: {arrasto.x - arrasto.dx}px; top: {arrasto.y - arrasto.dy}px; width: {arrasto.largura}px" aria-hidden="true">
      <Icone nome="grip-vertical" /><span>{ev.texto}</span><b>?</b>
      {#if intervalo}<small class="ja-lt-intervalo">{intervalo}</small>{/if}
    </div>
  {/if}
</TelaJogo>
