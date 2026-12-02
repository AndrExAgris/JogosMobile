<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Icone } from '@ja/ui';
  import type { Opcao } from './tipos.ts';
  import { rota } from '../rotas.svelte.ts';
  import { acharJogo, rotuloJogadores } from '../../jogos/registro.ts';
  import Miniatura from '../../jogos/Miniatura.svelte';
  interface Props {
    titulo?: string;
    opcoes: Opcao[];
    aoEscolher: (id: string) => void;
    /** Conteúdo acima das opções (ex.: número de jogadores). */
    antes?: Snippet;
    /** Conteúdo abaixo das opções. */
    depois?: Snippet;
  }
  let { titulo = 'Escolha a partida', opcoes, aoEscolher, antes, depois }: Props = $props();
  const jogo = acharJogo(rota.caminho.replace(/^\/jogo\//, ''));

  /*
   * Opções agrupadas em dois passos (pedido do André em 02/12/2026): as do computador viram
   * "Contra o computador" → dificuldade; as de quantidade de jogadores (com outras opções na
   * tela) viram "Mais jogadores no mesmo aparelho" → quantidade. Só uma quantidade (jogos
   * de 2): a opção vai direto para a partida.
   */
  const NIVEIS: Record<string, string> = { 'ia-facil': 'Fácil', 'ia-medio': 'Médio', 'ia-dificil': 'Difícil' };
  const ehIA = (o: Opcao) => o.id.startsWith('ia-');
  const ehQtd = (o: Opcao) => /^\d+$/.test(o.id) && Number(o.id) >= 2;
  const ia = $derived(opcoes.filter(ehIA));
  const qtd = $derived(opcoes.filter(ehQtd));
  const agruparIA = $derived(ia.length > 1);
  const agruparQtd = $derived(qtd.length > 1 && qtd.length < opcoes.length);
  type Linha = { tipo: 'opcao'; o: Opcao } | { tipo: 'grupo'; id: 'ia' | 'qtd'; titulo: string; descricao: string };
  const linhas = $derived.by(() => {
    const r: Linha[] = [];
    for (const o of opcoes) {
      if (agruparIA && ehIA(o)) {
        if (o === ia[0]) r.push({ tipo: 'grupo', id: 'ia', titulo: 'Contra o computador', descricao: `${o.descricao ?? 'Você contra o computador'} · fácil, médio ou difícil` });
      } else if (agruparQtd && ehQtd(o)) {
        if (o === qtd[0]) r.push({ tipo: 'grupo', id: 'qtd', titulo: 'Mais jogadores no mesmo aparelho', descricao: `De ${qtd[0].id} a ${qtd[qtd.length - 1].id} jogadores, passando a vez` });
      } else if (ehQtd(o) && qtd.length === 1 && o.id === '2' && opcoes.length > 1) {
        const d = (o.descricao ?? '').replace(/,?\s*no mesmo aparelho/i, '').trim();
        r.push({ tipo: 'opcao', o: { ...o, titulo: 'Dois jogadores no mesmo aparelho', descricao: d ? d[0].toUpperCase() + d.slice(1) : undefined } });
      } else r.push({ tipo: 'opcao', o });
    }
    return r;
  });
  let grupo = $state<'ia' | 'qtd' | null>(null);
  const subopcoes = $derived(grupo === 'ia' ? ia.map((o) => ({ ...o, titulo: NIVEIS[o.id] ?? o.titulo, descricao: undefined })) : grupo === 'qtd' ? qtd.map((o) => ({ ...o, titulo: `${o.id} jogadores`, descricao: undefined })) : []);
</script>

<div class="ja-escolha">
  {#if jogo}
    <div class="ja-escolha-cabeca">
      <span class="ja-escolha-mini"><Miniatura id={jogo.id} icone={jogo.icone} /></span>
      <span class="ja-escolha-texto">
        <span class="ja-escolha-descricao">{jogo.descricao}</span>
        {#if rotuloJogadores[jogo.jogadores]}<span class="ja-selo-jogadores"><Icone nome="users" pequeno />{rotuloJogadores[jogo.jogadores]}</span>{/if}
      </span>
    </div>
  {/if}
  {#if grupo}
    <div class="ja-escolha-passo">
      <button class="botao botao-terciario botao-icone" type="button" aria-label="Voltar às opções" onclick={() => (grupo = null)}><Icone nome="arrow-left" /></button>
      <h2 class="ui-subtitulo ja-sem-margem">{grupo === 'ia' ? 'Dificuldade' : 'Quantos jogadores?'}</h2>
    </div>
    <div class="lista-config">
      {#each subopcoes as o (o.id)}
        <button class="linha-config" type="button" onclick={() => aoEscolher(o.id)}>
          <span class="linha-texto"><span class="linha-titulo">{o.titulo}</span></span>
          <Icone nome="chevron-right" classe="linha-seta" />
        </button>
      {/each}
    </div>
  {:else}
  <h2 class="ui-subtitulo ja-sem-margem">{titulo}</h2>
  {@render antes?.()}
  {#if opcoes.length}
  <div class="lista-config">
    {#each linhas as l (l.tipo === 'grupo' ? `g-${l.id}` : l.o.id)}
      {@const t = l.tipo === 'grupo' ? l : l.o}
      <button class="linha-config" type="button" onclick={() => (l.tipo === 'grupo' ? (grupo = l.id) : aoEscolher(l.o.id))}>
        <span class="linha-texto">
          <span class="linha-titulo">{t.titulo}</span>
          {#if t.descricao}<span class="linha-descricao">{t.descricao}</span>{/if}
        </span>
        <Icone nome="chevron-right" classe="linha-seta" />
      </button>
    {/each}
  </div>
  {/if}
  {/if}
  {@render depois?.()}
</div>
