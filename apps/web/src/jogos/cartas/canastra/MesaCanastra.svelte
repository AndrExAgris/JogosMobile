<script lang="ts">
  import Dialogo from '../../../lib/jogo/Dialogo.svelte';
  import { usarNovas } from '../../../lib/jogo/novas.svelte.ts';
  /*
   * Mesa da Canastra, a mesma no jogo local e no multiplayer: os três outros lugares em cima (o
   * parceiro no meio), os jogos das duas duplas, monte, lixo e mortos, e a sua mão embaixo (em
   * fileiras, porque depois de levar o lixo ela cresce). Na vez: comprar do monte ou levar o lixo;
   * depois tocar nas cartas para escolher e usar Baixar (jogo novo), tocar num jogo da dupla
   * (juntar) ou Descartar (com uma carta escolhida).
   */
  import { Icone } from '@ja/ui';
  import { META, arrumar, canastra, dupla, pontosCarta, type AcaoCanastra, type CartaC, type ResultadoMao, type VisaoCanastra } from '@ja/nucleo-cartas/canastra';
  import Carta from '../Carta.svelte';

  interface Props { e: VisaoCanastra; eu: number; nomes: string[]; agir: (a: AcaoCanastra) => void; ativo: boolean }
  let { e, eu, nomes, agir, ativo }: Props = $props();
  const nome = (s: number) => (s === eu ? 'Você' : nomes[s] ?? `Jogador ${s + 1}`);
  const aberta = (c: CartaC) => ({ n: c.n, v: c.v, aberta: true });
  const verso = { n: 0, v: 1, aberta: false };
  const nos = $derived(dupla(eu));
  const minhaVez = $derived(ativo && e.vez === eu && e.vencedor === null);
  const mao = $derived(Array.isArray(e.maos[eu]) ? (e.maos[eu] as CartaC[]) : []);
  const lugares = $derived([1, 2, 3].map((k) => (eu + k) % 4));
  const topo = $derived(e.lixo.at(-1) ?? null);
  const qtd = (s: number) => (typeof e.maos[s] === 'number' ? (e.maos[s] as number) : (e.maos[s] as CartaC[]).length);

  const novas = usarNovas(() => mao.map((c) => String(c.id)));
  let sel = $state<number[]>([]);
  /** No fechado, antes de comprar já se escolhem as cartas que vão com o topo do lixo. */
  const escolhendo = $derived(minhaVez && (e.fase === 'jogar' || !!e.fechado));
  const comTopo = $derived(!!e.fechado && e.fase === 'comprar' && !!topo);
  $effect(() => { if (!escolhendo) sel = []; });
  $effect(() => { const ids = new Set(mao.map((c) => c.id)); if (sel.some((i) => !ids.has(i))) sel = sel.filter((i) => ids.has(i)); });
  const escolhidas = $derived(mao.filter((c) => sel.includes(c.id)));
  const podeBaixar = $derived(escolhidas.length >= 3 && !!arrumar(escolhidas, e.fechado));
  /** O lixo pode ser levado agora com o que está escolhido (jogo novo com o topo). */
  const podeLevar = $derived(!!topo && (!e.fechado || (escolhidas.length >= 2 && !!arrumar([...escolhidas, topo], true))));
  let verLixo = $state(false);
  /** Jogos da dupla em que as escolhidas encaixam (para destacar). */
  const encaixa = $derived(new Set(minhaVez && (comTopo || (e.fase === 'jogar' && escolhidas.length)) ? e.jogos[nos].map((j, k) => (arrumar([...j.cartas, ...escolhidas, ...(comTopo ? [topo!] : [])], e.fechado) ? k : -1)).filter((k) => k >= 0) : []));

  function tocar(c: CartaC) {
    if (!escolhendo) return;
    sel = sel.includes(c.id) ? sel.filter((i) => i !== c.id) : [...sel, c.id];
  }
  function levar() { agir(e.fechado ? { tipo: 'lixo', cartas: sel } : { tipo: 'lixo' }); }
  function juntar(k: number) {
    if (minhaVez && comTopo) { agir({ tipo: 'lixo', jogo: k, cartas: sel }); return; }
    if (!minhaVez || e.fase !== 'jogar' || !sel.length) return;
    agir({ tipo: 'juntar', jogo: k, cartas: sel });
  }

  // Resumo da mão que acabou: fica na tela até tocar em Continuar.
  let resumo = $state<{ r: ResultadoMao; rodada: number } | null>(null);
  let visto = -1;
  $effect(() => {
    if (e.ultimaMao && visto !== e.rodada + (e.vencedor !== null ? 1000 : 0)) {
      visto = e.rodada + (e.vencedor !== null ? 1000 : 0);
      resumo = { r: e.ultimaMao, rodada: e.rodada };
    }
  });

  const recado = $derived.by(() => {
    if (e.vencedor !== null) return e.vencedor === nos ? 'Sua dupla venceu!' : 'A outra dupla venceu';
    if (!minhaVez) return e.ultima && e.ultima.assento === e.vez ? `${nome(e.vez)}: ${e.ultima.texto.toLowerCase()}` : `Vez de ${nome(e.vez)}`;
    if (e.fase === 'comprar') return !e.fechado ? 'Sua vez: compre do monte ou leve o lixo' : podeLevar ? 'Pode levar o lixo com essas cartas' : encaixa.size ? 'Compre, ou toque no jogo destacado para usar o lixo' : 'Compre, ou escolha cartas que formem jogo com a do lixo';
    if (!sel.length) return 'Escolha cartas para baixar, juntar ou descartar';
    if (sel.length === 1 && !encaixa.size) return 'Descarte, ou escolha mais cartas';
    return encaixa.size ? 'Toque no jogo destacado para juntar' : podeBaixar ? 'Pode baixar esse jogo' : 'Essas cartas ainda não formam jogo';
  });
  const pontosJogos = (d: number) => e.jogos[d].reduce((t, j) => t + j.cartas.reduce((s, c) => s + pontosCarta(c), 0), 0);
  const POR_FILA = 11;
  const filas = $derived(Math.max(1, Math.ceil(mao.length / POR_FILA)));
  const porFila = $derived(Math.min(Math.ceil(mao.length / filas), POR_FILA));
