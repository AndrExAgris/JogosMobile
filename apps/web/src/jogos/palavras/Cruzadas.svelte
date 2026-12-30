<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { solucaoCruzada, type Cruzada, type Entrada } from '@ja/nucleo-palavras/cruzadas/solucao';
  import Casca from '../../lib/jogo/Casca.svelte';
  import EntradaLetras from '../../lib/jogo/EntradaLetras.svelte';
  import { gerarNoFundo } from '../../lib/jogo/gerar.ts';
  import { dicasDeCruzada } from '../../lib/banco.ts';
  import { avisar } from '../../lib/aviso.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';

  interface Estado { letras: Record<string, string>; verificar: boolean; reveladas?: string[] }
  const s = new Sessao<Cruzada, Estado>('cruzadas');
  const OPCOES = [
    { id: 'p', titulo: 'Fácil', descricao: 'Cerca de 8 palavras' },
    { id: 'm', titulo: 'Médio', descricao: 'Cerca de 14 palavras' },
    { id: 'g', titulo: 'Difícil', descricao: 'Cerca de 20 palavras' },
  ];
  // Densa: [lado, palavras comuns usadas, fração de casas pretas]
  const DENSA: Record<string, [number, number, number]> = { d5: [5, 9000, 0.2], d7: [7, 10000, 0.22], d9: [9, 12000, 0.26] };
  /*
   * Palavras das últimas grades: o gerador deixa essas para o fim, e as mesmas palavras curtas param
   * de voltar a cada partida (pedido de 03/12/2026: evitar repetição no algoritmo, sem lista fixa).
   */
  const CHAVE_RECENTES = 'ja-cruzadas-recentes';
  function recentes(): string[] {
    try { return JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? '[]') as string[]; } catch { return []; }
  }
  function lembrar(c: Cruzada): Cruzada {
    try { localStorage.setItem(CHAVE_RECENTES, JSON.stringify([...c.entradas.map((e) => e.palavra), ...recentes()].slice(0, 400))); } catch { /* sem armazenamento */ }
    return c;
  }
  /** Extra: grade densa (estilo jornal, tudo se cruza) no tamanho do nível: 5, 7 ou 9. */
  let densa = $state((() => { try { return localStorage.getItem('ja-cruzadas-densa') === '1'; } catch { return false; } })());
  const NOMES: Record<string, string> = { p: 'Fácil', m: 'Médio', g: 'Difícil', d5: 'Densa 5 × 5', d7: 'Densa 7 × 7', d9: 'Densa 9 × 9' };
  function escolher(op: string) {
    try { localStorage.setItem('ja-cruzadas-densa', densa ? '1' : ''); } catch { /* sem armazenamento */ }
    const id = densa ? ({ p: 'd5', m: 'd7', g: 'd9' } as Record<string, string>)[op] ?? op : op;
    const nome = NOMES[id];
    if (DENSA[id]) {
      const [n, comuns, pretas] = DENSA[id];
      void s.comecar(id, nome, async () => { const banco = await conhecimento(); return { quebra: lembrar(await gerarNoFundo<Cruzada>('cruzadaDensa', () => [n, sementeNova(), 20000, comuns, pretas, banco, recentes()])), estado: { letras: {}, verificar: false } }; });
      return;
    }
    const [n, lado, comuns] = PARAM[id];
    void s.comecar(id, nome, async () => { const banco = await conhecimento(); return { quebra: lembrar(await gerarNoFundo<Cruzada>('cruzada', () => [n, sementeNova(), comuns, lado, banco, recentes()])), estado: { letras: {}, verificar: false } }; });
  }
  /** Dicas de conhecimento do banco SQLite; sem o banco, a cruzada sai só com palavras comuns. */
  const conhecimento = () => dicasDeCruzada().catch(() => []);
  const PARAM: Record<string, [number, number, number]> = { p: [8, 9, 6000], m: [14, 12, 9000], g: [20, 13, 12000] };
  const COMO = [
    'Preencha a grade com as respostas das dicas. Respostas sem acento nem cedilha.',
    'Toque numa casa para escolher a palavra (toque de novo para trocar entre horizontal e vertical) e digite no teclado do celular (ele abre ao tocar numa casa). A dica da palavra escolhida aparece acima do teclado; as setas dos lados dela (ou o Enter do teclado) passam para a palavra anterior ou a próxima, em ordem de número. No computador, as setas do teclado andam pela grade e o Tab passa para a próxima palavra.',
    'Travou? O botão da lâmpada põe a letra certa na casa escolhida (as reveladas ficam em azul). Na lista de todas as dicas, toque numa para ir até a palavra.',
    'Verificar, no alto, marca as letras erradas enquanto estiver ligado. As grades densas, no estilo de jornal, têm casas pretas e quase toda letra pertence a duas palavras. As dicas vêm do Wikcionário (CC BY-SA).',
  ];
  let sel = $state<{ x: number; y: number; horizontal: boolean } | null>(null);
  let entrada = $state<EntradaLetras>();
  const sol = $derived(s.quebra ? solucaoCruzada(s.quebra) : new Map<string, string>());
  const entradaAtual = $derived.by((): Entrada | null => {
    if (!sel || !s.quebra) return null;
    const cobre = (e: Entrada) => e.horizontal ? e.y === sel!.y && sel!.x >= e.x && sel!.x < e.x + e.palavra.length : e.x === sel!.x && sel!.y >= e.y && sel!.y < e.y + e.palavra.length;
    return s.quebra.entradas.find((e) => e.horizontal === sel!.horizontal && cobre(e)) ?? s.quebra.entradas.find(cobre) ?? null;
  });
  const naEntrada = (x: number, y: number) => {
    const e = entradaAtual;
    if (!e) return false;
    return e.horizontal ? y === e.y && x >= e.x && x < e.x + e.palavra.length : x === e.x && y >= e.y && y < e.y + e.palavra.length;
  };
  const numeroEm = $derived(new Map((s.quebra?.entradas ?? []).map((e) => [`${e.x},${e.y}`, e.numero])));

  function tocar(x: number, y: number) {
    const mesma = !!sel && sel.x === x && sel.y === y;
    if (mesma && sel) sel = { ...sel, horizontal: !sel.horizontal };
    else sel = { x, y, horizontal: sel?.horizontal ?? true };
    // Ajusta a direção se só houver palavra numa.
    const e = entradaAtual;
    if (e && sel) sel = { ...sel, horizontal: e.horizontal };
    // Abre o teclado do sistema (precisa ser no próprio toque). Casa nova: campo novo (pedido de
    // 03/12/2026), para o teclado não continuar a palavra que vinha compondo.
    if (!mesma && entrada?.focado()) entrada.novoCampo();
    else entrada?.abrir();
  }
  function digitar(l: string) {
    if (l === 'enter') { irPara(1); return; }
    if (!s.estado || !sel || s.terminou) return;
    const e = entradaAtual;
    if (!e) return;
    const letras = { ...s.estado.letras };
    const k = `${sel.x},${sel.y}`;
    if (l === 'apagar') {
      if (letras[k]) delete letras[k];
      else {
        const px = sel.x - (e.horizontal ? 1 : 0), py = sel.y - (e.horizontal ? 0 : 1);
        if (sol.has(`${px},${py}`)) { delete letras[`${px},${py}`]; sel = { ...sel, x: px, y: py }; }
      }
    } else {
      const vazia = !letras[k];
      letras[k] = l;
      const dx = e.horizontal ? 1 : 0, dy = e.horizontal ? 0 : 1;
      let nx = sel.x + dx, ny = sel.y + dy;
      // Escrevendo numa casa vazia, pula as que já têm letra (de uma palavra que cruza); corrigindo, anda uma por vez.
      if (vazia) {
        let px = nx, py = ny;
        while (naEntradaPos(e, px, py) && letras[`${px},${py}`]) { px += dx; py += dy; }
        if (naEntradaPos(e, px, py)) { nx = px; ny = py; }
      }
      if (sol.has(`${nx},${ny}`) && naEntradaPos(e, nx, ny)) sel = { ...sel, x: nx, y: ny, horizontal: e.horizontal };
    }
    const cheiaAntes = gradeCheia(s.estado.letras);
    s.mudar({ ...s.estado, letras }, false);
    conferir(letras, cheiaAntes);
  }
  const gradeCheia = (l: Record<string, string>) => [...sol.keys()].every((k) => l[k]);
  function conferir(letras: Record<string, string>, cheiaAntes: boolean) {
    if ([...sol.entries()].every(([pos, letra]) => letras[pos] === letra)) { void s.terminar('vitoria'); return; }
    if (!cheiaAntes && gradeCheia(letras) && !s.estado?.verificar) avisar('Grade cheia, mas alguma letra está errada. Verificar mostra qual.');
  }
  /** Põe a letra certa na casa escolhida; se ela já está certa, na primeira que falta na palavra. */
  function revelar() {
    if (!s.estado || s.terminou) return;
    const e = entradaAtual;
    if (!e || !sel) { avisar('Escolha antes a casa ou a palavra.'); return; }
    const { letras, reveladas = [] } = s.estado;
    const casas = Array.from({ length: e.palavra.length }, (_, k) => (e.horizontal ? `${e.x + k},${e.y}` : `${e.x},${e.y + k}`));
    const alvo = [`${sel.x},${sel.y}`, ...casas].find((k) => letras[k] !== sol.get(k));
    if (!alvo) { avisar('Esta palavra já está certa.'); return; }
    const [x, y] = alvo.split(',').map(Number);
    sel = { ...sel, x, y };
    const novas = { ...letras, [alvo]: sol.get(alvo)! };
    const cheiaAntes = gradeCheia(letras);
    sentir('peca');
    s.mudar({ ...s.estado, letras: novas, reveladas: [...reveladas, alvo] }, false);
    conferir(novas, cheiaAntes);
  }
  /** Da lista de dicas direto para a palavra na grade. */
  function irParaEntrada(e: Entrada) {
    sel = { x: e.x, y: e.y, horizontal: e.horizontal };
    entrada?.novoCampo();
    mostrarSelecionada();
  }
  /** Ordem fixa das palavras: pelo número; no mesmo número, a horizontal antes. */
  const ordem = $derived([...(s.quebra?.entradas ?? [])].sort((a, b) => a.numero - b.numero || Number(b.horizontal) - Number(a.horizontal)));
  function irPara(passo: number) {
    if (!s.quebra || !s.estado || !ordem.length) return;
    const atual = entradaAtual ? ordem.indexOf(entradaAtual) : -1;
    const e = ordem[(atual + passo + ordem.length) % ordem.length];
    // Vai para a primeira casa vazia da palavra (ou o começo, se já estiver cheia).
    let alvo = 0;
    for (let k = 0; k < e.palavra.length; k++) {
      const pos = e.horizontal ? `${e.x + k},${e.y}` : `${e.x},${e.y + k}`;
      if (!s.estado.letras[pos]) { alvo = k; break; }
    }
    sel = { x: e.x + (e.horizontal ? alvo : 0), y: e.y + (e.horizontal ? 0 : alvo), horizontal: e.horizontal };
    entrada?.encerrar();
  }
  const naEntradaPos = (e: Entrada, x: number, y: number) => (e.horizontal ? y === e.y && x < e.x + e.palavra.length : x === e.x && y < e.y + e.palavra.length);
  /** Seta: na outra direção, primeiro vira a palavra; na mesma, vai para a próxima casa daquele lado. */
  function andar(dx: number, dy: number) {
    if (!sel || !s.quebra) return;
    const horizontal = dx !== 0, { x, y } = sel;
    if (sel.horizontal !== horizontal && s.quebra.entradas.some((e) => e.horizontal === horizontal && naEntradaPos(e, x, y) && (horizontal ? x >= e.x : y >= e.y))) {
      sel = { ...sel, horizontal };
      return;
    }
    let nx = x + dx, ny = y + dy;
    while (nx >= 0 && ny >= 0 && nx < s.quebra.largura && ny < s.quebra.altura) {
      if (sol.has(`${nx},${ny}`)) {
        sel = { x: nx, y: ny, horizontal };
        if (entradaAtual) sel = { ...sel, horizontal: entradaAtual.horizontal };
        entrada?.encerrar();
        return;
      }
      nx += dx; ny += dy;
    }
  }
  /** Palavra com todas as casas escritas: fica apagada na lista de dicas. */
  const cheia = (e: Entrada) => Array.from({ length: e.palavra.length }, (_, k) => (e.horizontal ? `${e.x + k},${e.y}` : `${e.x},${e.y + k}`)).every((k) => s.estado?.letras[k]);
  function aoTeclado(ev: KeyboardEvent) {
    if (ev.ctrlKey || ev.metaKey || ev.altKey || !s.estado || s.terminou) return;
    // Setas e Tab valem também com o campo do teclado em foco (no computador, clicar numa casa põe o foco nele).
    const seta = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] } as Record<string, [number, number]>)[ev.key];
    if (seta) { ev.preventDefault(); if (sel) andar(...seta); else irPara(1); return; }
    if (ev.key === 'Tab' && sel) { ev.preventDefault(); irPara(ev.shiftKey ? -1 : 1); return; }
    // Com o campo do teclado em foco, as letras chegam pelo próprio campo.
    if (entrada?.focado()) return;
    if (ev.key === 'Backspace') digitar('apagar');
    else if (ev.key === 'Enter' && sel) { ev.preventDefault(); irPara(1); }
    else if (/^[a-zA-Z]$/.test(ev.key)) digitar(ev.key.toLowerCase());
  }
  // A casa escolhida fica à vista, também quando o teclado abre e a tela encolhe.
  function mostrarSelecionada() {
    requestAnimationFrame(() => document.querySelector('.ja-cruz-casa[data-selecionada]')?.scrollIntoView({ block: 'nearest' }));
  }
  $effect(() => { void sel; mostrarSelecionada(); });
  onMount(() => {
    window.visualViewport?.addEventListener('resize', mostrarSelecionada);
    return () => window.visualViewport?.removeEventListener('resize', mostrarSelecionada);
  });
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<svelte:window onkeydown={aoTeclado} />

