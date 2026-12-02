<script lang="ts">
  /**
   * Sala: saguão (jogadores, QR, escolha do jogo) e, durante a partida, a partida. Ao
   * terminar, mostra o fim até a pessoa voltar ao saguão.
   */
  import { Icone } from '@ja/ui';
  import { JOGOS_MULTI } from '@ja/multi/jogos';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';
  import { acharJogo } from '../../lib/multi/tabuleiros.ts';
  import Avatar from '../../lib/multi/Avatar.svelte';
  import QrCodigo from '../../lib/multi/QrCodigo.svelte';
  import PartidaMulti from '../../lib/multi/PartidaMulti.svelte';
  import AvisoConexao from '../../lib/multi/AvisoConexao.svelte';
  import PlacarSala from '../../lib/multi/PlacarSala.svelte';

  const c = $derived(sala.vista);
  const saguao = $derived(c?.saguao ?? null);
  const souHost = $derived(!!c?.souHost);
  const cliente = $derived(sala.cliente);
  const presentes = $derived(saguao?.jogadores.filter((j) => j.conectado).length ?? 0);
  /** Só os jogos que todos têm e que comportam quem está na sala. */
  const disponiveis = $derived(
    Object.values(JOGOS_MULTI).filter((j) => saguao?.jogosComuns.includes(j.id) && presentes >= j.min && presentes <= j.max),
  );
  const escolhido = $derived(saguao?.jogo ? JOGOS_MULTI[saguao.jogo] : null);
  /** Jogos que este aparelho tem e algum outro não (ou em outra versão). */
  const foraDeVersao = $derived(Object.values(JOGOS_MULTI).filter((j) => saguao && !saguao.jogosComuns.includes(j.id)).map((j) => j.nome));
  const podeIniciar = $derived(!!escolhido && disponiveis.includes(escolhido));
  // Sozinho na sala, o QR fica aberto; com gente, recolhe (dá para abrir de novo).
  let mostrarQr = $derived(presentes <= 1);
  let fimVisto = $state<string | null>(null);
  let dialogoSair = $state<HTMLDialogElement>();

  const fim = $derived(c?.ultimaPartida && c.ultimaPartida.partida.semente !== fimVisto ? c.ultimaPartida : null);
  /** Partida na tela: a em andamento ou a que acabou de terminar (até voltar ao saguão). */
  const mostrada = $derived(c?.partida ? { partida: c.partida, fim: undefined } : fim ? { partida: fim.partida, fim: fim.fim } : null);

  $effect(() => { if (!sala.vista) ir('/multi', true); });

  function pedirSair() {
    if (souHost && c?.situacao === 'conectado') dialogoSair?.showModal();
    else void sairDeVez();
  }
  async function sairDeVez() {
    dialogoSair?.close();
    await sala.sair();
    ir('/multi', true);
  }
</script>

