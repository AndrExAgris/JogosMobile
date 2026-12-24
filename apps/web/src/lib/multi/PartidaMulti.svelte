<script lang="ts">
  /**
   * Casca da partida multiplayer: jogadores e de quem é a vez, aviso de pausa, recusa do
   * host e o fim (com o tabuleiro final e "Voltar ao saguão"). O tabuleiro vem do jogo.
   */
  import type { Component } from 'svelte';
  import { Icone } from '@ja/ui';
  import type { Partida, FimPartida } from '@ja/multi';
  import { JOGOS_MULTI } from '@ja/multi/jogos';
  import Tela from '../Tela.svelte';
  import Jogadores from '../jogo/Jogadores.svelte';
  import Status from '../jogo/Status.svelte';
  import { sala } from './sala.svelte.ts';
  import { ir } from '../rotas.svelte.ts';
  import AvisoConexao from './AvisoConexao.svelte';
  import ResumoSala from './ResumoSala.svelte';
  import Fim from '../jogo/Fim.svelte';
  import { TABULEIROS, type PropsTabuleiro } from './tabuleiros.ts';
  import { sentir } from '../sensacao.ts';
  import { registrarHistorico } from '../estatisticas.ts';

  let { partida, fim, aoVoltar }: { partida: Partida; fim: FimPartida | null | undefined; aoVoltar: () => void } = $props();
  const v = $derived(sala.vista);
  const jogo = $derived(JOGOS_MULTI[partida.jogo]);
  const terminou = $derived(fim !== undefined);
  const membro = $derived(v?.membro ?? null);
  /** Lugar do dono do aparelho. */
  const proprio = $derived(membro === null ? -1 : partida.assentos.indexOf(membro));
  const perfis = $derived(partida.assentos.map((m) => v?.saguao?.jogadores.find((j) => j.membro === m)));
  /** Lugares deste aparelho: o próprio e os dos jogadores a mais (passando o celular). */
  const meus = $derived(partida.assentos.map((m, i) => (m >= 0 && (m === membro || (membro !== null && perfis[i]?.dono === membro && !perfis[i]?.computador)) ? i : -1)).filter((i) => i >= 0));
  const variosAqui = $derived(meus.length > 1);
  const vez = $derived(terminou ? [] : jogo.vez(partida.estado));
  /** Lugar mostrado e por onde se joga: com vários no aparelho, o de quem está na vez. */
  const assento = $derived(variosAqui ? (meus.find((a) => vez.includes(a)) ?? (proprio >= 0 ? proprio : meus[0])) : proprio);
  const nomes = $derived(perfis.map((p, i) => (partida.assentos[i] < 0 ? 'Saiu' : (p?.perfil.apelido ?? `Jogador ${i + 1}`) + (i === proprio && !variosAqui ? ' (você)' : ''))));
  const nomesCurtos = $derived(perfis.map((p, i) => (i === assento && !variosAqui ? 'Você' : partida.assentos[i] < 0 ? 'Saiu' : (p?.perfil.apelido ?? `Jogador ${i + 1}`))));
  const minhaVez = $derived(!terminou && !partida.pausada && vez.includes(assento));
  /*
   * Histórico do jogo (13/12/2026): a partida que termina com quem estava nela entra nas estatísticas do jogo,
   * com a duração desde que a tela abriu. Partida sem resultado (fechada no meio) não conta.
   */
  const ID_CATALOGO: Record<string, string> = { quiz: 'perguntas' };
  const abertaEm = Date.now();
  let registrada = false;
  $effect(() => {
    if (!terminou || registrada || proprio < 0 || !fim) return;
    registrada = true;
    if (fim.semVencedor) return;
    const r = fim.empate || !fim.vencedores.length ? 'empate' : fim.vencedores.includes(proprio) ? 'vitoria' : 'derrota';
    void registrarHistorico(ID_CATALOGO[partida.jogo] ?? partida.jogo, r, Date.now() - abertaEm).catch(() => {});
  });
  const caidos = $derived(perfis.filter((p) => p && !p.conectado).map((p) => p!.perfil.apelido));

  let Tabuleiro = $state<Component<PropsTabuleiro> | null>(null);
  $effect(() => {
    const id = partida.jogo;
    void TABULEIROS[id]?.().then((m) => { if (partida.jogo === id) Tabuleiro = m.default as Component<PropsTabuleiro>; });
  });

  let aviso = $state('');
  let dialogoDesistir = $state<HTMLDialogElement>();
  const ativos = $derived(partida.assentos.filter((a) => a >= 0).length);
  const proposta = $derived(terminou ? null : partida.empate ?? null);
  const souDaPartida = $derived(proprio >= 0 && !terminou);
  /** Recusado há pouco: espera dois lances para propor de novo. */
  const podePropor = $derived(souDaPartida && !proposta && (partida.recusaEmpate === undefined || partida.versao >= partida.recusaEmpate + 2));
  const nomeDe = (a: number) => perfis[a]?.perfil.apelido ?? `Jogador ${a + 1}`;
  function desistir() {
    dialogoDesistir?.close();
    sala.cliente?.desistir();
  }
  // Recusa do host (rara: a lógica local já barra quase tudo) aparece na linha de aviso.
  $effect(() => {
    const c = sala.cliente;
    if (v?.ultimaRecusa && c) { aviso = v.ultimaRecusa; c.ultimaRecusa = null; }
  });
  // Mudou o estado (jogada de alguém): o aviso antigo sai.
  $effect(() => { void partida.versao; aviso = ''; });

  function agir(acao: unknown): string | null {
    const erro = sala.cliente?.agir(acao) ?? 'Sem conexão com a sala.';
    aviso = erro ?? '';
    if (erro) sentir('erro');
    return erro;
  }

  // Chegou a vez: um toque, para quem largou o celular na mesa. Com vários no mesmo aparelho, a vez está sempre ali.
  let eraMinha: boolean | null = null;
  $effect(() => {
    const agora = minhaVez;
    if (agora && eraMinha === false && !variosAqui) sentir('vez');
    eraMinha = agora;
  });

  const textoVez = $derived(
    terminou ? '' : partida.pausada ? '' : minhaVez ? (variosAqui ? `Vez de ${nomeDe(assento)}` : 'Sua vez') : vez.length === 1 ? `Vez de ${perfis[vez[0]]?.perfil.apelido ?? 'outro jogador'}` : vez.length ? 'Esperando os outros' : '',
  );

  const resultado = $derived.by(() => {
    if (!terminou) return null;
    if (!fim) return { tipo: 'info', tipoFim: 'info' as const, titulo: 'Partida encerrada', texto: 'A partida acabou sem resultado.' };
    if (fim.semVencedor) return { tipo: 'info', tipoFim: 'info' as const, titulo: 'Partida encerrada', texto: fim.motivo ?? 'A partida acabou sem vencedor.' };
    if (fim.empate || !fim.vencedores.length) return { tipo: 'info', tipoFim: 'empate' as const, titulo: 'Empate', texto: fim.motivo ?? '' };
    const nomesV = fim.vencedores.map((a) => perfis[a]?.perfil.apelido ?? `Jogador ${a + 1}`).join(' e ');
    // Vários no aparelho: diz quem venceu pelo nome.
    if (variosAqui) {
      const daqui = fim.vencedores.some((a) => meus.includes(a));
      return { tipo: daqui ? 'sucesso' : 'info', tipoFim: daqui ? ('vitoria' as const) : ('derrota' as const), titulo: `${nomesV} venceu`, texto: fim.motivo ?? '' };
    }
    const venci = fim.vencedores.includes(proprio);
    return { tipo: venci ? 'sucesso' : 'info', tipoFim: venci ? ('vitoria' as const) : proprio >= 0 ? ('derrota' as const) : ('info' as const), titulo: venci ? 'Você venceu!' : `${nomesV} venceu`, texto: fim.motivo ?? '' };
  });
