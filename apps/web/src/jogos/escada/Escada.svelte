<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { atual, chegou, conferir, dica, montarGrafo, sortearEscada, subir, type EstadoEscada, type Grafo } from '@ja/nucleo-palavras/escada';
  import termo from '../../../../../data/palavras/termo.json';
  import roda from '../../../../../data/palavras/roda.json';
  import Casca from '../../lib/jogo/Casca.svelte';
  import Status from '../../lib/jogo/Status.svelte';
  import TecladoLetras from '../../lib/jogo/TecladoLetras.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { sentir, tremer } from '../../lib/sensacao.ts';

  const ID = 'escada';
  const s = new Sessao<{ n: number }, EstadoEscada>(ID);
  const OPCOES = [
    { id: 'facil', titulo: 'Fácil', descricao: '4 letras, 3 ou 4 trocas' },
    { id: 'medio', titulo: 'Médio', descricao: '4 letras, 5 ou 6 trocas' },
    { id: 'dificil', titulo: 'Difícil', descricao: '5 letras, 6 a 9 trocas' },
  ];
  const NIVEL: Record<string, { n: number; faixa: [number, number] }> = { facil: { n: 4, faixa: [3, 4] }, medio: { n: 4, faixa: [5, 6] }, dificil: { n: 5, faixa: [6, 9] } };
  const COMO = [
    'Chegue da palavra de cima à de baixo trocando uma letra por vez. Cada degrau tem que ser uma palavra de verdade.',
    'Toque numa letra da linha nova para escolher qual trocar e digite a letra nova. Quando forma uma palavra, ela entra na escada; Enter também confirma.',
    'Letras já iguais às da palavra final ficam marcadas. Não precisa achar o caminho mais curto: no fim, o seu caminho é comparado com o mínimo (contado com palavras comuns).',
    'Acentos não contam. A dica mostra o próximo degrau de um caminho mais curto.',
  ];

  /** Dicionários por tamanho: comuns (para o mínimo e as pontas) e todas as válidas. */
  const cache = new Map<number, { comuns: Grafo; todas: Grafo; validas: Set<string>; pontas: string[] }>();
  function dicionario(n: number) {
    let d = cache.get(n);
    if (d) return d;
    const r = roda as { comuns: string[]; bonus: string[] };
    const t = termo as { respostas: string[]; palpites: string[] };
    const comunsLista = n === 5 ? [...t.respostas, ...r.comuns.filter((w) => w.length === 5)] : r.comuns.filter((w) => w.length === n);
    const validas = new Set(n === 5 ? [...comunsLista, ...t.palpites, ...r.bonus.filter((w) => w.length === 5)] : [...comunsLista, ...r.bonus.filter((w) => w.length === n)]);
    const pontas = (n === 5 ? t.respostas.slice(0, 1200) : comunsLista.slice(0, 500));
    d = { comuns: montarGrafo(comunsLista), todas: montarGrafo(validas), validas, pontas };
    cache.set(n, d);
    return d;
  }

  const e = $derived(s.estado);
  let linha = $state<string[]>([]);
  let sel = $state(0);
  let aviso = $state('');
  let campo = $state<HTMLDivElement>();
  let lista = $state<HTMLDivElement>();

  function escolher(id: string) {
    const { n, faixa } = NIVEL[id];
    void s.comecar(id, OPCOES.find((o) => o.id === id)!.titulo, () => {
      const d = dicionario(n);
      return { quebra: { n }, estado: sortearEscada(d.comuns, d.pontas, faixa, criarAleatorio(sementeNova())) };
    });
  }

  /** Linha nova: começa igual à palavra atual, com a seleção na primeira letra que ainda difere do fim. */
  function prepararLinha() {
    if (!e) return;
    const a = atual(e);
    linha = [...a];
    const k = [...a].findIndex((c, i) => c !== e.fim[i]);
    sel = k < 0 ? 0 : k;
    void tick().then(() => lista?.scrollTo({ top: lista.scrollHeight, behavior: 'smooth' }));
  }
  let ultimaAtual = '';
  $effect(() => {
    if (!e) return;
    const a = `${e.inicio}|${atual(e)}|${e.degraus.length}`;
    if (a !== ultimaAtual) { ultimaAtual = a; prepararLinha(); }
  });

  const MENSAGEM: Record<string, string> = { 'uma-letra': 'Troque só uma letra.', 'nao-existe': 'Essa palavra não está no dicionário.', repetida: 'Essa palavra já está na escada.', tamanho: '' };
  function tentar(explicito: boolean) {
    if (!e || s.terminou) return;
    const p = linha.join('');
    if (p === atual(e)) { if (explicito) aviso = 'Troque uma letra.'; return; }
    const erro = conferir(e, p, dicionario(e.inicio.length).validas);
    if (erro) {
      if (explicito || erro !== 'nao-existe') { aviso = MENSAGEM[erro]; tremer(campo); sentir('erro'); }
      return;
    }
    aviso = '';
    const novo = subir(e, p);
    sentir('peca');
    s.mudar(novo);
    if (chegou(novo)) void s.terminar('vitoria');
  }

  function tecla(t: string) {
    if (!e || s.terminou) return;
    if (t === 'enviar') { tentar(true); return; }
    if (t === 'apagar') { linha = [...atual(e)]; aviso = ''; return; }
    if (!/^[a-z]$/.test(t)) return;
    // Só uma letra muda: a nova troca desfaz a anterior em outra posição.
    const base = [...atual(e)];
    base[sel] = t;
    linha = base;
    aviso = '';
    tentar(false);
  }

  function pedirDica() {
    if (!e || s.terminou) return;
    const d = dicionario(e.inicio.length);
    const p = dica(e, d.comuns, d.todas);
    if (!p) { aviso = 'Daqui não há caminho: desfaça um degrau.'; sentir('erro'); return; }
    aviso = '';
    const novo = { ...subir(e, p), dicas: e.dicas + 1 };
    sentir('peca');
    s.mudar(novo);
    if (chegou(novo)) void s.terminar('vitoria');
  }

  const passos = $derived(e ? e.degraus.length : 0);
  onMount(async () => { await s.carregar(); });
  onDestroy(() => s.destruir());
