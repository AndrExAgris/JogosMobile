<script lang="ts">
  /*
   * Mímica e Desenho: sorteia o que uma pessoa vai representar (desenhando, com mímica, explicando
   * ou só com sons) para os outros adivinharem. Sem equipes nem placar: só o sorteio e um relógio opcional.
   */
  import { onDestroy, onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { MODOS_MIMICA, sortearMimica } from '@ja/nucleo-trivia/grupo';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { vibrar } from '../../lib/sensacao.ts';

  const COMO = [
    'Escolha o modo: Desenho (sem letras nem números), Mímica (só gestos), Explicar (fale à vontade, sem dizer a palavra nem partes dela), Sons (só barulhos) ou Sortear o modo a cada vez.',
    'Quem vai representar pega o celular e toca em "Sortear". Só essa pessoa olha a palavra. Com tempo, toque em "Valendo!" e o relógio começa; os outros tentam adivinhar.',
    'Se a palavra for difícil demais, troque por outra. O app não marca pontos: equipes e placar ficam com o grupo.',
  ];
  const MODOS = [...MODOS_MIMICA, { id: 'sortear', nome: 'Sortear o modo', icone: 'dice', descricao: 'A cada vez sai um modo diferente' }];
  const TEMPOS = [0, 30, 60, 90];
  let modo = $state('desenho');
  let tempo = $state(60);
  let etapa = $state<'escolha' | 'pronto' | 'oculto' | 'vendo' | 'valendo' | 'fim'>('escolha');
  let atual = $state<{ modo: string; categoria: string; palavra: string } | null>(null);
  let restante = $state(0);
  let espiar = $state(false);
  let usadas: string[] = [];
  let relogio: ReturnType<typeof setInterval> | undefined;

  onMount(async () => {
    const p = await lerPreferencias('mimica', { modo: 'desenho', tempo: 60 });
    ({ modo, tempo } = p);
  });
  onDestroy(() => clearInterval(relogio));
  let ajuda = $state(false);
  let folhaModo = $state(false);
  const infoModo = (id: string) => MODOS.find((m) => m.id === id)!;

  function sortear() {
    clearInterval(relogio);
    const r = sortearMimica(modo, sementeNova(), usadas);
    usadas = [...usadas, r.palavra];
    atual = r;
    espiar = false;
    etapa = 'oculto';
  }
  function valendo() {
    if (!tempo) { etapa = 'valendo'; restante = 0; return; }
    etapa = 'valendo';
    restante = tempo;
    vibrar(30);
    relogio = setInterval(() => {
      restante--;
      if (restante <= 5 && restante > 0) vibrar(15);
      if (restante <= 0) { clearInterval(relogio); vibrar([200, 100, 200]); etapa = 'fim'; }
    }, 1000);
  }
  function encerrar() { clearInterval(relogio); etapa = 'fim'; }
  function comecarModo() { void salvarPreferencias('mimica', { modo, tempo }); etapa = 'pronto'; }
  const rotulo = (t: number) => (t ? `${t} s` : 'Sem tempo');
</script>

<TelaJogo titulo="Mímica e Desenho" comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={etapa === 'escolha' ? undefined : () => { clearInterval(relogio); etapa = 'escolha'; }} ajudaNaBarra={etapa !== 'escolha'}>
  <div class="ja-grupo-tela">
    {#if etapa === 'escolha'}
      <PreJogo aoComoJogar={() => (ajuda = true)} aoJogar={comecarModo}>
        {#snippet pe()}
          <div class="segmentado ja-segmentado-largo" role="group" aria-label="Tempo">
            {#each TEMPOS as t (t)}<button type="button" aria-pressed={tempo === t} onclick={() => (tempo = t)}>{rotulo(t)}</button>{/each}
          </div>
          <div class="ja-escolha-opcoes">
            <button class="ja-chip-opcao" type="button" onclick={() => (folhaModo = true)}><small>Modo</small><span>{infoModo(modo).nome}</span><Icone nome="chevron-up" /></button>
          </div>
        {/snippet}
      </PreJogo>
      <Dialogo bind:aberto={folhaModo} folha titulo="Modo">
        <div class="ja-quem-modos" role="radiogroup" aria-label="Modo">
          {#each MODOS as m (m.id)}
            <button type="button" class="ja-quem-modo" role="radio" aria-checked={modo === m.id} onclick={() => { modo = m.id; folhaModo = false; }}>
              <Icone nome={m.icone} /><span><strong>{m.nome}</strong><small>{m.descricao}</small></span>
            </button>
          {/each}
        </div>
      </Dialogo>
    {:else if etapa === 'pronto' || etapa === 'fim'}
      <div class="ja-passar">
        <Icone nome={infoModo(modo).icone} />
        {#if etapa === 'fim' && atual}
          <p class="ja-dica ja-sem-margem">{tempo && restante <= 0 ? 'Tempo esgotado! ' : ''}Era:</p>
          <p class="ja-segredo-palavra">{atual.palavra}</p>
        {:else}
          <p class="ui-subtitulo">{infoModo(modo).nome}</p>
        {/if}
        <p class="ja-dica">Quem vai representar pega o celular e toca em sortear, sem deixar os outros verem.</p>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={sortear}><Icone nome="dice" /><span>Sortear</span></button>
      </div>
    {:else if atual}
      {const m = $derived(infoModo(atual.modo))}
      {#if etapa === 'oculto'}
        <button class="ja-cartao-segredo" type="button" onclick={() => { etapa = 'vendo'; vibrar(15); }}>
          <span class="ja-segredo-jogador"><Icone nome={m.icone} pequeno />{m.nome}</span>
          <Icone nome="eye" />
          <span>Toque para ver o que representar</span>
          <small>Só quem vai representar olha</small>
        </button>
      {:else if etapa === 'vendo' || espiar}
        <div class="ja-cartao-segredo" data-aberto>
          <span class="ja-segredo-jogador"><Icone nome={m.icone} pequeno />{m.nome}</span>
          <small>{atual.categoria}</small>
          <span class="ja-segredo-palavra">{atual.palavra}</span>
          <small>{m.descricao}</small>
        </div>
      {:else}
        <div class="ja-cartao-segredo" data-aberto>
          <span class="ja-segredo-jogador"><Icone nome={m.icone} pequeno />{m.nome} · {atual.categoria}</span>
          {#if tempo}<span class="ja-mimica-tempo" data-pouco={restante <= 10 || undefined}>{restante}</span>{:else}<Icone nome="hourglass" />{/if}
          <small>Segure o botão abaixo para ver a palavra de novo</small>
        </div>
      {/if}
      {#if etapa === 'vendo'}
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={valendo}><Icone nome="player-play" /><span>Valendo!</span></button>
        <button class="botao ja-botao-largo" type="button" onclick={sortear}><Icone nome="refresh" /><span>Trocar a palavra</span></button>
      {:else if etapa === 'valendo'}
        <button class="botao ja-botao-largo" type="button" onpointerdown={() => (espiar = true)} onpointerup={() => (espiar = false)} onpointerleave={() => (espiar = false)} oncontextmenu={(e) => e.preventDefault()}><Icone nome="eye" /><span>Segure para ver a palavra</span></button>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={encerrar}><Icone nome="check" /><span>Acertaram!</span></button>
        <button class="botao ja-botao-largo" type="button" onclick={encerrar}><Icone nome="x" /><span>Ninguém acertou</span></button>
      {/if}
    {/if}
  </div>
</TelaJogo>
