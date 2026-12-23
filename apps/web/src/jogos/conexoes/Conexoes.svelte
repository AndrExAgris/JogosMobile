<script lang="ts">
  /*
   * Conexões (13/12/2026): 16 palavras, 4 grupos escondidos. Toque em 4 e envie; 4 erros acabam a partida.
   * As cores vão da mais fácil (amarelo) à mais difícil (roxo). Sorteia um quebra-cabeça ainda não jogado.
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { criarAleatorio, sementeNova } from '@ja/contrato';
  import { QUEBRA_CABECAS, TENTATIVAS, enviar, novoConexoes, perdeu, terminou, venceu, type EstadoConexoes } from '@ja/nucleo-palavras/conexoes';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { vibrar } from '../../lib/sensacao.ts';
  import { registrarHistorico, registrarPartida } from '../../lib/estatisticas.ts';

  const ID = 'conexoes';
  const COMO = [
    'São 16 palavras escondendo 4 grupos de 4, cada grupo com algo em comum: "Frutas", "Coisas que têm teclas", "Começam com o nome de uma nota musical"...',
    'Toque em 4 palavras e em "Enviar". Acertou, o grupo sai da mesa com a sua cor. Errou, gasta uma das 4 tentativas.',
    'Cuidado com as armadilhas: em todo jogo há dois grupos parecidos, e várias palavras parecem caber em mais de um, mas só há uma divisão em que todas se encaixam. Se aparecer "Falta uma", 3 das 4 escolhidas são do mesmo grupo.',
    'As cores dizem a dificuldade: amarelo é o mais fácil, depois verde, azul e roxo (em geral, jogo de palavras).',
  ];

  let e = $state<EstadoConexoes | null>(null);
  let sel = $state<string[]>([]);
  let ajuda = $state(false);
  let aviso = $state('');
  let tremendo = $state(false);
  let jogados = $state<number[]>([]);
  let inicio = 0;
  onMount(async () => { jogados = (await lerPreferencias(ID, { jogados: [] as number[] })).jogados; });

  function comecar() {
    const a = criarAleatorio(sementeNova());
    let livres = QUEBRA_CABECAS.map((_, i) => i).filter((i) => !jogados.includes(i));
    if (!livres.length) { jogados = []; livres = QUEBRA_CABECAS.map((_, i) => i); }
    const indice = livres[a.inteiro(livres.length)];
    e = novoConexoes(a, indice);
    sel = [];
    aviso = '';
    inicio = Date.now();
  }
  function tocar(w: string) {
    if (!e || terminou(e)) return;
    sel = sel.includes(w) ? sel.filter((x) => x !== w) : sel.length < 4 ? [...sel, w] : sel;
    aviso = '';
  }
  async function confirmar() {
    if (!e || sel.length !== 4) return;
    const r = enviar(e, sel);
    if (r.resposta === 'repetido') { aviso = 'Você já tentou esse grupo.'; return; }
    e = r.estado;
    if (r.resposta === 'certo') { sel = []; vibrar(25); aviso = ''; }
    else {
      aviso = r.resposta === 'falta-uma' ? 'Falta uma!' : 'Não é um grupo.';
      vibrar([40, 60, 40]);
      tremendo = true;
      setTimeout(() => (tremendo = false), 400);
    }
    if (terminou(e)) {
      sel = [];
      aviso = '';
      jogados = [...jogados, e.indice];
      void salvarPreferencias(ID, { jogados });
      const t = Date.now() - inicio;
      void registrarPartida(ID, 'padrao', venceu(e), t, 'Conexões').catch(() => {});
      void registrarHistorico(ID, venceu(e) ? 'vitoria' : 'derrota', t).catch(() => {});
    }
  }
  function embaralhar() {
    if (!e) return;
    const a = criarAleatorio(sementeNova());
    e = { ...e, mesa: a.embaralhar([...e.mesa]) };
  }
  // No fim (derrota), os grupos que faltavam aparecem também.
  const mostrados = $derived(e ? (perdeu(e) ? [...e.achados, ...e.grupos.map((g) => g.cor).filter((c) => !e!.achados.includes(c))] : e.achados) : []);
</script>

<TelaJogo titulo="Conexões" comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={e ? () => (e = null) : undefined}>
  <div class="ja-escala-tela">
    {#if !e}
      <PreJogo aoComoJogar={() => (ajuda = true)} aoJogar={comecar} />
    {:else}
      <p class="ja-escala-instrucao">{terminou(e) ? (venceu(e) ? `Achou os 4 grupos com ${e.erros} ${e.erros === 1 ? 'erro' : 'erros'}.` : 'Acabaram as tentativas.') : 'Ache 4 grupos de 4.'}</p>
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
        <div class="ja-cx-erros" aria-label="Tentativas: {TENTATIVAS - e.erros}">
          <span>Tentativas:</span>{#each Array(TENTATIVAS) as _, i (i)}<i data-gasta={i >= TENTATIVAS - e.erros || undefined}></i>{/each}
        </div>
        <p class="ja-cx-aviso" role="status">{aviso}</p>
        <div class="ja-cx-acoes">
          <button class="botao" type="button" onclick={embaralhar}><Icone nome="arrows-shuffle" /><span>Embaralhar</span></button>
          <button class="botao" type="button" disabled={!sel.length} onclick={() => (sel = [])}><span>Limpar</span></button>
          <button class="botao botao-primario" type="button" disabled={sel.length !== 4} onclick={confirmar}><span>Enviar</span></button>
        </div>
      {:else}
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={comecar}><Icone nome="refresh" /><span>Outro quebra-cabeça</span></button>
      {/if}
    {/if}
  </div>
</TelaJogo>
