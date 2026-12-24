<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, quebrarLinhas, sementeNova } from '@ja/contrato';
  import { MAX_ERROS, base, chutar, erros, fim, letras, mascara, novaForca, palavraValida, sortearForca, type EstadoForca, type NivelForca } from '@ja/nucleo-palavras/forca';
  import Casca from '../../lib/jogo/Casca.svelte';
  import TecladoLetras from '../../lib/jogo/TecladoLetras.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir } from '../../lib/sensacao.ts';
  import { bancoForca } from './banco.ts';

  const ID = 'forca';
  const RODADAS = 6;
  interface Dupla { vez: 0 | 1; placar: [number, number]; erros: [number, number]; rodada: number; escrevendo: boolean; resultado: null | 'vitoria' | 'derrota' }
  interface Estado { forca: EstadoForca | null; dupla: Dupla | null }
  const s = new Sessao<{ modo: string }, Estado>(ID, { semRelogio: false });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Palavras curtas, com tema e a primeira letra' },
    { id: 'medio', titulo: 'Médio', descricao: 'Com o tema' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Palavras longas, sem o tema' },
    { id: 'dois', titulo: 'A dois', descricao: 'Um escreve, o outro adivinha' },
  ];
  const COMO = [
    'Descubra a palavra chutando uma letra de cada vez. Se ela estiver na palavra, aparece em todos os lugares; se não, o boneco ganha uma parte.',
    `Com ${MAX_ERROS} erros o boneco fica completo e a partida acaba. Acentos e cedilha não contam: o A revela Á, Ã e Â; o C revela o Ç.`,
    'Fácil: palavras curtas, com o tema e a primeira letra. Médio: com o tema. Difícil: palavras longas e sem o tema.',
    `A dois: um escreve a palavra (e, se quiser, uma dica) sem o outro ver e passa o celular. Cada palavra descoberta vale um ponto; são ${RODADAS} rodadas, três para cada um adivinhar, e o empate se desfaz por quem errou menos.`,
  ];

  const e = $derived(s.estado);
  const f = $derived(e?.forca ?? null);
  const d = $derived(e?.dupla ?? null);
  const resultado = $derived(f ? fim(f) : null);

  function recentes(): string[] { try { return JSON.parse(localStorage.getItem('ja-forca-recentes') ?? '[]'); } catch { return []; } }
  function lembrar(p: string) { try { localStorage.setItem('ja-forca-recentes', JSON.stringify([p, ...recentes()].slice(0, 120))); } catch { /* sem armazenamento */ } }

  function escolher(id: string) {
    const nome = OPCOES.find((o) => o.id === id)!.titulo;
    void s.comecar(id, nome, () => {
      if (id === 'dois') return { quebra: { modo: id }, estado: { forca: null, dupla: { vez: 1, placar: [0, 0], erros: [0, 0], rodada: 0, escrevendo: true, resultado: null } } };
      const forca = sortearForca(bancoForca(), id as NivelForca, criarAleatorio(sementeNova()), recentes());
      lembrar(forca.palavra);
      return { quebra: { modo: id }, estado: { forca, dupla: null } };
    });
  }

  function tecla(t: string) {
    if (!e || !f || s.terminou || resultado || d?.escrevendo) return;
    const b = base(t);
    if (!b || f.tentadas.includes(b)) return;
    const nova = chutar(f, b);
    sentir(letras(f.palavra).has(b) ? 'acerto' : 'erro');
    const r = fim(nova);
    if (!d) {
      s.mudar({ ...e, forca: nova });
      if (r) void s.terminar(r);
      return;
    }
    let dupla = d;
    if (r) {
      const placar = [...d.placar] as [number, number];
      const errs = [...d.erros] as [number, number];
      if (r === 'vitoria') placar[d.vez]++;
      errs[d.vez] += erros(nova);
      dupla = { ...d, placar, erros: errs, resultado: r };
    }
    s.mudar({ forca: nova, dupla });
  }

  // A dois: palavra escrita por quem não está adivinhando.
  let escrita = $state('');
  let dica = $state('');
  let mostrar = $state(false);
  const valida = $derived(palavraValida(escrita));
  function entregar() {
    if (!e || !d || !valida) return;
    s.mudar({ forca: novaForca(escrita.trim().replace(/\s+/g, ' '), dica.trim() || null), dupla: { ...d, escrevendo: false, resultado: null } }, false);
    escrita = ''; dica = ''; mostrar = false;
  }
  function proxima() {
    if (!e || !d) return;
    const rodada = d.rodada + 1;
    if (rodada >= RODADAS) {
      void s.terminar(d.placar[0] === d.placar[1] && d.erros[0] === d.erros[1] ? 'empate' : 'vitoria');
      return;
    }
    s.mudar({ forca: null, dupla: { ...d, rodada, vez: d.vez === 0 ? 1 : 0, escrevendo: true, resultado: null } }, false);
  }
  const vencedor = $derived(d ? (d.placar[0] !== d.placar[1] ? (d.placar[0] > d.placar[1] ? 0 : 1) : d.erros[0] !== d.erros[1] ? (d.erros[0] < d.erros[1] ? 0 : 1) : -1) : -1);

  const marca = (l: string) => (f?.tentadas.includes(l) ? (letras(f.palavra).has(l) ? 'certa' : 'nao') : undefined);
  const nErros = $derived(f ? erros(f) : 0);
  const caixas = $derived(f ? mascara(f, !!resultado) : []);
  /** A palavra em linhas por espaço, para não quebrar no meio. */
  const pedacos = $derived.by(() => {
    const out: { c: string; letra: boolean; visivel: boolean; erro: boolean }[][] = [[]];
    for (const m of caixas) {
      if (m.c === ' ') { out.push([]); continue; }
      out.at(-1)!.push({ ...m, erro: resultado === 'derrota' && m.letra && !!f && !f.tentadas.includes(base(m.c)!) });
    }
    return out;
  });
  /*
   * Linhas pela largura da tela: as casas encolhem (até 20 px) para a palavra mais longa caber e, se
   * nem assim couber (palavra escrita por um jogador, até 30 letras), ela é partida com hífen.
   */
  let largura = $state(0);
  const maior = $derived(Math.max(1, ...pedacos.map((p) => p.length)));
  const casa = $derived(largura ? Math.max(20, Math.min(32, largura * 0.08, (largura + 4) / maior - 4)) : 32);
  const linhas = $derived(quebrarLinhas(pedacos.map((p) => p.length), largura ? Math.floor((largura + 4) / (casa + 4)) : 99));

  onMount(async () => { await s.carregar(); });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Forca" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Modo" semDesfazer semRelogio={!!d}
  tituloFim={d ? (vencedor < 0 ? 'Empate!' : `Vitória do Jogador ${vencedor + 1}!`) : resultado === 'vitoria' ? 'Descobriu!' : 'Enforcado'}
  textoFim={d ? `Placar: ${d.placar[0]} a ${d.placar[1]} (erros: ${d.erros[0]} e ${d.erros[1]}).` : f ? `A palavra era ${f.palavra}.` : ''}>
  {#snippet faixa()}
    {#if d}<span class="ja-placar-item">Rodada <span class="ja-numero">{Math.min(d.rodada + 1, RODADAS)}</span> de {RODADAS}</span>
    {:else if f}<span class="ja-placar-item"><span class="ja-numero">{MAX_ERROS - nErros}</span> {MAX_ERROS - nErros === 1 ? 'chance' : 'chances'}</span>{/if}
  {/snippet}
  {#snippet centro()}
    {#if d}<span class="ja-placar-item">J1 <span class="ja-numero">{d.placar[0]}</span> × <span class="ja-numero">{d.placar[1]}</span> J2</span>{/if}
  {/snippet}
  {#if d?.escrevendo}
    <div class="forca-escrever">
      <p class="forca-vez"><Icone nome="pencil" /><span><strong>Jogador {d.vez === 0 ? 2 : 1}</strong>, escreva a palavra sem o Jogador {d.vez + 1} ver.</span></p>
      <div class="campo">
        <label for="forca-palavra">Palavra (ou nome)</label>
        <span class="forca-linha">
          <input id="forca-palavra" class={['entrada', !mostrar && 'forca-oculta']} bind:value={escrita} maxlength="30" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-invalid={escrita.length > 0 && !valida}
            onkeydown={(ev) => ev.key === 'Enter' && entregar()}>
          <button class="botao botao-icone" type="button" aria-label={mostrar ? 'Esconder' : 'Mostrar'} onclick={() => (mostrar = !mostrar)}><Icone nome={mostrar ? 'eye-off' : 'eye'} /></button>
        </span>
        <span class="ajuda">Só letras, espaços e hífens; de 3 a 30 caracteres.</span>
      </div>
      <div class="campo">
        <label for="forca-dica">Dica (opcional)</label>
        <input id="forca-dica" class="entrada" bind:value={dica} maxlength="30" autocomplete="off" placeholder="Ex.: animal, filme, cidade">
      </div>
      <button class="botao botao-primario" type="button" disabled={!valida} onclick={entregar}><Icone nome="arrow-right" /><span>Pronto: passar o celular</span></button>
    </div>
  {:else if f}
    <div class="forca">
      <svg class="forca-desenho" viewBox="0 0 120 120" aria-label="{nErros} de {MAX_ERROS} erros" data-fim={resultado ?? undefined}>
        <path class="forca-estrutura" d="M10 112h60M28 112V10h48v12" />
        {#if nErros > 0}<circle class="forca-boneco" cx="76" cy="32" r="10" />{/if}
        {#if nErros > 1}<path class="forca-boneco" d="M76 42v34" />{/if}
        {#if nErros > 2}<path class="forca-boneco" d="M76 50l-15 13" />{/if}
        {#if nErros > 3}<path class="forca-boneco" d="M76 50l15 13" />{/if}
        {#if nErros > 4}<path class="forca-boneco" d="M76 76l-13 20" />{/if}
        {#if nErros > 5}<path class="forca-boneco" d="M76 76l13 20" />{/if}
        {#if resultado === 'derrota'}<path class="forca-olhos" d="M71 29l3 3m0-3l-3 3M78 29l3 3m0-3l-3 3" />{/if}
        {#if resultado === 'vitoria'}<path class="forca-sorriso" d="M60 70l8 8 18-22" />{/if}
      </svg>
      {#if f.tema}<p class="forca-tema"><span class="etiqueta" data-cor="secundaria">{f.tema}</span></p>{/if}
      <div class="forca-palavra" bind:clientWidth={largura} style="--casa:{casa}px" aria-label="Palavra: {caixas.map((m) => (m.visivel ? m.c : '_')).join('')}">
        {#each linhas as linha, i (i)}
          <div class="forca-linha-palavra">
            {#each linha as x (`${x.palavra}-${x.inicio}`)}
              <span class="forca-pedaco">
                {#each pedacos[x.palavra].slice(x.inicio, x.fim) as m, k (k)}
                  {#if m.letra}<span class="forca-letra" data-vazia={!m.visivel || undefined} data-erro={m.erro || undefined}>{m.visivel ? m.c.toUpperCase() : ''}</span>
                  {:else}<span class="forca-sinal">{m.c}</span>{/if}
                {/each}
                {#if x.continua}<span class="forca-sinal" aria-hidden="true">-</span>{/if}
              </span>
            {/each}
          </div>
        {/each}
      </div>
      {#if d && d.resultado}
        <div class="forca-rodada">
          <p>{d.resultado === 'vitoria' ? `O Jogador ${d.vez + 1} descobriu! +1 ponto.` : `O Jogador ${d.vez + 1} não descobriu.`}</p>
          {#if !s.terminou}<button class="botao botao-primario" type="button" onclick={proxima}><Icone nome="arrow-right" /><span>{d.rodada + 1 >= RODADAS ? 'Ver o resultado' : 'Próxima rodada'}</span></button>{/if}
        </div>
      {:else}
        <TecladoLetras aoTecla={tecla} {marca} comEnviar={false} semApagar />
      {/if}
    </div>
  {/if}
</Casca>

<style>
  .forca { display: flex; flex-direction: column; align-items: center; gap: 10px; padding-inline: var(--grade-margem-compacta); }
  .forca-desenho { width: min(68vw, 290px, calc((var(--altura-tela, 100dvh) - 440px))); min-width: 110px; height: auto; }
  .forca-estrutura { fill: none; stroke: var(--texto); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; opacity: 0.55; }
  .forca-boneco { fill: none; stroke: var(--primaria-texto); stroke-width: 4; stroke-linecap: round; animation: forca-entra 0.25s ease-out; }
  .forca-desenho[data-fim="derrota"] .forca-boneco { stroke: var(--erro-texto); }
  .forca-olhos { fill: none; stroke: var(--erro-texto); stroke-width: 2; stroke-linecap: round; }
  .forca-sorriso { fill: none; stroke: var(--sucesso); stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
  @keyframes forca-entra { from { opacity: 0; } }
  .forca-tema { margin: 0; }
  .forca { align-self: stretch; box-sizing: border-box; }
  .forca-palavra { display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
  .forca-linha-palavra { display: flex; justify-content: center; gap: 16px; }
  .forca-pedaco { display: flex; gap: 4px; }
  .forca-letra, .forca-sinal {
    display: grid; place-items: center; width: var(--casa, 32px); height: calc(var(--casa, 32px) * 1.27);
    font: 700 calc(var(--casa, 32px) * 0.68)/1 var(--font-interface); color: var(--texto);
  }
  .forca-letra { border-bottom: 3px solid var(--texto); }
  .forca-letra[data-vazia] { border-bottom-color: color-mix(in oklab, var(--texto) 45%, transparent); }
  .forca-letra[data-erro] { color: var(--erro-texto); }
  .forca-sinal { width: auto; }
  .forca-rodada { display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 8px; text-align: center; }
  .forca-rodada p { margin: 0; font: 600 1rem/1.4 var(--font-interface); }
  .forca-escrever { display: flex; flex-direction: column; gap: 14px; padding-inline: var(--grade-margem-compacta); max-width: 440px; margin-inline: auto; width: 100%; box-sizing: border-box; }
  .forca-vez { margin: 0; display: flex; align-items: center; gap: 8px; }
  .forca-linha { display: flex; gap: 6px; }
  .forca-linha .entrada { flex: 1; text-transform: uppercase; }
  .forca-oculta { -webkit-text-security: disc; }
</style>
