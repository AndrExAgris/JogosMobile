<script lang="ts">
  /**
   * De 1 a 10, só no multiplayer (13/12/2026). O mestre faz a pergunta (com sugestões, se quiser); cada um
   * dos outros vê o próprio número e responde com aquela intensidade. O mestre arrasta os nomes para pôr em
   * ordem, do menor ao maior (14/12/2026; antes tocava um por um), e envia. Os números aparecem no fim.
   */
  import { Icone } from '@ja/ui';
  import { ordemCerta, respondem, type AcaoDe1a10, type EstadoDe1a10 } from '@ja/multi/jogos';
  import { PERGUNTAS_DE1A10 } from '@ja/nucleo-trivia/grupo';
  import Status from '../../lib/jogo/Status.svelte';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { estado, assento, agir, terminou, nomes }: PropsTabuleiro<EstadoDe1a10, EstadoDe1a10, AcaoDe1a10> = $props();
  const acabou = $derived(terminou || estado.atual >= estado.rodadas.length);
  const r = $derived(estado.rodadas[Math.min(estado.atual, estado.rodadas.length - 1)]);
  const souMestre = $derived(r.mestre === assento);
  const quem = $derived(acabou ? [] : respondem(estado));
  const nome = (i: number) => (i === assento ? 'Você' : nomes[i] ?? `Jogador ${i + 1}`);

  let ordem = $state<number[]>([]);
  let sugestao = $state(-1);
  $effect(() => { void estado.atual; ordem = []; sugestao = -1; });
  // A lista começa com todos, na ordem dos assentos; arrastar reordena.
  $effect(() => { if (estado.fase === 'pergunta' && (ordem.length !== quem.length || !quem.every((i) => ordem.includes(i)))) ordem = [...quem]; });

  /** Arrasto: o item segue o dedo e troca de lugar ao passar do meio do vizinho. */
  let lista = $state<HTMLOListElement>();
  let arrastado = $state(-1);
  let deslocamento = $state(0);
  let origemY = 0;
  function pegar(ev: PointerEvent, i: number) {
    ev.preventDefault();
    (ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
    arrastado = i;
    origemY = ev.clientY;
    deslocamento = 0;
    if (navigator.vibrate) navigator.vibrate(10);
  }
  function mover(ev: PointerEvent) {
    if (arrastado < 0 || !lista) return;
    deslocamento = ev.clientY - origemY;
    const itens = [...lista.children] as HTMLElement[];
    const k = ordem.indexOf(arrastado);
    const alto = (itens[k]?.offsetHeight ?? 48) + 6;
    if (deslocamento > alto / 2 && k < ordem.length - 1) trocar(k, k + 1, alto);
    else if (deslocamento < -alto / 2 && k > 0) trocar(k, k - 1, -alto);
  }
  function trocar(k: number, alvo: number, passo: number) {
    const n = ordem.slice();
    [n[k], n[alvo]] = [n[alvo], n[k]];
    ordem = n;
    origemY += passo;
    deslocamento -= passo;
  }
  function soltar() { arrastado = -1; deslocamento = 0; }
  /** Teclado e leitor de tela: subir ou descer um item. */
  function passo(i: number, d: number) {
    const k = ordem.indexOf(i), alvo = k + d;
    if (alvo < 0 || alvo >= ordem.length) return;
    const n = ordem.slice();
    [n[k], n[alvo]] = [n[alvo], n[k]];
    ordem = n;
  }
  const outra = () => { let k; do k = Math.floor(Math.random() * PERGUNTAS_DE1A10.length); while (k === sugestao && PERGUNTAS_DE1A10.length > 1); sugestao = k; };
  const certa = $derived(estado.fase === 'revelado' ? ordemCerta(estado) : []);
  const texto = $derived(acabou ? '' : estado.fase === 'revelado' ? `${estado.certos.length} de ${quem.length} na posição certa${estado.perto?.length ? `, ${estado.perto.length} a uma posição` : ''}.` : souMestre ? '' : `${nome(r.mestre)} faz a pergunta.`);
</script>

<div class="ja-escala-tela">
  <div class="ja-escala-topo"><span>Rodada {Math.min(estado.atual + 1, estado.rodadas.length)} de {estado.rodadas.length}</span><span>Seus pontos: <strong>{assento >= 0 ? estado.pontos[assento] : 0}</strong></span></div>
  <Status {texto} />
  {#if !acabou && estado.fase === 'pergunta'}
    {#if souMestre}
      <div class="ja-d10-cartao">
        <p class="ja-d10-titulo">Você faz a pergunta</p>
        <p class="ja-dica ja-sem-margem">Pergunte algo com uma escala de 1 a 10. Cada um responde em voz alta com a intensidade do próprio número.</p>
        {#if sugestao >= 0}<p class="ja-d10-pergunta">{PERGUNTAS_DE1A10[sugestao]}</p>{/if}
        <button class="botao ja-botao-largo" type="button" onclick={outra}><Icone nome="bulb" /><span>{sugestao >= 0 ? 'Outra sugestão' : 'Sugerir uma pergunta'}</span></button>
      </div>
      <p class="ja-escala-instrucao">Arraste os nomes: o menor número em cima, o maior embaixo.</p>
      <ol class="ja-d10-ordem ja-d10-arrastar" bind:this={lista}>
        {#each ordem as i, k (i)}
          <li class="ja-d10-item" data-arrastando={arrastado === i || undefined} style={arrastado === i ? `transform: translateY(${deslocamento}px)` : ''}
            onpointerdown={(ev) => pegar(ev, i)} onpointermove={mover} onpointerup={soltar} onpointercancel={soltar}>
            <b>{k + 1}</b><span>{nome(i)}</span>
            <button class="botao botao-icone" type="button" aria-label="Subir {nome(i)}" disabled={k === 0} onpointerdown={(ev) => ev.stopPropagation()} onclick={() => passo(i, -1)}><Icone nome="arrow-up" /></button>
            <button class="botao botao-icone" type="button" aria-label="Descer {nome(i)}" disabled={k === ordem.length - 1} onpointerdown={(ev) => ev.stopPropagation()} onclick={() => passo(i, 1)}><Icone nome="arrow-down" /></button>
            <span class="ja-d10-pegador" aria-hidden="true"><Icone nome="grip-vertical" /></span>
          </li>
        {/each}
      </ol>
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={ordem.length !== quem.length} onclick={() => agir({ tipo: 'ordem', assentos: ordem })}><Icone nome="check" /><span>Enviar a ordem</span></button>
    {:else if assento >= 0}
      <div class="ja-d10-cartao ja-d10-numero">
        <p class="ja-d10-titulo">Responda com esta intensidade</p>
        <strong>{r.numeros[assento]}</strong>
        <p class="ja-dica ja-sem-margem">1 é o mínimo e 10 o máximo. Não conte o número a ninguém.</p>
      </div>
    {/if}
  {:else if !acabou && estado.ordem}
    <p class="ja-escala-ganho">{assento >= 0 && estado.ganhos[assento] ? `+${estado.ganhos[assento]} ${estado.ganhos[assento] === 1 ? 'ponto' : 'pontos'}` : 'Nenhum ponto'}</p>
    <ol class="ja-d10-ordem">
      {#each estado.ordem as i, k (i)}
        {const perto = $derived(estado.perto?.includes(i))}
        <li class="ja-d10-revelado" data-certo={estado.certos.includes(i) || undefined} data-perto={perto || undefined}>
          <b>{k + 1}</b><span>{nome(i)}</span><strong>{r.numeros[i]}</strong><Icone nome={estado.certos.includes(i) ? 'check' : perto ? 'arrows-shuffle' : 'x'} />
        </li>
      {/each}
    </ol>
    {#if estado.certos.length < certa.length}
      <p class="ja-dica ja-centro-texto">Ordem certa: {certa.map((i) => `${nome(i)} (${r.numeros[i]})`).join(', ')}</p>
    {/if}
    {#if souMestre}
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => agir({ tipo: 'proxima' })}><Icone nome="arrow-right" /><span>{estado.atual + 1 >= estado.rodadas.length ? 'Terminar' : 'Próxima rodada'}</span></button>
    {/if}
  {/if}
</div>
