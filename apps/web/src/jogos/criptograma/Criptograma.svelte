<script lang="ts">
  /*
   * Criptograma (cada letra virou um número) e Cifra de César (todas as letras andaram o mesmo tanto no
   * alfabeto): a mesma tela, dois jogos (separados em 07/12/2026). A cifra de letras sem ordem saiu.
   */
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, quebrarLinhas, sementeNova } from '@ja/contrato';
  import { MAX_ERROS, base, deslocamento, lerFrases, novoCripto, palpite, resultado, type Cifra, type EstadoCripto, type NivelCripto } from '@ja/nucleo-palavras/criptograma';
  import textoFrases from '../../../../../data/criptograma/frases.txt?raw';
  import Casca from '../../lib/jogo/Casca.svelte';
  import TecladoLetras from '../../lib/jogo/TecladoLetras.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, tremer } from '../../lib/sensacao.ts';

  let { cifra = 'numeros' }: { cifra?: Cifra } = $props();
  // A cifra decide o jogo (Criptograma ou César) e não muda com a tela aberta.
  // svelte-ignore state_referenced_locally
  const cesar = cifra === 'cesar';
  const ID = cesar ? 'cesar' : 'criptograma';
  const TITULO = cesar ? 'Cifra de César' : 'Criptograma';
  const s = new Sessao<{ nivel: string }, EstadoCripto>(ID, {
    // Desfazer não devolve vida.
    manter: (atual, volta) => ({ ...volta, erros: Math.max(atual.erros, volta.erros) }),
  });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Frases curtas, parte das letras já à mostra' },
    { id: 'medio', titulo: 'Médio', descricao: 'Duas letras à mostra' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Frases longas, nenhuma letra à mostra' },
  ];
  const COMO = cesar ? [
    'A frase está cifrada com a cifra de César: todas as letras andaram o mesmo tanto no alfabeto. Se o A virou E (andou 4), o B virou F, o C virou G, e assim por diante; depois do Z, volta para o A. Acentos e cedilha não contam.',
    'Toque numa letra cifrada e digite a letra que você acha que ela é. Se acertar, ela aparece em todos os lugares; se errar, conta um erro. Três erros acabam a partida.',
    'Descobriu uma letra, descobriu o deslocamento: as outras saem contando no alfabeto. Palavras de uma letra costumam ser A, E ou O; "QUE", "NÃO" e "DE" aparecem muito.',
  ] : [
    'A frase está cifrada: cada letra foi trocada por um número de 1 a 26, e o mesmo número é sempre a mesma letra. Acentos e cedilha não contam.',
    'Toque num símbolo e digite a letra que você acha que ele é. Se acertar, a letra aparece em todos os lugares daquele símbolo; se errar, conta um erro. Três erros acabam a partida.',
    'Por onde começar: palavras de uma letra costumam ser A, E ou O; "QUE", "NÃO", "UM" e "DE" aparecem muito; letra dobrada no meio da palavra costuma ser RR ou SS.',
  ];
  const FRASES = lerFrases(textoFrases);

  const e = $derived(s.estado);
  let sel = $state<string | null>(null);
  let campo = $state<HTMLDivElement>();
  let piscar = $state<string | null>(null);

  function recentes(): string[] { try { return JSON.parse(localStorage.getItem('ja-criptograma-recentes') ?? '[]'); } catch { return []; } }
  function escolher(id: string) {
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => {
      const est = novoCripto(FRASES, id as NivelCripto, cifra, criarAleatorio(sementeNova()), recentes());
      try { localStorage.setItem('ja-criptograma-recentes', JSON.stringify([est.texto, ...recentes()].slice(0, 60))); } catch { /* sem armazenamento */ }
      return { quebra: { nivel: id }, estado: est };
    });
  }

  /** Palavras da frase, cada caractere com o seu símbolo (ou sinal à mostra). */
  const palavras = $derived.by(() => {
    if (!e) return [];
    return e.texto.split(' ').map((p) => [...p].map((c) => {
      const b = base(c);
      return b ? { c, b, sim: e.codigo[b], aberta: e.descobertas.includes(b) } : { c, b: null, sim: '', aberta: true };
    }));
  });
  /*
   * Linhas da frase: o navegador não parte uma palavra feita de botões, então a quebra é feita aqui,
   * pela largura da tela (uma palavra maior que a linha é partida com hífen).
   */
  let largura = $state(0);
  const util = $derived(Math.max(0, largura - 8)); // tira o padding da frase
  // As casas encolhem (até 22 px) para a palavra mais longa caber inteira; só parte se nem assim couber.
  const maior = $derived(Math.max(1, ...palavras.map((p) => p.length)));
  const casa = $derived(Math.min(34, Math.max(22, Math.min(util / 12, (util + 3) / maior - 3))));
  const linhas = $derived(quebrarLinhas(palavras.map((p) => p.length), util ? Math.floor((util + 3) / (casa + 3)) : 99));
  const ordem = $derived(palavras.flat().filter((x) => x.b && !x.aberta).map((x) => x.sim));
  // A seleção vai sozinha para o primeiro símbolo que falta.
  $effect(() => { if (e && (!sel || !ordem.includes(sel))) sel = ordem[0] ?? null; });

  function tecla(t: string) {
    if (!e || !sel || s.terminou) return;
    const l = base(t);
    if (!l) return;
    if (e.descobertas.includes(l)) { piscar = l; setTimeout(() => (piscar = null), 400); return; }
    const { estado, certo } = palpite(e, sel, l);
    if (estado === e) return;
    s.mudar(estado);
    if (certo) {
      sentir('peca');
      const i = ordem.indexOf(sel);
      sel = ordem.slice(i + 1).find((x) => x !== sel) ?? ordem.find((x) => x !== sel) ?? null;
    } else { sentir('erro'); tremer(campo); }
    const r = resultado(estado);
    if (r) void s.terminar(r);
  }
  /** No fim: a frase e, na César, o deslocamento (para conferir: "andou 4, A virou E"). */
  const textoFim = $derived.by(() => {
    if (!e) return '';
    const frase = `"${e.texto}"${e.autor ? ` (${e.autor})` : ''}`;
    const d = deslocamento(e);
    return d === null ? frase : `${frase} Cada letra andou ${d} no alfabeto: A virou ${e.codigo.a.toUpperCase()}, B virou ${e.codigo.b.toUpperCase()}.`;
  });
  const marca = (l: string) => (e?.descobertas.includes(l) ? 'nao' : undefined);

  onMount(async () => { await s.carregar(); });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo={TITULO} comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível"
  tituloFim={s.terminou === 'vitoria' ? 'Decifrou!' : 'Não foi dessa vez'}
  {textoFim} errosFim={e?.erros}>
  {#snippet faixa()}
    {#if e}<span class="cripto-vidas" aria-label="{MAX_ERROS - e.erros} vidas">{#each { length: MAX_ERROS } as _, i (i)}<Icone nome="heart" preenchido={i < MAX_ERROS - e.erros} pequeno />{/each}</span>{/if}
  {/snippet}
  {#if e}
    <div class="cripto">
      <div class="cripto-frase" bind:this={campo} bind:clientWidth={largura} style="--c:{casa}px" data-cifra={e.cifra} role="group" aria-label="Frase cifrada">
        {#each linhas as linha, i (i)}
          <div class="cripto-linha">
            {#each linha as pedaco (`${pedaco.palavra}-${pedaco.inicio}`)}
              <span class="cripto-palavra">
                {#each palavras[pedaco.palavra].slice(pedaco.inicio, pedaco.fim) as x, k (k)}
                  {#if x.b}
                    <button type="button" class="cripto-casa" data-sel={(x.sim === sel && !x.aberta) || undefined} data-aberta={x.aberta || undefined}
                      data-piscar={(piscar && x.b === piscar) || undefined} disabled={x.aberta || !!s.terminou} onclick={() => (sel = x.sim)}>
                      <span class="cripto-letra">{x.aberta || s.terminou ? x.b.toUpperCase() : ''}</span>
                      <span class="cripto-simbolo">{x.sim}</span>
                    </button>
                  {:else}<span class="cripto-sinal">{x.c}</span>{/if}
                {/each}
                {#if pedaco.continua}<span class="cripto-sinal cripto-hifen" aria-hidden="true">-</span>{/if}
              </span>
            {/each}
          </div>
        {/each}
      </div>
      {#if s.terminou && e.autor}<p class="cripto-autor">— {e.autor}</p>{/if}
      {#if !s.terminou}<TecladoLetras aoTecla={tecla} {marca} comEnviar={false} semApagar />{/if}
    </div>
  {/if}
</Casca>

<style>
  .cripto { display: flex; flex-direction: column; align-items: center; gap: 12px; padding-inline: var(--grade-margem-compacta); align-self: stretch; box-sizing: border-box; }
  .cripto-frase {
    display: flex; flex-direction: column; align-items: center; gap: 10px; width: 100%; max-width: 560px; box-sizing: border-box;
    max-height: calc(var(--altura-tela, 100dvh) - 400px); overflow-y: auto; overflow-x: hidden; padding: 4px;
  }
  .cripto-linha { display: flex; justify-content: center; gap: 14px; max-width: 100%; }
  .cripto-palavra { display: flex; gap: 3px; }
  .cripto-hifen { width: calc(var(--c) * 0.5); justify-content: center; }
  .cripto-casa {
    display: flex; flex-direction: column; align-items: center; gap: 2px; width: var(--c); padding: 0; border: 0; background: none; cursor: pointer;
    color: var(--texto); font-family: var(--font-interface);
  }
  .cripto-letra {
    display: grid; place-items: center; width: 100%; height: calc(var(--c) * 1.15); border-radius: 6px 6px 0 0;
    border-bottom: 2px solid var(--texto); font: 700 calc(var(--c) * 0.62) / 1 var(--font-interface); text-transform: uppercase;
  }
  .cripto-simbolo { font: 600 calc(var(--c) * 0.46) / 1 var(--font-mono, monospace); color: var(--texto-secundario, var(--texto)); opacity: 0.8; text-transform: uppercase; }
  .cripto-frase[data-cifra="cesar"] .cripto-simbolo { color: var(--secundaria-texto); opacity: 1; }
  .cripto-casa[data-aberta] .cripto-letra { color: var(--texto); border-bottom-color: color-mix(in oklab, var(--texto) 30%, transparent); }
  .cripto-casa[data-aberta] { cursor: default; }
  .cripto-casa[data-sel] .cripto-letra { background: var(--primaria-fundo); border-bottom-color: var(--primaria); box-shadow: inset 0 0 0 2px var(--primaria); }
  .cripto-casa[data-piscar] .cripto-letra { background: var(--aviso-fundo, var(--primaria-fundo)); }
  .cripto-casa:disabled { opacity: 1; }
  .cripto-sinal { display: flex; align-items: flex-start; padding-top: calc(var(--c) * 0.3); font: 700 calc(var(--c) * 0.62) / 1 var(--font-interface); color: var(--texto); }
  .cripto-autor { margin: 0; font: italic 500 1rem/1.3 var(--font-leitura, serif); color: var(--texto); }
  .cripto-vidas { display: inline-flex; gap: 2px; color: var(--erro); }
</style>
