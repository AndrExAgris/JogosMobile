<script lang="ts">
  /**
   * De 1 a 10, só no multiplayer (13/12/2026). O mestre faz a pergunta (com sugestões, se quiser); cada um
   * dos outros vê o próprio número e responde com aquela intensidade. O mestre põe os nomes em ordem,
   * do menor ao maior, tocando um por um, e envia. Os números aparecem no fim da rodada.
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
  const faltam = $derived(quem.filter((i) => !ordem.includes(i)));
  const outra = () => { let k; do k = Math.floor(Math.random() * PERGUNTAS_DE1A10.length); while (k === sugestao && PERGUNTAS_DE1A10.length > 1); sugestao = k; };
  const certa = $derived(estado.fase === 'revelado' ? ordemCerta(estado) : []);
  const texto = $derived(acabou ? '' : estado.fase === 'revelado' ? `${estado.certos.length} de ${quem.length} na posição certa.` : souMestre ? '' : `${nome(r.mestre)} faz a pergunta.`);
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
      <p class="ja-escala-instrucao">Toque nos nomes do menor para o maior número.</p>
      <ol class="ja-d10-ordem">
        {#each ordem as i, k (i)}
          <li><button class="botao ja-botao-largo" type="button" onclick={() => (ordem = ordem.filter((x) => x !== i))} aria-label="Tirar {nome(i)} da posição {k + 1}"><b>{k + 1}</b><span>{nome(i)}</span><Icone nome="x" /></button></li>
        {/each}
      </ol>
      {#if faltam.length}
        <div class="ja-d10-faltam">
          {#each faltam as i (i)}<button class="botao" type="button" onclick={() => (ordem = [...ordem, i])}>{nome(i)}</button>{/each}
        </div>
      {/if}
      <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={faltam.length > 0} onclick={() => agir({ tipo: 'ordem', assentos: ordem })}><Icone nome="check" /><span>Enviar a ordem</span></button>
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
        <li class="ja-d10-revelado" data-certo={estado.certos.includes(i) || undefined}>
          <b>{k + 1}</b><span>{nome(i)}</span><strong>{r.numeros[i]}</strong><Icone nome={estado.certos.includes(i) ? 'check' : 'x'} />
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
