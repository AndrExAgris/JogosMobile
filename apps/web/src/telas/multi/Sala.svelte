<script lang="ts">
  import Carregando from '../../lib/Carregando.svelte';
  /**
   * Sala: saguão (jogadores, QR, escolha do jogo) e, durante a partida, a partida. Ao
   * terminar, mostra o fim até a pessoa voltar ao saguão.
   */
  import { Icone } from '@ja/ui';
  import { JOGOS_MULTI } from '@ja/multi/jogos';
  import { cabe as cabeNoJogo, textoQuantidade, type NivelComputador, type QualquerJogo } from '@ja/multi';
  import Tela from '../../lib/Tela.svelte';
  import { ir } from '../../lib/rotas.svelte.ts';
  import { sala } from '../../lib/multi/sala.svelte.ts';
  import { acharJogo } from '../../lib/multi/tabuleiros.ts';
  import Avatar from '../../lib/multi/Avatar.svelte';
  import QrCodigo from '../../lib/multi/QrCodigo.svelte';
  import PartidaMulti from '../../lib/multi/PartidaMulti.svelte';
  import AvisoConexao from '../../lib/multi/AvisoConexao.svelte';
  import Miniatura from '../../jogos/Miniatura.svelte';
  import Dialogo from '../../lib/jogo/Dialogo.svelte';
  import { CORES } from '../../lib/multi/perfil.svelte.ts';

  const c = $derived(sala.vista);
  const saguao = $derived(c?.saguao ?? null);
  const souHost = $derived(!!c?.souHost);
  const cliente = $derived(sala.cliente);
  const presentes = $derived(saguao?.jogadores.filter((j) => j.conectado).length ?? 0);
  /** Jogos que todos têm (na mesma versão); os que não comportam quem está na sala ficam apagados. */
  const comuns = $derived(Object.values(JOGOS_MULTI).filter((j) => saguao?.jogosComuns.includes(j.id)));
  const extras = $derived(saguao?.jogadores.filter((j) => j.dono !== undefined && !j.computador).length ?? 0);
  const computadores = $derived(saguao?.jogadores.filter((j) => j.computador).length ?? 0);
  /** O jogo comporta quem está na sala: quantidade, jogadores a mais num aparelho (só sem nada escondido) e computador (só nos que têm). */
  const cabe = (j: QualquerJogo) => cabeNoJogo(j, presentes) && !(extras && j.oculto) && !(computadores && !j.computador);
  /** Por que o jogo não dá com esta sala (para a grade de jogos). */
  const porque = (j: QualquerJogo) =>
    !cabeNoJogo(j, presentes) ? '' : extras && j.oculto ? 'Cada um no seu aparelho' : computadores && !j.computador ? 'Sem computador' : '';
  const NIVEIS: { id: NivelComputador; titulo: string }[] = [{ id: 'facil', titulo: 'Fácil' }, { id: 'medio', titulo: 'Médio' }, { id: 'dificil', titulo: 'Difícil' }];
  let adicionar = $state<'' | 'jogador' | 'computador'>('');
  let nomeExtra = $state('');
  let nivelComputador = $state<NivelComputador>('medio');
  function abrirAdicionar(tipo: 'jogador' | 'computador') {
    nomeExtra = tipo === 'jogador' ? `Jogador ${(saguao?.jogadores.length ?? 0) + 1}` : '';
    adicionar = tipo;
  }
  function confirmarAdicionar() {
    const cor = ((saguao?.jogadores.length ?? 0) * 3 + 1) % CORES;
    if (adicionar === 'computador') {
      const n = NIVEIS.find((x) => x.id === nivelComputador)!.titulo;
      cliente?.convidar({ apelido: computadores ? `Computador ${computadores + 1} (${n})` : `Computador (${n})`, cor }, nivelComputador);
    } else if (nomeExtra.trim()) {
      cliente?.convidar({ apelido: nomeExtra.trim(), cor });
    } else return;
    adicionar = '';
  }
  const descricao = (j: NonNullable<typeof saguao>['jogadores'][number]) =>
    j.computador ? `Computador, ${NIVEIS.find((x) => x.id === j.computador)?.titulo.toLowerCase()}`
    : j.dono !== undefined ? `No aparelho de ${saguao?.jogadores.find((x) => x.membro === j.dono)?.perfil.apelido ?? 'outro jogador'}`
    : j.host ? 'Host' : j.conectado ? 'Conectado' : 'Sem conexão';
  const disponiveis = $derived(comuns.filter(cabe));
  const partidas = $derived(saguao?.historico?.length ?? 0);
  const escolhido = $derived(saguao?.jogo ? JOGOS_MULTI[saguao.jogo] : null);
  /** Jogos que este aparelho tem e algum outro não (ou em outra versão). */
  const foraDeVersao = $derived(Object.values(JOGOS_MULTI).filter((j) => saguao && !saguao.jogosComuns.includes(j.id)).map((j) => j.nome));
  const podeIniciar = $derived(!!escolhido && disponiveis.includes(escolhido));
  // Sozinho na sala, o QR fica aberto; com gente, recolhe (dá para abrir de novo).
  let mostrarQr = $derived(presentes <= 1);
  let fimVisto = $state<string | null>(null);
  let dialogoSair = $state<HTMLDialogElement>();
  /** Folhas do pé do saguão (host): grade de jogos e regras do jogo escolhido. */
  let folha = $state<'' | 'jogo' | 'regras'>('');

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
  {const semente = $derived(mostrada.partida.semente)}
  {#key semente}
    <PartidaMulti partida={mostrada.partida} fim={mostrada.fim} aoVoltar={() => (fimVisto = semente)} />
  {/key}
{:else if c}
  <Tela titulo="Sala" voltarPara="/multi">
    {#if c.situacao === 'conectando'}
      <Carregando texto="Entrando na sala…" />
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
                <span class="linha-descricao">{descricao(j)}</span>
              </span>
              {#if j.host}<Icone nome="crown" classe="ja-sala-host" />{/if}
              {#if j.computador}<Icone nome="robot" />{/if}
              {#if !j.conectado}<span class="etiqueta" data-cor="aviso"><Icone nome="plug-connected-x" pequeno />Caiu</span>{/if}
              {#if j.dono !== undefined && (souHost || j.dono === c.membro) && !c.partida}
                <button class="botao botao-terciario botao-icone" type="button" aria-label="Tirar {j.perfil.apelido}" title="Tirar {j.perfil.apelido}" onclick={() => cliente?.tirarConvidado(j.membro)}><Icone nome="x" /></button>
              {:else if souHost && !j.host && j.dono === undefined}
                <button class="botao botao-terciario botao-icone" type="button" aria-label="Remover {j.perfil.apelido}" title="Remover {j.perfil.apelido}" onclick={() => cliente?.remover(j.membro)}><Icone nome="x" /></button>
              {/if}
            </div>
          {/each}
        </div>
      </section>
      {#if c.situacao === 'conectado'}
        <div class="grupo-acoes">
          <button class="botao" type="button" onclick={() => abrirAdicionar('jogador')}><Icone nome="user-plus" /><span>Jogador neste aparelho</span></button>
          {#if souHost}<button class="botao" type="button" onclick={() => abrirAdicionar('computador')}><Icone nome="robot" /><span>Computador</span></button>{/if}
        </div>
      {/if}
      <div class="grupo-acoes">
        <button data-od-navega class="botao" type="button" onclick={() => ir('/multi/placar')}><Icone nome="trophy" /><span>Placar{partidas ? ` (${partidas} ${partidas === 1 ? 'partida' : 'partidas'})` : ''}</span></button>
      </div>

      <section class="grupo-config">
        <h2 class="grupo-config-titulo">Jogo</h2>
        {#if souHost}
          {#if presentes < 2}
            <p class="ui texto-2 ja-sem-margem">Esperando mais alguém entrar na sala.</p>
          {:else if !disponiveis.length}
            <p class="ui texto-2 ja-sem-margem">Nenhum jogo comporta esses jogadores ainda.</p>
          {/if}
          {#if escolhido}
            <div class="ja-sala-escolhido">
              <span class="ja-icone-jogo"><Miniatura id={acharJogo(escolhido.id)?.id ?? escolhido.id} icone={acharJogo(escolhido.id)?.icone ?? 'device-gamepad-2'} /></span>
              <span class="linha-texto"><span class="linha-titulo">{escolhido.nome}</span><span class="linha-descricao">{textoQuantidade(escolhido)} jogadores</span></span>
            </div>
          {:else if presentes >= 2 && disponiveis.length}
            <p class="ui texto-2 ja-sem-margem">Escolha o jogo no botão lá embaixo.</p>
          {/if}
          {#if foraDeVersao.length}
            <p class="ui-pequeno texto-2 ja-sem-margem">{foraDeVersao.join(', ')} não {foraDeVersao.length === 1 ? 'aparece' : 'aparecem'} porque os aparelhos têm versões diferentes do app. Atualize o app em todos.</p>
          {/if}
        {:else}
          {#if escolhido}
            <div class="ja-sala-escolhido">
              <span class="ja-icone-jogo"><Miniatura id={acharJogo(escolhido.id)?.id ?? escolhido.id} icone={acharJogo(escolhido.id)?.icone ?? 'device-gamepad-2'} /></span>
              <span class="linha-texto"><span class="linha-titulo">{escolhido.nome}</span><span class="linha-descricao">O host escolheu. Esperando começar.</span></span>
            </div>
          {:else}
            <p class="ui texto-2 ja-sem-margem">O host está escolhendo o jogo.</p>
          {/if}
        {/if}
      </section>

      {#if escolhido?.opcoes?.length && saguao.jogo && !souHost}
        <section class="grupo-config">
          <h2 class="grupo-config-titulo">Regras: {escolhido.nome}</h2>
          {#each escolhido.opcoes as o (o.id)}
            {const atual = $derived(saguao.opcoes[o.id] ?? escolhido.opcoesPadrao[o.id])}
            {#if souHost}
              <div class="ja-sala-opcao">
                <span class="ui">{o.titulo}</span>
                {#if o.valores.length > 4}
                  <select class="campo" aria-label={o.titulo} value={atual} onchange={(ev) => cliente?.escolher(saguao.jogo, { ...saguao.opcoes, [o.id]: (ev.currentTarget as HTMLSelectElement).value })}>
                    {#each o.valores as val (val.id)}<option value={val.id}>{val.titulo}</option>{/each}
                  </select>
                {:else}
                  <div class="segmentado" role="group" aria-label={o.titulo}>
                    {#each o.valores as val (val.id)}
                      <button type="button" aria-pressed={atual === val.id} onclick={() => cliente?.escolher(saguao.jogo, { ...saguao.opcoes, [o.id]: val.id })}>{val.titulo}</button>
                    {/each}
                  </div>
                {/if}
              </div>
            {:else}
              <p class="ui texto-2 ja-sem-margem">{o.titulo}: {o.valores.find((val) => val.id === atual)?.titulo ?? atual}</p>
            {/if}
          {/each}
        </section>
      {/if}

      {#if souHost}
        <div class="ja-escolha-pe ja-sala-pe">
          <div class="ja-escolha-opcoes">
            <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'jogo')}><small>Jogo</small><span>{escolhido?.nome ?? 'Escolher'}</span><Icone nome="chevron-up" /></button>
            {#if escolhido?.opcoes?.length && saguao.jogo}
              <button class="ja-chip-opcao" type="button" onclick={() => (folha = 'regras')}><small>Regras</small><span>{escolhido.opcoes.map((o) => o.valores.find((v) => v.id === (saguao.opcoes[o.id] ?? escolhido.opcoesPadrao[o.id]))?.titulo).join(', ')}</span><Icone nome="adjustments-horizontal" /></button>
            {/if}
          </div>
          <button class="botao botao-primario ja-botao-jogar" type="button" disabled={!podeIniciar} onclick={() => cliente?.iniciar()}><Icone nome="player-play" /><span>Começar partida</span></button>
        </div>
        <Dialogo aberto={folha === 'jogo'} folha titulo="Jogo" aoFechar={() => folha === 'jogo' && (folha = '')}>
          <div class="ja-sala-jogos" role="radiogroup" aria-label="Jogo">
              {#each comuns as j (j.id)}
                {const item = $derived(acharJogo(j.id))}
                <button class="ja-sala-jogo" type="button" role="radio" aria-checked={saguao.jogo === j.id} disabled={!cabe(j)} onclick={() => { cliente?.escolher(j.id); folha = ''; }}>
                  <span class="ja-icone-jogo"><Miniatura id={item?.id ?? j.id} icone={item?.icone ?? 'device-gamepad-2'} /></span>
                  <span class="ja-sala-jogo-nome">{j.nome}</span>
                  <span class="ja-sala-jogo-qtd">{porque(j) || `${textoQuantidade(j)}${j.min === j.max && !j.quantidades ? ' jogadores' : ''}`}</span>
                </button>
              {/each}
            </div>
        </Dialogo>
        {#if escolhido?.opcoes?.length && saguao.jogo}
          <Dialogo aberto={folha === 'regras'} folha titulo={`Regras: ${escolhido.nome}`} aoFechar={() => folha === 'regras' && (folha = '')}>
            <div class="ja-escolha-extras">
            {#each escolhido.opcoes as o (o.id)}
            {const atual = $derived(saguao.opcoes[o.id] ?? escolhido.opcoesPadrao[o.id])}
            {#if souHost}
              <div class="ja-sala-opcao">
                <span class="ui">{o.titulo}</span>
                {#if o.valores.length > 4}
                  <select class="campo" aria-label={o.titulo} value={atual} onchange={(ev) => cliente?.escolher(saguao.jogo, { ...saguao.opcoes, [o.id]: (ev.currentTarget as HTMLSelectElement).value })}>
                    {#each o.valores as val (val.id)}<option value={val.id}>{val.titulo}</option>{/each}
                  </select>
                {:else}
                  <div class="segmentado" role="group" aria-label={o.titulo}>
                    {#each o.valores as val (val.id)}
                      <button type="button" aria-pressed={atual === val.id} onclick={() => cliente?.escolher(saguao.jogo, { ...saguao.opcoes, [o.id]: val.id })}>{val.titulo}</button>
                    {/each}
                  </div>
                {/if}
              </div>
            {:else}
              <p class="ui texto-2 ja-sem-margem">{o.titulo}: {o.valores.find((val) => val.id === atual)?.titulo ?? atual}</p>
            {/if}
          {/each}
            </div>
            {#snippet acoes()}<button class="botao botao-primario" type="button" onclick={() => (folha = '')}><span>Pronto</span></button>{/snippet}
          </Dialogo>
        {/if}
      {/if}
    {/if}

    {#if c.situacao === 'conectado' || c.situacao === 'desconectado' || c.situacao === 'conectando'}
      <div class="grupo-acoes"><button class="botao botao-terciario" type="button" onclick={pedirSair}><Icone nome="logout" /><span>Sair da sala</span></button></div>
    {/if}
  </Tela>
{/if}

<Dialogo aberto={!!adicionar} titulo={adicionar === 'computador' ? 'Computador na sala' : 'Jogador neste aparelho'} aoFechar={() => (adicionar = '')}>
  {#if adicionar === 'computador'}
    <p class="ui texto-2 ja-sem-margem">O computador ocupa um lugar nos jogos de tabuleiro que têm computador (Quatro em Linha, Damas, Xadrez, Go, Ludo...).</p>
    <div class="segmentado" role="group" aria-label="Nível do computador">
      {#each NIVEIS as n (n.id)}<button type="button" aria-pressed={nivelComputador === n.id} onclick={() => (nivelComputador = n.id)}>{n.titulo}</button>{/each}
    </div>
  {:else}
    <p class="ui texto-2 ja-sem-margem">Mais alguém joga neste celular, passando a vez. Só nos jogos com tudo à vista (sem cartas na mão nem nada escondido).</p>
    <div class="campo">
      <label for="sala-extra">Nome</label>
      <input class="entrada" id="sala-extra" maxlength="16" autocomplete="off" bind:value={nomeExtra} onkeydown={(e) => e.key === 'Enter' && confirmarAdicionar()}>
    </div>
  {/if}
  {#snippet acoes()}
    <button class="botao botao-terciario" type="button" onclick={() => (adicionar = '')}><span>Cancelar</span></button>
    <button class="botao botao-primario" type="button" disabled={adicionar === 'jogador' && !nomeExtra.trim()} onclick={confirmarAdicionar}><Icone nome="plus" /><span>Adicionar</span></button>
  {/snippet}
</Dialogo>

<dialog class="dialogo" bind:this={dialogoSair} aria-labelledby="ds-t">
  <h2 id="ds-t">Encerrar a sala?</h2>
  <p>Você é o host. Sair encerra a sala para todos.</p>
  <div class="grupo-acoes">
    <button class="botao botao-terciario" type="button" onclick={() => dialogoSair?.close()}><span>Continuar na sala</span></button>
    <button class="botao botao-destrutivo botao-forte" type="button" onclick={sairDeVez}><Icone nome="logout" /><span>Encerrar a sala</span></button>
  </div>
</dialog>