</script>

<Tela titulo={jogo?.nome ?? 'Partida'} voltarPara="/multi" livre>
  {#snippet acoes()}
    {#if souDaPartida && !proposta}
      <button class="botao botao-terciario botao-icone" type="button" aria-label="Propor empate" title="Propor empate" disabled={!podePropor} onclick={() => sala.cliente?.proporEmpate()}><Icone nome="scale" /></button>
      <button class="botao botao-terciario botao-icone" type="button" aria-label="Desistir" title="Desistir" onclick={() => dialogoDesistir?.showModal()}><Icone nome="flag" /></button>
    {/if}
  {/snippet}
  <div class="ja-jogo ja-multi-partida">
    <Jogadores {nomes} vez={vez.length === 1 ? vez[0] : -1} />
    <AvisoConexao />
    {#if v?.reconexao && !terminou}
      <!-- O aviso de conexão já diz o que está acontecendo. -->
    {:else if partida.pausada && !terminou}
      <div class="aviso" data-tipo="aviso" role="status">
        <Icone nome="player-pause" />
        <div><p class="aviso-titulo">Partida pausada</p><p>{caidos.length ? `${caidos.join(' e ')} perdeu a conexão. Esperando voltar…` : 'Esperando a conexão voltar…'}{!v?.souHost && perfis.some((p) => p?.esperaVencida) ? ' O host decide se espera mais.' : ''}</p></div>
      </div>
    {:else}
      <Status texto={aviso || textoVez} />
    {/if}
    {#if Tabuleiro && jogo}
      <Tabuleiro estado={partida.estado} visao={jogo.visao(partida.estado, assento)} {assento} {minhaVez} {agir} {terminou} nomes={nomesCurtos} />
    {/if}
    {#if proposta}
      {const jaAceitei = $derived(proposta.aceitos.includes(proprio))}
      <div class="aviso" role="alert">
        <Icone nome="scale" />
        <div>
          <p class="aviso-titulo">{proposta.de === proprio ? 'Você propôs empate' : `${nomeDe(proposta.de)} propôs empate`}</p>
          <p>{jaAceitei ? (ativos > 2 ? `Esperando os outros (${proposta.aceitos.length} de ${ativos} aceitaram).` : 'Esperando a resposta.') : 'Se aceitar, a partida acaba e ninguém ganha vitória.'}</p>
        </div>
      </div>
      {#if !jaAceitei && souDaPartida}
        <div class="grupo-acoes">
          <button class="botao" type="button" onclick={() => sala.cliente?.responderEmpate(false)}><Icone nome="x" /><span>Recusar</span></button>
          <button class="botao botao-primario" type="button" onclick={() => sala.cliente?.responderEmpate(true)}><Icone nome="check" /><span>Aceitar empate</span></button>
        </div>
      {/if}
    {/if}
    {#if resultado}
      <Fim tipo={resultado.tipoFim} titulo={resultado.titulo} texto={resultado.texto}>
        {#if v?.saguao}<ResumoSala saguao={v.saguao} membro={membro} destacar={(fim?.vencedores ?? []).map((a) => partida.assentos[a])} />{/if}
        {#snippet acoes()}
          <button data-od-navega class="botao" type="button" onclick={() => ir('/multi/placar')}><Icone nome="list" /><span>Partidas</span></button>
          <button class="botao botao-primario" type="button" onclick={aoVoltar}><Icone nome="users" /><span>Voltar ao saguão</span></button>
        {/snippet}
      </Fim>
    {/if}
  </div>
</Tela>

<dialog class="dialogo" bind:this={dialogoDesistir} aria-labelledby="dd-t">
  <h2 id="dd-t">Desistir da partida?</h2>
  <p>{ativos > 2 ? 'Você sai desta partida e ela segue com os outros. Você continua na sala.' : 'O outro jogador ganha a partida, e ela conta no placar da sala.'}</p>
  <div class="grupo-acoes">
    <button class="botao botao-terciario" type="button" onclick={() => dialogoDesistir?.close()}><span>Continuar jogando</span></button>
    <button class="botao botao-destrutivo" type="button" onclick={desistir}><Icone nome="flag" /><span>Desistir</span></button>
  </div>
</dialog>
