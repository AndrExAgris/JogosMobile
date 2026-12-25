<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { conferirCasa, gerarGrade, textoPista, type GradePaises, type NivelGrade } from '@ja/geo/grade';
  import { pais, type Pais } from '@ja/geo/paises';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, tremer } from '../../lib/sensacao.ts';
  import CampoPais from './CampoPais.svelte';
  import { bandeira } from './bandeiras.ts';

  interface Estado { casas: (string | null)[]; erros: number }
  const s = new Sessao<GradePaises, Estado>('grade-paises');
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: 'Muitos países servem em cada casa' },
    { id: 'medio', titulo: 'Médio', descricao: 'Com fronteiras e número de vizinhos' },
    { id: 'dificil', titulo: 'Difícil', descricao: 'Poucos países servem em cada casa' },
  ];
  const COMO = [
    'Cada casa pede um país que sirva em duas pistas: a da linha e a da coluna. Preencha as nove casas sem repetir país.',
    'Toque numa casa e digite o país. Se ele não servir, o jogo diz por quê e conta um erro. Os erros aparecem no fim, mas não acabam a partida.',
    'Travou porque já usou o país que faltava? Toque na casa preenchida para tirar ele de lá e usar em outra. Toda grade tem solução.',
    'Só contam fronteiras por terra do território principal de cada país: a Guiana Francesa, por exemplo, não faz da França vizinha do Brasil.',
  ];

  const g = $derived(s.quebra);
  const e = $derived(s.estado);
  const usados = $derived((e?.casas ?? []).filter((x) => x !== null));
  let sel = $state(0);
  let aviso = $state('');
  let desistindo = $state(false);
  let tabuleiro = $state<HTMLElement>();
  const proximaVazia = (casas: (string | null)[], de: number) => { for (let k = 0; k < 9; k++) if (!casas[(de + k) % 9]) return (de + k) % 9; return -1; };

  function comecar(id: string) {
    aviso = '';
    sel = 0;
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => ({ quebra: gerarGrade(id as NivelGrade, criarAleatorio(sementeNova())), estado: { casas: Array(9).fill(null), erros: 0 } }));
  }
  function tentar(p: Pais) {
    if (!e || !g || s.terminou || sel < 0) return;
    const erro = conferirCasa(g, sel, p);
    if (erro) {
      s.mudar({ ...e, erros: e.erros + 1 }, false);
      aviso = erro;
      sentir('erro');
      tremer(tabuleiro?.querySelector<HTMLElement>(`[data-casa="${sel}"]`));
      return;
    }
    const casas = e.casas.map((x, i) => (i === sel ? p.id : x));
    aviso = '';
    s.mudar({ ...e, casas }, false);
    sentir('acerto');
    sel = proximaVazia(casas, sel);
    if (sel < 0) void s.terminar('vitoria');
  }
  function tocar(i: number) {
    if (!e || s.terminou) return;
    aviso = '';
    if (e.casas[i]) s.mudar({ ...e, casas: e.casas.map((x, k) => (k === i ? null : x)) }, false);
    sel = i;
  }
  const pistas = $derived(g && sel >= 0 ? [textoPista(g.linhas[Math.floor(sel / 3)]), textoPista(g.colunas[sel % 3])] : []);
  /** Depois de desistir, as casas que faltavam mostram um país que servia. */
  const respostas = $derived.by(() => {
    if (!e || !g) return [];
    if (s.terminou !== 'derrota') return e.casas;
    // A solução guardada vale inteira; misturar com o que a pessoa pôs poderia repetir país.
    return e.casas.every((x) => !x || !g.solucao.includes(x) || g.solucao.indexOf(x) === e.casas.indexOf(x)) ? e.casas.map((x, i) => x ?? g.solucao[i]) : g.solucao;
  });
  $effect(() => { if (s.fase === 'jogo' && s.retomada) untrack(() => (sel = proximaVazia(s.estado?.casas ?? [], 0))); });
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());
</script>

