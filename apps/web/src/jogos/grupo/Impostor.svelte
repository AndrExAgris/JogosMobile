<script lang="ts">
  /*
   * Impostor, presencial, passando o celular. Todos recebem a mesma palavra, menos o impostor, que
   * recebe uma parecida (tubarão e baleia): sem palavra nenhuma ele quase nunca ganharia. Cada um
   * diz uma pista por vez e o grupo vota em quem acha que é o impostor; o app só sorteia e revela.
   */
  import { onMount } from 'svelte';
  import { Icone } from '@ja/ui';
  import { sementeNova } from '@ja/contrato';
  import { TEMAS_IMPOSTOR, rodadaImpostor, type RodadaImpostor } from '@ja/nucleo-trivia/grupo';
  import TelaJogo from '../../lib/jogo/TelaJogo.svelte';
  import PreJogo from '../../lib/jogo/PreJogo.svelte';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { guardarPartida } from '../../lib/jogo/guardada.svelte.ts';
  import { lerPreferencias, salvarPreferencias } from '../../lib/jogo/partida.ts';
  import { vibrar } from '../../lib/sensacao.ts';

  const COMO = [
    'Escolha quantas pessoas vão jogar e o tema. Todos recebem a mesma palavra, menos o impostor, que recebe uma parecida (por exemplo, tubarão e baleia). Normalmente o impostor nem sabe que é o impostor.',
    'Passe o celular: cada pessoa toca para ver a sua palavra, esconde e passa para a próxima.',
    'Depois que todos viram, o app diz quem começa. Cada um fala uma pista sobre a sua palavra, sem dizer a palavra. Quem desconfiar da pista de alguém guarda para a votação.',
    'Depois de uma ou duas voltas, o grupo vota em quem acha que é o impostor. Toque em "Revelar" para ver quem era e as duas palavras.',
  ];
  let jogadores = $state(5);
  let nImpostores = $state(1);
  let tema = $state('todos');
  let impostorSabe = $state(false);
  let etapa = $state<'config' | 'passar' | 'discussao' | 'revelado'>('config');
  let rodada = $state<RodadaImpostor | null>(null);
  let vez = $state(0);
  let vendo = $state(false);
  let usados: string[] = [];

  onMount(async () => {
    const p = await lerPreferencias('impostor', { jogadores: 5, nImpostores: 1, tema: 'todos', impostorSabe: false });
    ({ jogadores, nImpostores, tema, impostorSabe } = p);
  });
  const maxImpostores = $derived(jogadores >= 6 ? 2 : 1);
  $effect(() => { if (nImpostores > maxImpostores) nImpostores = maxImpostores; });

  function comecar() {
    void salvarPreferencias('impostor', { jogadores, nImpostores, tema, impostorSabe });
    const r = rodadaImpostor(jogadores, tema, nImpostores, sementeNova(), usados);
    usados = [...usados, `${r.principal}/${r.parecida}`, `${r.parecida}/${r.principal}`];
    rodada = r;
    vez = 0;
    vendo = false;
    etapa = 'passar';
  }
  function ver() { vendo = true; vibrar(15); }
  function passar() {
    vendo = false;
    if (vez + 1 >= jogadores) etapa = 'discussao';
    else vez++;
  }
  // A palavra aberta nunca é guardada como aberta: quem retoma precisa tocar para ver.
  const partida = guardarPartida('impostor', () => (rodada && (etapa === 'passar' || etapa === 'discussao') ? { rodada, vez, etapa, jogadores } : null),
    (g) => { ({ rodada, vez, jogadores } = g); vendo = false; etapa = g.etapa; });
  let ajuda = $state(false);
  let folha = $state<'' | 'tema' | 'opcoes'>('');
  const nomeTema = $derived(tema === 'todos' ? 'Aleatório' : TEMAS_IMPOSTOR.find((t) => t.id === tema)?.nome ?? '');
</script>

