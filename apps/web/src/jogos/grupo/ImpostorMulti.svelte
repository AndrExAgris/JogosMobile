<script lang="ts">
  /** Impostor em grupo: a palavra no próprio celular, "Pronto para votar", votação e revelação. */
  import { Icone } from '@ja/ui';
  import type { AcaoImpostor, EstadoImpostor, VisaoImpostor } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';

  let { visao: v, assento, agir, nomes }: PropsTabuleiro<EstadoImpostor, VisaoImpostor, AcaoImpostor> = $props();
  let vendo = $state(false);
  const nome = (j: number) => nomes[j] ?? `Jogador ${j + 1}`;
  const ativos = $derived(Array.from({ length: v.jogadores }, (_, i) => i).filter((i) => !v.saiu.includes(i)));
  const pronto = $derived(v.prontos.includes(assento));
  const r = $derived(v.revelacao);
  const votosEm = (j: number) => r?.votos.filter((x) => x === j).length ?? 0;
</script>

{#if !r}
  <p class="ja-dica ja-sem-margem ja-centro-texto">Tema: {v.tema}</p>
  {#if !vendo}
    <button class="ja-cartao-segredo" type="button" onclick={() => (vendo = true)}>
      <Icone nome="eye" />
      <span>Toque para ver a sua palavra</span>
      <small>Não deixe os outros olharem</small>
    </button>
  {:else}
    <button class="ja-cartao-segredo" type="button" data-aberto onclick={() => (vendo = false)}>
      {#if v.souImpostor}<span class="etiqueta" data-cor="erro"><Icone nome="spy" pequeno />Você é o impostor</span>{/if}
      <span class="ja-segredo-palavra">{v.palavra}</span>
      <small>Toque para esconder</small>
    </button>
  {/if}
{/if}

{#if v.fase === 'pistas'}
  <div class="aviso" role="status">
    <Icone nome="message-circle" />
    <div><p class="aviso-titulo">Quem começa: {assento === v.comeca ? 'você' : nome(v.comeca)}</p><p>Cada um fala uma pista sobre a sua palavra, sem dizer a palavra. Depois de uma ou duas voltas, toquem em "Pronto para votar".</p></div>
  </div>
  <div class="ja-botoes">
    <button class="botao botao-primario" type="button" disabled={pronto} onclick={() => agir({ tipo: 'pronto' })}><Icone nome="check" /><span>{pronto ? `Esperando os outros (${v.prontos.length} de ${ativos.length})` : 'Pronto para votar'}</span></button>
  </div>
{:else if v.fase === 'votacao'}
  <p class="ja-dica ja-centro-texto">{v.meuVoto === null ? 'Quem é o impostor? Toque para votar.' : `Você votou em ${nome(v.meuVoto)}. Esperando os outros (${v.votaram} de ${ativos.length}).`}</p>
  <div class="lista-config ja-impostor-votos">
    {#each ativos.filter((i) => i !== assento) as j (j)}
      <button class="linha-config" type="button" aria-pressed={v.meuVoto === j} disabled={v.meuVoto !== null} onclick={() => agir({ tipo: 'votar', em: j })}>
        <Icone nome="user" />
        <span class="linha-texto"><span class="linha-titulo">{nome(j)}</span></span>
        {#if v.meuVoto === j}<Icone nome="check" classe="ja-sala-marcado" />{/if}
      </button>
    {/each}
  </div>
{:else if r}
  <div class="ja-passar">
    <Icone nome="spy" />
    <p class="ui-subtitulo">{r.impostores.length > 1 ? 'Os impostores eram' : 'O impostor era'} {r.impostores.map((i) => (i === assento ? 'você' : nome(i))).join(' e ')}</p>
    <div class="ja-impostor-palavras">
      <span><small>Palavra do grupo</small><strong>{r.principal}</strong></span>
      <span><small>Palavra do impostor</small><strong>{r.parecida}</strong></span>
    </div>
    <p class="ja-dica">{r.maisVotado === null ? 'A votação empatou: o impostor escapou.' : `Mais votado: ${nome(r.maisVotado)}${r.impostores.includes(r.maisVotado) ? ', que era o impostor' : ', que não era o impostor'}.`}</p>
  </div>
  <div class="lista-config ja-impostor-votos">
    {#each ativos as j (j)}
      <div class="linha-config">
        <Icone nome={r.impostores.includes(j) ? 'spy' : 'user'} />
        <span class="linha-texto"><span class="linha-titulo">{nome(j)}</span><span class="linha-descricao">{r.votos[j] !== null ? `votou em ${r.votos[j] === assento ? 'você' : nome(r.votos[j]!)}` : 'não votou'}</span></span>
        <span class="ja-placar-vitorias"><span class="ja-numero">{votosEm(j)}</span> {votosEm(j) === 1 ? 'voto' : 'votos'}</span>
      </div>
    {/each}
  </div>
{/if}