<Casca fimNeutro sessao={s} titulo="Grade de Países" comoJogar={COMO} opcoes={OPCOES} aoEscolher={comecar} semDesfazer
  tituloFim={s.terminou === 'derrota' ? 'Uma solução' : undefined} textoFim={s.terminou === 'derrota' ? 'As casas que faltavam mostram países que serviam.' : ''} errosFim={e?.erros}>
  {#snippet faixa()}{#if e}<span class="ja-placar-item"><span class="ja-numero">{usados.length}</span> de 9{e.erros ? ` · ${e.erros} ${e.erros === 1 ? 'erro' : 'erros'}` : ''}</span>{/if}{/snippet}
  {#if g && e}
    <div class="ja-centro">
      <div class="grade-paises" bind:this={tabuleiro}>
        <span></span>
        {#each g.colunas as q, k (k)}<span class="pista" data-ativa={(!s.terminou && sel >= 0 && sel % 3 === k) || undefined}>{textoPista(q)}</span>{/each}
        {#each g.linhas as q, li (li)}
          <span class="pista" data-ativa={(!s.terminou && sel >= 0 && Math.floor(sel / 3) === li) || undefined}>{textoPista(q)}</span>
          {#each [0, 1, 2] as c (c)}
            {const i = li * 3 + c}
            {const id = $derived(respostas[i])}
            <button type="button" class="casa" data-casa={i} data-sel={(!s.terminou && sel === i) || undefined} data-dada={(!!id && !e.casas[i]) || undefined} disabled={!!s.terminou} onclick={() => tocar(i)}
              aria-label="{textoPista(q)}, {textoPista(g.colunas[c])}: {id ? `${pais(id).nome}, tocar tira` : 'vazia'}">
              {#if id}<img src={bandeira(pais(id).iso2)} alt="" /><span>{pais(id).nome}</span>{:else}<Icone nome="plus" />{/if}
            </button>
          {/each}
        {/each}
      </div>
    </div>
    {#if !s.terminou}
      <p class="ja-dica" role="status" data-erro={aviso ? '' : undefined}>{aviso || pistas.join(' + ')}</p>
      <CampoPais {usados} desabilitado={sel < 0} aoEscolher={tentar} />
      <div class="ja-centro"><button class="botao botao-terciario" type="button" onclick={() => (desistindo = true)}><span>Desistir e ver uma solução</span></button></div>
    {/if}
  {/if}
</Casca>

<Dialogo bind:aberto={desistindo} titulo="Ver uma solução?">
  <p>A partida acaba e as casas que faltam são preenchidas.</p>
  {#snippet acoes()}
    <button class="botao botao-terciario" type="button" onclick={() => (desistindo = false)}><span>Continuar jogando</span></button>
    <button class="botao botao-primario" type="button" onclick={() => { desistindo = false; void s.terminar('derrota'); }}><span>Ver solução</span></button>
  {/snippet}
</Dialogo>

<style>
  .grade-paises { display: grid; grid-template-columns: minmax(0, 0.95fr) repeat(3, minmax(0, 1fr)); gap: 5px; width: calc(100% - 2 * var(--grade-margem-compacta)); max-width: 480px; }
  .pista { display: grid; place-items: center; padding: 6px 4px; border-radius: var(--raio-controle); background: var(--superficie); color: var(--texto-2); font: 600 12px/15px var(--font-interface); text-align: center; overflow-wrap: anywhere; hyphens: auto; }
  .pista[data-ativa] { background: var(--secundaria-fundo); color: var(--secundaria-texto); }
  .casa {
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-width: 0; min-height: 84px; padding: 4px;
    border: 2px solid var(--borda); border-radius: var(--raio-controle); background: var(--superficie-elevada); color: var(--texto-2); cursor: pointer; font: 600 12px/14px var(--font-interface);
  }
  .casa img { width: 46px; max-width: 80%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 3px; box-shadow: 0 0 0 1px var(--borda); }
  .casa span { max-width: 100%; color: var(--texto); text-align: center; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .casa[data-sel] { border-color: var(--primaria); background: var(--primaria-fundo); color: var(--primaria-texto); }
  .casa[data-dada] { border-style: dashed; opacity: 0.8; }
  .casa:disabled { cursor: default; }
  .ja-dica[data-erro] { color: var(--erro-texto, var(--erro)); }
</style>