<Casca sessao={s} titulo="Palavras Cruzadas" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} semDesfazer textoFim={s.estado?.reveladas?.length ? `${s.estado.reveladas.length} ${s.estado.reveladas.length === 1 ? 'letra revelada' : 'letras reveladas'}.` : undefined} tituloEscolha="Nível" tituloExtras="Grade" resumoExtras={densa ? 'Densa' : 'Livre'}>
  {#snippet depoisDaEscolha()}
    <label class="ja-regra">
      <span class="escolha"><input type="checkbox" bind:checked={densa} /></span>
      <span class="linha-texto"><span class="linha-titulo">Grade densa</span><span class="linha-descricao">Estilo jornal, tudo se cruza: 5 × 5 no Fácil, 7 × 7 no Médio e 9 × 9 no Difícil (pode demorar uns segundos)</span></span>
    </label>
  {/snippet}
  {#snippet faixa()}
    {#if s.estado && !s.terminou}
      <button class="botao botao-pequeno ja-botao-alternar ja-cruz-verificar" type="button" onpointerdown={(ev) => entrada?.manterFoco(ev)} aria-pressed={s.estado.verificar} onclick={() => s.mudar({ ...s.estado!, verificar: !s.estado!.verificar }, false)}><Icone nome={s.estado.verificar ? 'checks' : 'check'} pequeno /><span>{s.estado.verificar ? 'Verificando' : 'Verificar'}</span></button>
    {:else if s.quebra}<span class="ja-faixa-texto">{s.nomeVariante}</span>{/if}
  {/snippet}
  {#if s.estado && s.quebra}
    {const c = $derived(s.quebra)}
    <div class="ja-centro">
      <div class="ja-grade ja-cruzadas" style="--ja-colunas:{c.largura};--ja-linhas:{c.altura}">
        {#each Array(c.altura) as _, y (y)}
          {#each Array(c.largura) as __, x (x)}
            {const k = $derived(`${x},${y}`)}
            {#if sol.has(k)}
              {const l = $derived(s.estado.letras[k])}
              <button type="button" class="ja-grade-casa ja-cruz-casa" data-revelada={(s.estado.reveladas?.includes(k) && l === sol.get(k)) || undefined} data-selecionada={(sel?.x === x && sel?.y === y) || undefined} data-relacionada={naEntrada(x, y) || undefined} data-erro={(s.estado.verificar && l && l !== sol.get(k)) || undefined} aria-label="Casa {x + 1}, {y + 1}{l ? `, ${l}` : ''}" onpointerdown={(ev) => entrada?.manterFoco(ev)} onclick={() => tocar(x, y)}>
                {#if numeroEm.has(k)}<span class="ja-cruz-num">{numeroEm.get(k)}</span>{/if}
                <span class="ja-cruz-letra">{(l ?? '').toUpperCase()}</span>
              </button>
            {:else}
              <span class="ja-cruz-vazia" data-preta={c.densa || undefined}></span>
            {/if}
          {/each}
        {/each}
      </div>
    </div>
    {#if !s.terminou}
      <!-- Barra da dica presa ao pé da tela: com o teclado do sistema aberto, a tela encolhe e ela fica logo acima dele. -->
      <div class="ja-painel-teclado">
        <div class="ja-cruz-barra">
          <button class="botao botao-icone" type="button" aria-label="Palavra anterior" onpointerdown={(ev) => entrada?.manterFoco(ev)} onclick={() => irPara(-1)}><Icone nome="chevron-left" /></button>
          <p class="ja-cruz-dica">
            {#if entradaAtual}<strong>{entradaAtual.numero}{entradaAtual.horizontal ? 'H' : 'V'} ({entradaAtual.palavra.length})</strong> {entradaAtual.dica}{:else}Toque numa casa para ver a dica.{/if}
          </p>
          <button class="botao botao-icone" type="button" aria-label="Revelar uma letra" onpointerdown={(ev) => entrada?.manterFoco(ev)} onclick={revelar}><Icone nome="bulb" /></button>
          <button class="botao botao-icone" type="button" aria-label="Próxima palavra" onpointerdown={(ev) => entrada?.manterFoco(ev)} onclick={() => irPara(1)}><Icone nome="chevron-right" /></button>
        </div>
        <EntradaLetras bind:this={entrada} aoTecla={digitar} rotulo="Letras da palavra escolhida" />
      </div>
    {/if}
    <details class="ja-cruz-lista">
      <summary>Todas as dicas <small>{c.entradas.filter(cheia).length} de {c.entradas.length}</small></summary>
      {#each [true, false] as h (h)}
        <h3 class="ui-subtitulo">{h ? 'Horizontais' : 'Verticais'}</h3>
        <ol>{#each c.entradas.filter((e) => e.horizontal === h).sort((a, b) => a.numero - b.numero) as e (e.numero + e.palavra)}<li value={e.numero}><button class="ja-cruz-ir" type="button" data-cheia={cheia(e) || undefined} disabled={!!s.terminou} onclick={() => irParaEntrada(e)}>{e.dica} ({e.palavra.length})</button></li>{/each}</ol>
      {/each}
    </details>
  {/if}
</Casca>
