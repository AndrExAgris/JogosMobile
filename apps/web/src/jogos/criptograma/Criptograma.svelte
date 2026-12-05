<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { MAX_ERROS, base, lerFrases, novoCripto, palpite, resultado, type Cifra, type EstadoCripto, type NivelCripto } from '@ja/nucleo-palavras/criptograma';
  import textoFrases from '../../../../../data/criptograma/frases.txt?raw';
  import Casca from '../../lib/jogo/Casca.svelte';
  import TecladoLetras from '../../lib/jogo/TecladoLetras.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, tremer } from '../../lib/jogo/partida.ts';

  const ID = 'criptograma';
  const s = new Sessao<{ nivel: string }, EstadoCripto>(ID, {
    // Desfazer não devolve vida.
    manter: (atual, volta) => ({ ...volta, erros: Math.max(atual.erros, volta.erros) }),
  });
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Frases curtas, parte das letras já à mostra' },
    { id: 'medio', titulo: 'Médio', descricao: 'Duas letras à mostra' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Frases longas, nenhuma letra à mostra' },
  ];
  const CIFRAS: { id: Cifra; nome: string; descricao: string }[] = [
    { id: 'letras', nome: 'Letras', descricao: 'Cada letra virou outra letra, sem ordem' },
    { id: 'numeros', nome: 'Números', descricao: 'Cada letra virou um número de 1 a 26' },
    { id: 'cesar', nome: 'César', descricao: 'Todas as letras andaram o mesmo tanto no alfabeto' },
  ];
  const COMO = [
    'A frase está cifrada: cada letra foi trocada por um símbolo, e o mesmo símbolo é sempre a mesma letra. Acentos e cedilha não contam.',
    'Toque num símbolo e digite a letra que você acha que ele é. Se acertar, a letra aparece em todos os lugares daquele símbolo; se errar, conta um erro. Três erros acabam a partida.',
    'Por onde começar: palavras de uma letra costumam ser A, E ou O; "QUE", "NÃO", "UM" e "DE" aparecem muito; letra dobrada no meio da palavra costuma ser RR ou SS.',
    'Cifras (nos extras): Letras, a clássica; Números, a mesma ideia com números; César, em que todas as letras andaram o mesmo tanto no alfabeto (descobriu uma, descobre o deslocamento).',
  ];
  const FRASES = lerFrases(textoFrases);

  let cifra = $state<Cifra>((() => { try { return (localStorage.getItem('ja-criptograma-cifra') as Cifra) || 'letras'; } catch { return 'letras'; } })());
  const e = $derived(s.estado);
  let sel = $state<string | null>(null);
  let campo = $state<HTMLDivElement>();
  let piscar = $state<string | null>(null);

  function recentes(): string[] { try { return JSON.parse(localStorage.getItem('ja-criptograma-recentes') ?? '[]'); } catch { return []; } }
  function escolher(id: string) {
    try { localStorage.setItem('ja-criptograma-cifra', cifra); } catch { /* sem armazenamento */ }
    const nome = `${OPCOES.find((o) => o.id === id)!.titulo}, ${CIFRAS.find((c) => c.id === cifra)!.nome.toLowerCase()}`;
    void s.comecar(id, nome, () => {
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
  const marca = (l: string) => (e?.descobertas.includes(l) ? 'nao' : undefined);

  onMount(async () => { await s.carregar(); });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Criptograma" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível"
  tituloExtras="Cifra" resumoExtras={CIFRAS.find((c) => c.id === cifra)?.nome}
  tituloFim={s.terminou === 'vitoria' ? 'Decifrou!' : 'Não foi dessa vez'}
  textoFim={e ? `"${e.texto}"${e.autor ? ` (${e.autor})` : ''}` : ''} errosFim={e?.erros}>
  {#snippet depoisDaEscolha()}
    <div class="segmentado ja-segmentado-largo" role="group" aria-label="Cifra">
      {#each CIFRAS as c (c.id)}<button type="button" aria-pressed={cifra === c.id} onclick={() => (cifra = c.id)}>{c.nome}</button>{/each}
    </div>
    <p class="ja-dica">{CIFRAS.find((c) => c.id === cifra)?.descricao}</p>
  {/snippet}
  {#snippet faixa()}
    {#if e}<span class="cripto-vidas" aria-label="{MAX_ERROS - e.erros} vidas">{#each { length: MAX_ERROS } as _, i (i)}<Icone nome="heart" preenchido={i < MAX_ERROS - e.erros} pequeno />{/each}</span>{/if}
  {/snippet}
  {#if e}
    <div class="cripto">
      <div class="cripto-frase" bind:this={campo} data-cifra={e.cifra} role="group" aria-label="Frase cifrada">
        {#each palavras as p, i (i)}
          <span class="cripto-palavra">
            {#each p as x, k (k)}
              {#if x.b}
                <button type="button" class="cripto-casa" data-sel={(x.sim === sel && !x.aberta) || undefined} data-aberta={x.aberta || undefined}
                  data-piscar={(piscar && x.b === piscar) || undefined} disabled={x.aberta || !!s.terminou} onclick={() => (sel = x.sim)}>
                  <span class="cripto-letra">{x.aberta || s.terminou ? x.b.toUpperCase() : ''}</span>
                  <span class="cripto-simbolo">{x.sim}</span>
                </button>
              {:else}<span class="cripto-sinal">{x.c}</span>{/if}
            {/each}
          </span>
        {/each}
      </div>
      {#if s.terminou && e.autor}<p class="cripto-autor">— {e.autor}</p>{/if}
      {#if !s.terminou}<TecladoLetras aoTecla={tecla} {marca} comEnviar={false} semApagar />{/if}
    </div>
  {/if}
</Casca>

<style>
  .cripto { display: flex; flex-direction: column; align-items: center; gap: 12px; padding-inline: var(--grade-margem-compacta); }
  .cripto-frase {
    --c: clamp(22px, calc((100vw - 2 * var(--grade-margem-compacta)) / 12), 34px);
    display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 14px; max-width: 560px;
    max-height: calc(var(--altura-tela, 100dvh) - 400px); overflow-y: auto; padding: 4px;
  }
  .cripto-palavra { display: flex; gap: 3px; }
  .cripto-casa {
    display: flex; flex-direction: column; align-items: center; gap: 2px; width: var(--c); padding: 0; border: 0; background: none; cursor: pointer;
    color: var(--texto); font-family: var(--font-interface);
  }
  .cripto-letra {
    display: grid; place-items: center; width: 100%; height: calc(var(--c) * 1.15); border-radius: 6px 6px 0 0;
    border-bottom: 2px solid var(--texto); font: 700 calc(var(--c) * 0.62) / 1 var(--font-interface); text-transform: uppercase;
  }
  .cripto-simbolo { font: 600 calc(var(--c) * 0.46) / 1 var(--font-mono, monospace); color: var(--texto-secundario, var(--texto)); opacity: 0.8; text-transform: uppercase; }
  .cripto-frase[data-cifra="letras"] .cripto-simbolo, .cripto-frase[data-cifra="cesar"] .cripto-simbolo { color: var(--secundaria-texto); opacity: 1; }
  .cripto-casa[data-aberta] .cripto-letra { color: var(--texto); border-bottom-color: color-mix(in oklab, var(--texto) 30%, transparent); }
  .cripto-casa[data-aberta] { cursor: default; }
  .cripto-casa[data-sel] .cripto-letra { background: var(--primaria-fundo); border-bottom-color: var(--primaria); box-shadow: inset 0 0 0 2px var(--primaria); }
  .cripto-casa[data-piscar] .cripto-letra { background: var(--aviso-fundo, var(--primaria-fundo)); }
  .cripto-casa:disabled { opacity: 1; }
  .cripto-sinal { display: flex; align-items: flex-start; padding-top: calc(var(--c) * 0.3); font: 700 calc(var(--c) * 0.62) / 1 var(--font-interface); color: var(--texto); }
  .cripto-autor { margin: 0; font: italic 500 1rem/1.3 var(--font-leitura, serif); color: var(--texto); }
  .cripto-vidas { display: inline-flex; gap: 2px; color: var(--erro); }
</style>