{#if mostrada}
  {@const semente = mostrada.partida.semente}
  {#key semente}
    <PartidaMulti partida={mostrada.partida} fim={mostrada.fim} aoVoltar={() => (fimVisto = semente)} />
  {/key}
{:else if c}
  <Tela titulo="Sala" voltarPara="/multi">
    {#if c.situacao === 'conectando'}
      <p class="ui texto-2 ja-sem-margem">Entrando na sala…</p>
    {:else if c.situacao === 'desconectado'}
      <AvisoConexao />
    {:else if c.situacao === 'recusado' || c.situacao === 'encerrada'}
      <div class="aviso" data-tipo={c.situacao === 'recusado' ? 'erro' : 'info'} role="status">
        <Icone nome={c.situacao === 'recusado' ? 'alert-triangle' : 'info-circle'} />
        <div><p class="aviso-titulo">{c.situacao === 'recusado' ? 'Não deu para entrar' : 'A sala foi encerrada'}</p><p>{c.erro?.texto ?? c.encerradaPor ?? ''}</p></div>
      </div>
      <div class="grupo-acoes"><button class="botao botao-primario" type="button" onclick={sairDeVez}><span>Voltar ao multiplayer</span></button></div>
    {/if}

    {#if c.situacao === 'conectado'}<AvisoConexao />{/if}
    {#if saguao && (c.situacao === 'conectado' || (c.situacao === 'desconectado' && c.reconexao?.fase !== 'sucessor'))}
      {#if sala.qr}
        <section class="ja-sala-qr">
          {#if mostrarQr}
            <QrCodigo texto={sala.qr} />
            <p class="ui-pequeno texto-2 ja-sem-margem">Quem vai jogar abre o Minijogos, toca em Multiplayer, Entrar, e lê este QR.{sala.qr.includes('"w":') ? ' O Android pergunta se pode conectar à rede da sala: toque em Conectar.' : ' Todos no mesmo Wi-Fi.'}</p>
          {/if}
          <button class="botao botao-terciario" type="button" onclick={() => (mostrarQr = !mostrarQr)}><Icone nome="qrcode" /><span>{mostrarQr ? 'Esconder QR' : 'Mostrar QR para entrar'}</span></button>
        </section>
      {/if}

      <section class="grupo-config">
        <h2 class="grupo-config-titulo">Jogadores ({saguao.jogadores.length})</h2>
        <div class="lista-config">
          {#each saguao.jogadores as j (j.membro)}
            <div class="linha-config">
              <Avatar perfil={j.perfil} tamanho={36} />
              <span class="linha-texto">
                <span class="linha-titulo">{j.perfil.apelido}{j.membro === c.membro ? ' (você)' : ''}</span>
                <span class="linha-descricao">{j.host ? 'Host' : j.conectado ? 'Conectado' : 'Sem conexão'}</span>
              </span>
              {#if j.host}<Icone nome="crown" classe="ja-sala-host" />{/if}
              {#if !j.conectado}<span class="etiqueta" data-cor="aviso"><Icone nome="plug-connected-x" pequeno />Caiu</span>{/if}
              {#if souHost && !j.host}
                <button class="botao botao-terciario botao-icone" type="button" aria-label="Remover {j.perfil.apelido}" title="Remover {j.perfil.apelido}" onclick={() => cliente?.remover(j.membro)}><Icone nome="x" /></button>
              {/if}
            </div>
          {/each}
        </div>
      </section>
      <PlacarSala {saguao} membro={c.membro} />

      <section class="grupo-config">
        <h2 class="grupo-config-titulo">Jogo</h2>
        {#if souHost}
          {#if disponiveis.length}
            <div class="lista-config" role="radiogroup" aria-label="Jogo">
              {#each disponiveis as j (j.id)}
                {@const item = acharJogo(j.id)}
                <button class="linha-config" type="button" role="radio" aria-checked={saguao.jogo === j.id} onclick={() => cliente?.escolher(j.id)}>
                  <Icone nome={item?.icone ?? 'device-gamepad-2'} />
                  <span class="linha-texto"><span class="linha-titulo">{j.nome}</span><span class="linha-descricao">{j.min === j.max ? `${j.min} jogadores` : `${j.min} a ${j.max} jogadores`}</span></span>
                  {#if saguao.jogo === j.id}<Icone nome="check" classe="ja-sala-marcado" />{/if}
                </button>
              {/each}
            </div>
          {:else}
            <p class="ui texto-2 ja-sem-margem">{presentes < 2 ? 'Esperando mais alguém entrar na sala.' : 'Nenhum jogo comporta esse número de jogadores ainda.'}</p>
          {/if}
          {#if foraDeVersao.length}
            <p class="ui-pequeno texto-2 ja-sem-margem">{foraDeVersao.join(', ')} não {foraDeVersao.length === 1 ? 'aparece' : 'aparecem'} porque os aparelhos têm versões diferentes do app. Atualize o app em todos.</p>
          {/if}
        {:else}
          <p class="ui texto-2 ja-sem-margem">{escolhido ? `O host escolheu ${escolhido.nome}. Esperando começar.` : 'O host está escolhendo o jogo.'}</p>
        {/if}
      </section>

      {#if escolhido?.opcoes?.length && saguao.jogo}
        <section class="grupo-config">
          <h2 class="grupo-config-titulo">Regras: {escolhido.nome}</h2>
          {#each escolhido.opcoes as o (o.id)}
            {@const atual = saguao.opcoes[o.id] ?? escolhido.opcoesPadrao[o.id]}
            {#if souHost}
              <div class="ja-sala-opcao">
                <span class="ui">{o.titulo}</span>
                <div class="segmentado" role="group" aria-label={o.titulo}>
                  {#each o.valores as val (val.id)}
                    <button type="button" aria-pressed={atual === val.id} onclick={() => cliente?.escolher(saguao.jogo, { ...saguao.opcoes, [o.id]: val.id })}>{val.titulo}</button>
                  {/each}
                </div>
              </div>
            {:else}
              <p class="ui texto-2 ja-sem-margem">{o.titulo}: {o.valores.find((val) => val.id === atual)?.titulo ?? atual}</p>
            {/if}
          {/each}
        </section>
      {/if}

      {#if souHost}
        <div class="grupo-acoes">
          <button class="botao botao-primario" type="button" disabled={!podeIniciar} onclick={() => cliente?.iniciar()}><Icone nome="player-play" /><span>Começar partida</span></button>
        </div>
      {/if}
    {/if}

    {#if c.situacao === 'conectado' || c.situacao === 'desconectado' || c.situacao === 'conectando'}
      <div class="grupo-acoes"><button class="botao botao-terciario" type="button" onclick={pedirSair}><Icone nome="logout" /><span>Sair da sala</span></button></div>
    {/if}
  </Tela>
{/if}

<dialog class="dialogo" bind:this={dialogoSair} aria-labelledby="ds-t">
  <h2 id="ds-t">Encerrar a sala?</h2>
  <p>Você é o host. Sair encerra a sala para todos.</p>
  <div class="grupo-acoes">
    <button class="botao botao-terciario" type="button" onclick={() => dialogoSair?.close()}><span>Continuar na sala</span></button>
    <button class="botao botao-destrutivo botao-forte" type="button" onclick={sairDeVez}><Icone nome="logout" /><span>Encerrar a sala</span></button>
  </div>
</dialog>
