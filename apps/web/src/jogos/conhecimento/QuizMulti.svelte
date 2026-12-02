<script lang="ts">
  /** Quiz em grupo: categoria, pergunta, responder ou passar; o resultado da última fica à vista. */
  import { Icone } from '@ja/ui';
  import { CATEGORIAS } from '@ja/nucleo-trivia/perguntas';
  import { PONTOS_QUIZ, type AcaoQuiz, type EstadoQuiz } from '@ja/multi/jogos';
  import type { PropsTabuleiro } from '../../lib/multi/tabuleiros.ts';
  import ImagemPergunta from './ImagemPergunta.svelte';

  let { visao: e, minhaVez, agir, terminou, nomes }: PropsTabuleiro<EstadoQuiz, EstadoQuiz, AcaoQuiz> = $props();
  const ICONES: Record<string, string> = {
    Mundo: 'world', 'Artes e Entretenimento': 'movie', Sociedade: 'users', 'Ciência e Tecnologia': 'flask', 'Esporte e Lazer': 'ball-football', Variedades: 'sparkles',
  };
  const nome = (j: number | null) => (j === null ? '' : nomes[j] ?? `Jogador ${j + 1}`);
  const u = $derived(e.ultimo);
  const passou = $derived(e.passaram.length > 0);
</script>

<div class="ja-mentiroso-mesa" aria-label="Pontos">
  {#each e.pontos as p, j (j)}
    <span class="etiqueta" data-cor={j === e.vez && !terminou ? 'primaria' : undefined}>{nome(j)}: {e.saiu.includes(j) ? 'saiu' : `${p} ${Math.abs(p) === 1 ? 'ponto' : 'pontos'}`}</span>
  {/each}
</div>
<p class="ui-pequeno texto-2 ja-sem-margem ja-centro-texto">Rodada {Math.min(e.rodada + 1, e.rodadas)} de {e.rodadas} · acerto +{PONTOS_QUIZ.acerto}, erro {PONTOS_QUIZ.erro}</p>

{#if u}
  {@const certo = u.resposta === u.pergunta.r}
  <div class="aviso" data-tipo={u.de === null ? 'info' : certo ? 'sucesso' : 'erro'} role="status">
    <Icone nome={u.de === null ? 'info-circle' : certo ? 'circle-check' : 'circle-x'} />
    <div>
      <p class="aviso-titulo">{u.de === null ? 'Todos passaram' : `${nome(u.de)} ${certo ? `acertou (+${PONTOS_QUIZ.acerto})` : `errou (${PONTOS_QUIZ.erro})`}`}</p>
      <p>{u.pergunta.p} Resposta: <strong>{u.pergunta.r}</strong>.</p>
    </div>
  </div>
{/if}

{#if !terminou}
  {#if !e.categoria}
    <p class="ja-dica">{minhaVez ? 'Sua vez: escolha uma categoria.' : `${nome(e.vez)} está escolhendo a categoria.`}</p>
    {#if minhaVez}
      <div class="ja-temas">
        {#each CATEGORIAS as c (c)}<button class="botao ja-tema" type="button" onclick={() => agir({ tipo: 'categoria', c })}><Icone nome={ICONES[c]} /><span>{c}</span></button>{/each}
      </div>
    {/if}
  {:else if !e.pergunta}
    <p class="ja-dica">Sorteando a pergunta…</p>
  {:else}
    <div class="ja-pergunta">
      <span class="etiqueta" data-cor="secundaria">{e.categoria}</span>
      <p class="ja-pergunta-texto">{e.pergunta.p}</p>
      {#if e.pergunta.img}<ImagemPergunta tipo={e.pergunta.img.tipo} pais={e.pergunta.img.pais} />{/if}
    </div>
    <p class="ja-dica">{minhaVez ? (passou ? `${e.passaram.map(nome).join(', ')} passou. Responda ou passe.` : 'Responda ou passe.') : `Vez de ${nome(e.vez)} responder${e.dono !== e.vez ? ` (a pergunta é de ${nome(e.dono)})` : ''}.`}</p>
    <div class="ja-opcoes-quiz">
      {#each e.pergunta.opcoes as op (op)}
        <button class="botao" type="button" disabled={!minhaVez} onclick={() => agir({ tipo: 'responder', opcao: op })}>{op}</button>
      {/each}
    </div>
    {#if minhaVez}
      <div class="ja-botoes"><button class="botao" type="button" onclick={() => agir({ tipo: 'passar' })}><Icone nome="arrow-right" /><span>Passar</span></button></div>
    {/if}
  {/if}
{/if}