</script>

<Casca sessao={s} titulo="Escada de Palavras" comoJogar={COMO} opcoes={OPCOES} aoEscolher={escolher} tituloEscolha="Nível"
  tituloFim={e && passos === e.minimo && !e.dicas ? 'Caminho perfeito!' : 'Chegou!'}
  textoFim={e ? `${passos} ${passos === 1 ? 'troca' : 'trocas'}; o mínimo era ${e.minimo}.${e.dicas ? ` Dicas: ${e.dicas}.` : ''}` : ''}>
  {#snippet faixa()}
    {#if e}<span class="ja-placar-item"><span class="ja-numero">{passos}</span> {passos === 1 ? 'troca' : 'trocas'} · mín. {e.minimo}</span>{/if}
  {/snippet}
  {#snippet rodape()}
    <button class="botao" type="button" disabled={!!s.terminou} onclick={pedirDica}><Icone nome="bulb" /><span>Dica</span></button>
  {/snippet}
  {#if e}
    <div class="escada" style="--n:{e.inicio.length}">
      <div class="escada-lista" bind:this={lista}>
        {#each [e.inicio, ...e.degraus] as p, i (i)}
          <div class="escada-linha" data-ponta={i === 0 || undefined} data-fim={p === e.fim || undefined}>
            {#each p as c, k (k)}<span class="escada-letra" data-igual={c === e.fim[k] || undefined}>{c}</span>{/each}
          </div>
        {/each}
        {#if !chegou(e)}
          <div class="escada-linha escada-nova" bind:this={campo} role="group" aria-label="Próxima palavra: toque na letra que quer trocar">
            {#each linha as c, k (k)}
              <button type="button" class="escada-letra" data-sel={k === sel || undefined} data-mudou={c !== atual(e)[k] || undefined} data-igual={c === e.fim[k] || undefined}
                onclick={() => { sel = k; linha = [...atual(e)]; aviso = ''; }}>{c}</button>
            {/each}
          </div>
          <div class="escada-separador" aria-hidden="true"><Icone nome="dots" /></div>
          <div class="escada-linha" data-ponta data-fim>
            {#each e.fim as c, k (k)}<span class="escada-letra">{c}</span>{/each}
          </div>
        {/if}
      </div>
      <Status texto={aviso} />
      {#if !s.terminou}<TecladoLetras aoTecla={tecla} />{/if}
    </div>
  {/if}
</Casca>

<style>
  .escada { display: flex; flex-direction: column; align-items: center; gap: 6px; padding-inline: var(--grade-margem-compacta); }
  .escada-lista {
    --l: min(52px, calc((100vw - 2 * var(--grade-margem-compacta)) / (var(--n) + 1)));
    display: flex; flex-direction: column; align-items: center; gap: 6px; overflow-y: auto; max-height: calc(var(--altura-tela, 100dvh) - 430px);
    min-height: calc(var(--l) * 3 + 20px); padding: 4px; width: 100%; scrollbar-width: thin;
  }
  .escada-linha { display: flex; gap: 6px; }
  .escada-letra {
    display: grid; place-items: center; width: var(--l); height: var(--l); border-radius: var(--raio-controle); box-sizing: border-box;
    font: 700 calc(var(--l) * 0.5) / 1 var(--font-interface); text-transform: uppercase; color: var(--texto);
    background: var(--superficie); border: 1px solid var(--borda);
  }
  .escada-letra[data-igual] { box-shadow: inset 0 -4px 0 color-mix(in oklab, var(--sucesso) 70%, transparent); }
  .escada-linha[data-ponta] .escada-letra { background: var(--secundaria-fundo, var(--superficie)); border-color: var(--secundaria); color: var(--secundaria-texto); }
  .escada-linha[data-fim] .escada-letra { background: var(--secundaria); color: var(--secundaria-sobre); border-color: var(--secundaria); box-shadow: none; }
  .escada-nova .escada-letra { cursor: pointer; background: var(--superficie-elevada); border: 2px dashed var(--borda-controle); padding: 0; }
  .escada-nova .escada-letra[data-sel] { border: 2px solid var(--primaria); background: var(--primaria-fundo); }
  .escada-nova .escada-letra[data-mudou] { color: var(--primaria-texto); }
  .escada-separador { color: var(--texto-desabilitado); line-height: 0; }
</style>