</script>

<div class="ja-poquer canastra">
  <div class="ja-truco-feltro canastra-feltro">
    <div class="canastra-placar">
      <span class="etiqueta" data-cor="primaria">Nós {e.placar[nos]}</span>
      <span class="canastra-meta">até {META}</span>
      <span class="etiqueta" data-cor="secundaria">Eles {e.placar[1 - nos]}</span>
    </div>
    <div class="ja-poquer-outros" data-muitos style:--cols="3">
      {#each lugares as s (s)}
        <div class="ja-poquer-lugar" data-vez={(e.vez === s && e.vencedor === null) || undefined} data-parceiro={dupla(s) === nos || undefined}>
          <span class="ja-poquer-nome">{nome(s)}</span>
          <span class="ja-poquer-aposta"><Icone nome="cards" /> {qtd(s)}</span>
        </div>
      {/each}
    </div>
    <div class="canastra-mesa">
      {#each [1 - nos, nos] as d (d)}
        <section class="canastra-dupla" data-nos={d === nos || undefined}>
          <h3 class="canastra-titulo">{d === nos ? 'Nós' : 'Eles'} <span>{pontosJogos(d)} pts{e.pegouMorto[d] ? ' · pegou o morto' : ''}</span></h3>
          <div class="canastra-jogos">
            {#each e.jogos[d] as j, k (k)}
              <button class="canastra-jogo" type="button" disabled={d !== nos || !minhaVez || (comTopo ? !encaixa.has(k) : e.fase !== 'jogar' || !sel.length)} data-encaixa={(d === nos && encaixa.has(k)) || undefined} data-canastra={canastra(j) ? (j.suja ? 'suja' : 'limpa') : undefined} onclick={() => juntar(k)} aria-label="Jogo de {j.cartas.length} cartas{canastra(j) ? (j.suja ? ', canastra suja' : ', canastra limpa') : ''}">
                {#each j.cartas as c (c.id)}<Carta carta={aberta(c)} />{/each}
                {#if canastra(j)}<span class="canastra-selo">{j.suja ? 'Suja' : 'Limpa'}</span>{/if}
              </button>
            {:else}
              <span class="canastra-vazio">Nenhum jogo ainda</span>
            {/each}
          </div>
        </section>
      {/each}
    </div>
    <div class="canastra-centro">
      <button class="canastra-pilha" type="button" disabled={!minhaVez || e.fase !== 'comprar'} aria-label="Comprar do monte ({e.monte} cartas)" onclick={() => agir({ tipo: 'comprar' })}>
        <Carta carta={verso} /><span class="canastra-conta">monte {e.monte}</span>
      </button>
      <button class="canastra-pilha" type="button" disabled={!minhaVez || e.fase !== 'comprar' || !podeLevar} aria-label="Levar o lixo ({e.lixo.length} cartas)" onclick={levar}>
        <span class="canastra-lixo">
          {#each e.lixo.slice(e.fechado ? -1 : -4) as c (c.id)}<Carta carta={aberta(c)} />{:else}<Carta carta={null} vazia="vazio" />{/each}
        </span>
        <span class="canastra-conta">lixo {e.lixo.length}</span>
      </button>
      <div class="canastra-mortos" aria-label="Mortos na mesa: {e.mortos}">
        <span class="canastra-mortos-pilha">{#each { length: e.mortos } as _, k (k)}<Carta carta={verso} />{/each}</span>
        <span class="canastra-conta">{e.mortos === 1 ? '1 morto' : `${e.mortos} mortos`}</span>
      </div>
      {#if !e.fechado && e.lixo.length > 1}<button class="botao botao-terciario canastra-ver" type="button" onclick={() => (verLixo = true)}><span>Ver o lixo</span></button>{/if}
    </div>
    <div class="ja-truco-recado" aria-live="polite"><span class="ja-cassino-faixa">{recado}</span></div>
    <div class="canastra-eu" data-vez={minhaVez || undefined}>
      <div class="canastra-mao" style:--por={porFila} style:--filas={filas}>
        {#each mao as c, i (c.id)}
          <button class="canastra-carta" type="button" data-nova={novas.tem(i) || undefined} data-sel={sel.includes(c.id) || undefined} disabled={!escolhendo} aria-pressed={sel.includes(c.id)} onclick={() => tocar(c)}>
            <Carta carta={aberta(c)} />
          </button>
        {/each}
      </div>
    </div>
  </div>
  <div class="ja-cassino-acoes">
    <div class="ja-cassino-botoes">
      {#if minhaVez && e.fase === 'comprar'}
        <button class="botao" type="button" disabled={!podeLevar} onclick={levar}><Icone nome="stack-2" /><span>Levar o lixo</span></button>
        <button class="botao botao-primario" type="button" onclick={() => agir({ tipo: 'comprar' })}><Icone nome="cards" /><span>Comprar</span></button>
      {:else}
        <button class="botao" type="button" disabled={!minhaVez || !podeBaixar} onclick={() => agir({ tipo: 'baixar', cartas: sel })}><Icone nome="arrow-up" /><span>Baixar</span></button>
        <button class="botao botao-primario" type="button" disabled={!minhaVez || sel.length !== 1} onclick={() => agir({ tipo: 'descartar', carta: sel[0] })}><Icone nome="arrow-down" /><span>Descartar</span></button>
      {/if}
    </div>
  </div>
  {#if resumo}
    {const r = $derived(resumo.r)}
    <div class="canastra-resumo" role="dialog" aria-label="Fim da mão">
      <div class="painel canastra-resumo-cartao">
        <h2 class="ui-subtitulo">{e.vencedor !== null ? (e.vencedor === nos ? 'Sua dupla venceu!' : 'A outra dupla venceu') : r.bateu !== null ? `${nome(r.bateu)} bateu` : 'O monte acabou'}</h2>
        <table class="canastra-tabela">
          <thead><tr><th></th><th>Nós</th><th>Eles</th></tr></thead>
          <tbody>
            {#each [['Cartas na mesa', 'cartas'], ['Canastras', 'canastras'], ['Batida', 'bater'], ['Morto', 'morto'], ['Cartas na mão', 'mao']] as [rot, k] (k)}
              {const ch = $derived(k as 'cartas' | 'canastras' | 'bater' | 'morto' | 'mao')}
              <tr><td>{rot}</td><td class="ja-numero">{r.duplas[nos][ch]}</td><td class="ja-numero">{r.duplas[1 - nos][ch]}</td></tr>
            {/each}
            <tr class="canastra-total"><td>Nesta mão</td><td class="ja-numero">{r.duplas[nos].total}</td><td class="ja-numero">{r.duplas[1 - nos].total}</td></tr>
            <tr class="canastra-total"><td>Placar</td><td class="ja-numero">{e.placar[nos]}</td><td class="ja-numero">{e.placar[1 - nos]}</td></tr>
          </tbody>
        </table>
        <button class="botao botao-primario ja-botao-largo" type="button" onclick={() => (resumo = null)}><Icone nome="check" /><span>{e.vencedor !== null ? 'Ver a mesa' : 'Próxima mão'}</span></button>
      </div>
    </div>
  {/if}
</div>

<Dialogo bind:aberto={verLixo} titulo="Lixo ({e.lixo.length} cartas)">
  <div class="canastra-lixo-todo">{#each e.lixo as c (c.id)}<Carta carta={aberta(c)} />{/each}</div>
  {#snippet acoes()}<button class="botao botao-primario" type="button" onclick={() => (verLixo = false)}><span>Fechar</span></button>{/snippet}
</Dialogo>

<style>
  .canastra-lixo-todo { --carta-l: 44px; --carta-a: 62px; display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .canastra-ver { min-height: 48px; color: var(--ja-branca); }
  .canastra { position: relative; }
  .canastra-feltro { grid-template-rows: auto auto minmax(0, 1fr) auto auto auto; gap: 8px; min-width: 0; padding: 10px; }
  .canastra-feltro > :global(*) { min-width: 0; }
  .canastra-placar { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .canastra-meta { font: 500 0.75rem/1 var(--font-interface); color: var(--ja-branca); opacity: 0.7; }
  .canastra :global(.ja-poquer-lugar) { flex-direction: row; justify-content: center; gap: 8px; padding: 4px; }
  .canastra :global(.ja-poquer-lugar[data-parceiro]) :global(.ja-poquer-nome) { color: color-mix(in oklab, var(--primaria) 60%, var(--ja-branca)); }
  .canastra :global(.ja-poquer-aposta) { display: inline-flex; align-items: center; gap: 2px; }
  .canastra :global(.ja-poquer-aposta svg) { width: 14px; height: 14px; }
  .canastra-mesa { overflow-y: auto; display: flex; flex-direction: column; gap: 6px; --carta-l: clamp(28px, 8.4vw, 36px); }
  .canastra-dupla { border-radius: var(--raio-controle); padding: 4px 6px 6px; background: color-mix(in oklab, black 18%, transparent); }
  .canastra-dupla[data-nos] { background: color-mix(in oklab, black 8%, transparent); }
  .canastra-titulo { margin: 0 0 4px; font: 600 0.78rem/1.2 var(--font-interface); color: var(--ja-branca); }
  .canastra-titulo span { font-weight: 400; opacity: 0.75; }
  .canastra-jogos { display: flex; flex-wrap: wrap; gap: 6px 8px; min-height: calc(var(--carta-l) * 1.4); align-items: center; }
  .canastra-vazio { font: 400 0.75rem var(--font-interface); color: var(--ja-branca); opacity: 0.55; }
  .canastra-jogo { position: relative; display: flex; padding: 2px; border: 0; border-radius: 4px; background: none; }
  .canastra-jogo:disabled { opacity: 1; }
  .canastra-jogo :global(.ja-carta) + :global(.ja-carta) { margin-left: calc(var(--carta-l) * -0.6); }
  /* Cartas miúdas: o índice grande sobre a arte deixa ler o valor (só aqui, não nas paciências). */
  .canastra-jogo :global(.ja-carta-indice) { display: flex; flex-direction: column; align-items: center; color: var(--ja-preta); }
  .canastra-jogo :global(.ja-carta[data-vermelha] .ja-carta-indice) { color: var(--ja-vermelha); }
  .canastra-jogo[data-encaixa] { box-shadow: 0 0 0 2px var(--primaria); background: color-mix(in oklab, var(--primaria) 30%, transparent); }
  .canastra-jogo[data-canastra="limpa"] { box-shadow: inset 0 -3px 0 var(--sucesso); }
  .canastra-jogo[data-canastra="suja"] { box-shadow: inset 0 -3px 0 var(--aviso); }
  .canastra-selo {
    position: absolute; right: 0; top: -6px; padding: 1px 4px; border-radius: 3px; font: 700 0.6rem/1.2 var(--font-interface);
    background: var(--ja-branca); color: var(--ja-preta);
  }
  .canastra-centro { display: flex; justify-content: center; align-items: flex-end; gap: 18px; --carta-l: clamp(40px, 11vw, 52px); }
  .canastra-pilha { padding: 0; border: 0; background: none; display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .canastra-pilha:not(:disabled) :global(.ja-carta) { box-shadow: 0 0 0 2px var(--primaria); }
  .canastra-lixo { display: flex; }
  .canastra-lixo :global(.ja-carta) + :global(.ja-carta) { margin-left: calc(var(--carta-l) * -0.7); }
  .canastra-mortos { display: flex; flex-direction: column; align-items: center; gap: 3px; --carta-l: clamp(26px, 7vw, 34px); }
  .canastra-mortos-pilha { display: flex; min-height: calc(var(--carta-l) * 1.4); }
  .canastra-mortos-pilha :global(.ja-carta) { rotate: 90deg; }
  .canastra-mortos-pilha :global(.ja-carta) + :global(.ja-carta) { margin-left: calc(var(--carta-l) * -0.6); }
  .canastra-conta { font: 600 0.72rem/1 var(--font-interface); color: var(--ja-branca); opacity: 0.85; }
  .canastra-eu { container-type: inline-size; width: 100%; }
  .canastra-mao {
    --carta-l: min(58px, calc((100cqw - 4px) / (var(--por) * 0.56 + 0.44)));
    display: grid; justify-content: center; padding-top: 12px;
    grid-template-columns: repeat(var(--por), calc(var(--carta-l) * 0.56));
    grid-auto-rows: calc(var(--carta-l) * 1.4 * 0.62);
    padding-bottom: calc(var(--carta-l) * 1.4 * 0.38 + 2px); padding-right: calc(var(--carta-l) * 0.44);
  }
  .canastra-carta { padding: 0; border: 0; background: none; width: var(--carta-l); transition: translate 0.12s ease-out; }
  .canastra-carta[data-nova]:not([data-sel]) :global(.ja-carta) { box-shadow: 0 0 0 3px var(--secundaria); }
  .canastra-carta:disabled { opacity: 1; }
  .canastra-carta[data-sel] { translate: 0 -10px; }
  .canastra-carta[data-sel] :global(.ja-carta) { box-shadow: 0 0 0 3px var(--primaria); }
  .canastra-resumo { position: absolute; inset: 0; display: grid; place-items: center; padding: 16px; background: color-mix(in oklab, black 45%, transparent); z-index: 5; }
  .canastra-resumo-cartao { width: min(100%, 360px); display: flex; flex-direction: column; gap: 12px; }
  .canastra-tabela { width: 100%; border-collapse: collapse; font: 400 0.9rem var(--font-interface); }
  .canastra-tabela th, .canastra-tabela td { padding: 4px 6px; text-align: right; }
  .canastra-tabela th:first-child, .canastra-tabela td:first-child { text-align: left; }
  .canastra-total td { font-weight: 700; border-top: 1px solid var(--borda); }
</style>