<TelaJogo titulo="Impostor" comoJogar={COMO} bind:ajudaAberta={ajuda} aoNova={etapa === 'config' ? undefined : () => (etapa = 'config')} ajudaNaBarra={etapa !== 'config'} confirmarNova={etapa === 'passar' || etapa === 'discussao'}>
  <div class="ja-grupo-tela">
    {#if etapa === 'config'}
      <PreJogo aoContinuar={partida.continuar} aoComoJogar={() => (ajuda = true)} aoJogar={comecar}>
        {#snippet pe()}
          <div class="ja-grupo-linha">
            <span><strong>Jogadores</strong><small>De 3 a 15</small></span>
            <div class="ja-contador-botoes">
              <button class="botao botao-icone" type="button" aria-label="Menos jogadores" disabled={jogadores <= 3} onclick={() => jogadores--}><Icone nome="minus" /></button>
              <span class="ja-numero">{jogadores}</span>
              <button class="botao botao-icone" type="button" aria-label="Mais jogadores" disabled={jogadores >= 15} onclick={() => jogadores++}><Icone nome="plus" /></button>
            </div>
          </div>
          <div class="ja-escolha-opcoes">
            <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'tema')}><small>Tema</small><span>{nomeTema}</span><Icone nome="chevron-up" /></button>
            <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'opcoes')}><small>Opções</small><span>{nImpostores} {nImpostores === 1 ? 'impostor' : 'impostores'}{impostorSabe ? ', sabe' : ''}</span><Icone nome="adjustments-horizontal" /></button>
          </div>
        {/snippet}
      </PreJogo>
      <Dialogo aberto={folha === 'tema'} folha titulo="Tema" aoFechar={() => folha === 'tema' && (folha = '')}>
        <div class="ja-temas-grupo" role="radiogroup" aria-label="Tema">
          <button type="button" class="ja-tema-grupo" role="radio" aria-checked={tema === 'todos'} onclick={() => { tema = 'todos'; folha = ''; }}><Icone nome="dice" /><span>Aleatório</span></button>
          {#each TEMAS_IMPOSTOR as t (t.id)}
            <button type="button" class="ja-tema-grupo" role="radio" aria-checked={tema === t.id} onclick={() => { tema = t.id; folha = ''; }}><Icone nome={t.icone} /><span>{t.nome}</span></button>
          {/each}
        </div>
      </Dialogo>
      <Dialogo aberto={folha === 'opcoes'} folha titulo="Opções" aoFechar={() => folha === 'opcoes' && (folha = '')}>
        <div class="ja-escolha-extras">
          {#if maxImpostores > 1}
            <div class="segmentado ja-segmentado-largo" role="group" aria-label="Impostores">
              <button type="button" aria-pressed={nImpostores === 1} onclick={() => (nImpostores = 1)}>1 impostor</button>
              <button type="button" aria-pressed={nImpostores === 2} onclick={() => (nImpostores = 2)}>2 impostores</button>
            </div>
          {:else}
            <p class="ja-dica ja-sem-margem">Com menos de 6 jogadores, sempre 1 impostor.</p>
          {/if}
          <label class="ja-grupo-linha">
            <span><strong>O impostor sabe que é o impostor</strong><small>Desligado, ele só recebe a palavra parecida e pode nem desconfiar</small></span>
            <input class="interruptor" type="checkbox" bind:checked={impostorSabe} />
          </label>
        </div>
        {#snippet acoes()}<button class="botao botao-primario" type="button" onclick={() => (folha = '')}><span>Pronto</span></button>{/snippet}
      </Dialogo>
    {:else if etapa === 'passar' && rodada}
      <p class="ja-dica ja-sem-margem ja-centro-texto">Tema: {nomeTema} · {vez + 1} de {jogadores}</p>
      {#if !vendo}
        <button class="ja-cartao-segredo" type="button" onclick={ver}>
          <span class="ja-segredo-jogador">Jogador {vez + 1}</span>
          <Icone nome="eye" />
          <span>Toque para ver a sua palavra</span>
          <small>Os outros não podem olhar</small>
        </button>
      {:else}
        <div class="ja-cartao-segredo" data-aberto>
          <span class="ja-segredo-jogador">Jogador {vez + 1}</span>
          {#if impostorSabe && rodada.impostores.includes(vez)}<span class="etiqueta" data-cor="erro"><Icone nome="spy" pequeno />Você é o impostor</span>{/if}
          <span class="ja-segredo-palavra">{rodada.palavras[vez]}</span>
          <small>Guarde a palavra, esconda e passe o celular</small>
        </div>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={passar}><Icone nome="eye-off" /><span>{vez + 1 < jogadores ? `Esconder e passar para o jogador ${vez + 2}` : 'Esconder: todos já viram'}</span></button>
      {/if}
    {:else if etapa === 'discussao' && rodada}
      <div class="ja-passar">
        <Icone nome="users-group" />
        <p class="ui-subtitulo">Todos já viram</p>
        <p class="ja-dica">Quem começa: <strong>Jogador {rodada.comeca + 1}</strong>. Cada um fala uma pista sobre a sua palavra, sem dizer a palavra. Depois de uma ou duas voltas, votem em quem é o impostor.</p>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={() => { etapa = 'revelado'; vibrar([30, 60, 30]); }}><Icone nome="spy" /><span>Revelar o impostor</span></button>
      </div>
    {:else if etapa === 'revelado' && rodada}
      <div class="ja-passar">
        <Icone nome="spy" />
        <p class="ui-subtitulo">{rodada.impostores.length > 1 ? 'Os impostores eram' : 'O impostor era'} {rodada.impostores.map((i) => `Jogador ${i + 1}`).join(' e ')}</p>
        <div class="ja-impostor-palavras">
          <span><small>Palavra do grupo</small><strong>{rodada.principal}</strong></span>
          <span><small>Palavra do impostor</small><strong>{rodada.parecida}</strong></span>
        </div>
        <button class="botao botao-primario ja-botao-alto ja-botao-largo" type="button" onclick={comecar}><Icone nome="refresh" /><span>Nova rodada</span></button>
        <button class="botao ja-botao-largo" type="button" onclick={() => (etapa = 'config')}><Icone nome="settings" /><span>Mudar jogadores ou tema</span></button>
      </div>
    {/if}
  </div>
</TelaJogo>
