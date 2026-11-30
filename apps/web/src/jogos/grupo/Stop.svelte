<script lang="ts">
  /*
   * Ajudante do Stop (Adedanha) presencial: lista de categorias para o grupo escolher e sorteio de
   * letra, com as letras excluídas guardadas no aparelho. O app não marca pontos.
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova, criarAleatorio } from '@ja/contrato';
  import { ALFABETO, CATEGORIAS_STOP, EXCLUIDAS_PADRAO, sortearLetra } from '@ja/nucleo-trivia/grupo';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { lerPreferencias, salvarPreferencias, vibrar } from '../../lib/jogo/partida.ts';

  const COMO = [
    'O app ajuda a jogar Stop (ou Adedanha) com papel e caneta. Em "Categorias" fica uma lista de temas, dos mais usados aos mais diferentes, para o grupo escolher as colunas da rodada.',
    'Em "Letras", marque as que não valem (K, W, Y, X e Q já começam de fora). Depois é só tocar em "Sortear letra": a letra não se repete até todas as permitidas saírem.',
    'Quem terminar primeiro grita "Stop!" e todos param. A pontuação é com o grupo.',
  ];
  let excluidas = $state<string[]>([...EXCLUIDAS_PADRAO]);
  let saidas = $state<string[]>([]);
  let letra = $state<string | null>(null);
  let girando = $state(false);
  let verCategorias = $state(false);
  let verLetras = $state(false);
  const permitidas = $derived(ALFABETO.length - excluidas.length);

  onMount(async () => {
    const p = await lerPreferencias('stop', { excluidas: [...EXCLUIDAS_PADRAO] });
    excluidas = p.excluidas;
  });
  const guardar = () => void salvarPreferencias('stop', { excluidas: $state.snapshot(excluidas) });
  function alternar(l: string) {
    excluidas = excluidas.includes(l) ? excluidas.filter((x) => x !== l) : [...excluidas, l];
    guardar();
  }
  function definir(lista: string[]) { excluidas = lista; guardar(); }

  function sortear() {
    const final = sortearLetra(excluidas, saidas, criarAleatorio(sementeNova()));
    if (!final || girando) return;
    // Um giro curto com letras passando, para dar suspense.
    girando = true;
    const possiveis = ALFABETO.filter((l) => !excluidas.includes(l));
    let n = 0;
    const t = setInterval(() => {
      letra = possiveis[Math.floor(Math.random() * possiveis.length)];
      vibrar(5);
      if (++n >= 12) {
        clearInterval(t);
        letra = final;
        saidas = [...saidas, final];
        girando = false;
        vibrar([20, 40, 20]);
      }
    }, 60);
  }
</script>

<TelaJogo titulo="Stop" comoJogar={COMO}>
  <div class="ja-grupo-tela">
    <button class="ja-quem-modo ja-stop-categorias" type="button" onclick={() => (verCategorias = true)}>
      <Icone nome="list-details" /><span><strong>Categorias</strong><small>{CATEGORIAS_STOP.reduce((t, g) => t + g.itens.length, 0)} temas, dos mais usados aos mais diferentes</small></span><Icone nome="chevron-right" />
    </button>

    <div class="ja-stop-letra" data-girando={girando || undefined} aria-live="polite">
      {#if letra}<span>{letra}</span>{:else}<small>Toque em sortear</small>{/if}
    </div>
    <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" disabled={girando || !permitidas} onclick={sortear}><Icone nome="dice" /><span>Sortear letra</span></button>
    <button class="botao ja-botao-largo" type="button" onclick={() => (verLetras = true)}><Icone nome="alphabet-latin" /><span>Letras: {permitidas} de {ALFABETO.length} valem</span></button>

    {#if saidas.length}
      <div class="ja-stop-saidas">
        <span class="ja-dica">Já saíram:</span>
        {#each saidas as l, k (k)}<span class="ja-stop-saida">{l}</span>{/each}
        <button class="botao botao-terciario" type="button" onclick={() => { saidas = []; letra = null; }}><Icone nome="refresh" pequeno /><span>Zerar</span></button>
      </div>
    {/if}
  </div>
</TelaJogo>

<Dialogo bind:aberto={verCategorias} titulo="Categorias do Stop" folha>
  <div class="ja-stop-lista">
    {#each CATEGORIAS_STOP as g (g.nome)}
      <h3 class="ui-subtitulo">{g.nome}</h3>
      <ul>{#each g.itens as c (c)}<li>{c}</li>{/each}</ul>
    {/each}
  </div>
  {#snippet acoes()}<button class="botao botao-primario" type="button" onclick={() => (verCategorias = false)}><span>Fechar</span></button>{/snippet}
</Dialogo>

<Dialogo bind:aberto={verLetras} titulo="Letras que valem" folha>
  <p class="ja-dica ja-sem-margem">Toque para tirar ou devolver uma letra.</p>
  <div class="ja-stop-alfabeto">
    {#each ALFABETO as l (l)}
      <button type="button" class="ja-stop-tecla" aria-pressed={!excluidas.includes(l)} aria-label="{l}{excluidas.includes(l) ? ', fora' : ''}" onclick={() => alternar(l)}>{l}</button>
    {/each}
  </div>
  {#snippet acoes()}
    <button class="botao" type="button" onclick={() => definir([...EXCLUIDAS_PADRAO])}><span>Padrão</span></button>
    <button class="botao" type="button" onclick={() => definir([])}><span>Todas</span></button>
    <button class="botao botao-primario" type="button" onclick={() => (verLetras = false)}><span>Pronto</span></button>
  {/snippet}
</Dialogo>
