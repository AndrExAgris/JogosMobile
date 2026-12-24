<script lang="ts">
  /*
   * Conexões (13/12/2026): 16 palavras, 4 grupos escondidos. Toque em 4 e envie; 4 erros acabam a partida.
   * As cores vão da mais fácil (amarelo) à mais difícil (roxo). Sorteia um quebra-cabeça ainda não jogado.
   */
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { QUEBRA_CABECAS, TENTATIVAS, enviar, novoConexoes, perdeu, terminou, venceu, type EstadoConexoes } from '@ja/nucleo-palavras/conexoes';
  import Casca from '../../lib/jogo/Casca.svelte';
  import { Sessao } from '../../lib/jogo/sessao.svelte.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { sentir } from '../../lib/sensacao.ts';

  const ID = 'conexoes';
  const COMO = [
    'São 16 palavras escondendo 4 grupos de 4, cada grupo com algo em comum: "Frutas", "Coisas que têm teclas", "Começam com o nome de uma nota musical"...',
    'Toque em 4 palavras e em "Enviar". Acertou, o grupo sai da mesa com a sua cor. Errou, gasta uma das 4 tentativas.',
    'Cuidado com as armadilhas: em todo jogo há dois grupos parecidos, e várias palavras parecem caber em mais de um, mas só há uma divisão em que todas se encaixam. Se aparecer "Falta uma", 3 das 4 escolhidas são do mesmo grupo.',
    'As cores dizem a dificuldade: amarelo é o mais fácil, depois verde, azul e roxo (em geral, jogo de palavras).',
  ];

  // A partida fica guardada (24/12/2026): sair no meio e voltar continua de onde estava.
  const s = new Sessao<{ indice: number }, EstadoConexoes>(ID, {
    fim: (_q, x) => (!terminou(x) ? null : venceu(x) ? 'vitoria' : 'derrota'),
  });
  const e = $derived(s.estado);
  let sel = $state<string[]>([]);
  let aviso = $state('');
  let tremendo = $state(false);
  onMount(() => s.carregar());
  onDestroy(() => s.destruir());

  function comecar() {
    sel = [];
    aviso = '';
    void s.comecar('padrao', 'Conexões', async () => {
      const a = criarAleatorio(sementeNova());
      const { jogados } = await lerPreferencias(ID, { jogados: [] as number[] });
      let livres = QUEBRA_CABECAS.map((_, i) => i).filter((i) => !jogados.includes(i));
      if (!livres.length) { await salvarPreferencias(ID, { jogados: [] }); livres = QUEBRA_CABECAS.map((_, i) => i); }
      const indice = livres[a.inteiro(livres.length)];
      return { quebra: { indice }, estado: novoConexoes(a, indice) };
    });
  }
  async function marcarJogado(indice: number) {
    const { jogados } = await lerPreferencias(ID, { jogados: [] as number[] });
    if (!jogados.includes(indice)) await salvarPreferencias(ID, { jogados: [...jogados, indice] });
  }
  function tocar(w: string) {
    if (!e || terminou(e)) return;
    sel = sel.includes(w) ? sel.filter((x) => x !== w) : sel.length < 4 ? [...sel, w] : sel;
    aviso = '';
  }
  function confirmar() {
    if (!e || sel.length !== 4 || terminou(e)) return;
    const r = enviar(e, sel);
    if (r.resposta === 'repetido') { aviso = 'Você já tentou esse grupo.'; return; }
    sentir(r.resposta === 'certo' ? 'acerto' : 'erro');
    if (r.resposta === 'certo') { sel = []; aviso = ''; }
    else {
      aviso = r.resposta === 'falta-uma' ? 'Falta uma!' : 'Não é um grupo.';
      tremendo = true;
      setTimeout(() => (tremendo = false), 400);
    }
    s.mudar(r.estado, false);
    if (terminou(r.estado)) {
      sel = [];
      aviso = '';
      void marcarJogado(r.estado.indice);
      s.terminarEm(venceu(r.estado) ? 'vitoria' : 'derrota', 900);
    }
  }
  function embaralhar() {
    if (!e) return;
    const a = criarAleatorio(sementeNova());
    s.mudar({ ...e, mesa: a.embaralhar([...e.mesa]) }, false);
  }
  // No fim (derrota), os grupos que faltavam aparecem também.
  const mostrados = $derived(e ? (perdeu(e) ? [...e.achados, ...e.grupos.map((g) => g.cor).filter((c) => !e!.achados.includes(c))] : e.achados) : []);
</script>

<Casca sessao={s} titulo="Conexões" comoJogar={COMO} opcoes={[{ id: 'padrao', titulo: 'Jogar' }]} aoEscolher={comecar} semDesfazer errosFim={e?.erros}
  tituloFim={s.terminou === 'vitoria' ? 'Achou os 4 grupos!' : 'Acabaram as tentativas'}>
  {#snippet faixa()}
    <span class="ja-cx-erros" aria-label="Tentativas: {TENTATIVAS - (e?.erros ?? 0)}">{#each Array(TENTATIVAS) as _, i (i)}<i data-gasta={i >= TENTATIVAS - (e?.erros ?? 0) || undefined}></i>{/each}</span>
  {/snippet}
  {#if e}
    <div class="ja-escala-tela">
      <div class="ja-cx-grupos">
        {#each mostrados as cor (cor)}
          {const g = $derived(e.grupos.find((x) => x.cor === cor)!)}
          <div class="ja-cx-grupo" data-cor={cor} data-revelado={!e.achados.includes(cor) || undefined}>
            <strong>{g.nome}</strong><span>{g.palavras.join(', ')}</span>
          </div>
        {/each}
      </div>
      {#if !terminou(e)}
        <div class="ja-cx-mesa" data-tremendo={tremendo || undefined}>
          {#each e.mesa as w (w)}
            <button type="button" class="ja-cx-palavra" aria-pressed={sel.includes(w)} onclick={() => tocar(w)} data-longa={w.length > 9 || undefined}>{w}</button>
          {/each}
        </div>
        <p class="ja-cx-aviso" role="status">{aviso || (sel.length ? `${sel.length} de 4 escolhidas` : 'Ache 4 grupos de 4 palavras.')}</p>
        <div class="ja-cx-acoes">
          <button class="botao" type="button" onclick={embaralhar}><Icone nome="arrows-shuffle" /><span>Embaralhar</span></button>
          <button class="botao" type="button" disabled={!sel.length} onclick={() => { sel = []; aviso = ''; }}><span>Limpar</span></button>
          <button class="botao botao-primario" type="button" disabled={sel.length !== 4} onclick={confirmar}><span>Enviar</span></button>
        </div>
      {/if}
    </div>
  {/if}
</Casca>
