/**
 * A sala multiplayer do app: no máximo uma por vez, viva enquanto o app estiver aberto
 * (independente da tela). No aparelho do host roda o `Host` e o servidor nativo; em
 * todos, um `Cliente`. As telas leem `vista` (um retrato novo a cada novidade).
 *
 * Quedas: o cliente que perde a conexão tenta voltar sozinho, pelo token. Se o host não
 * volta em `hostAusente`, o sucessor (primeiro do ranking) recebe "Criar nova sala?" e os
 * outros procuram por ele no IP que já conhecem.
 *
 * Saída automática (pedida pelo André em 02/12/2026): fechar o app ou ficar 10 minutos sem
 * mexer tira o aparelho da sala, sem novas tentativas de voltar. No host, isso fecha a sala
 * para todos (o aviso `encerrada` vai para quem estiver conectado).
 */
import {
  Cliente, Host, PROTOCOLO, TEMPOS, aleatorioTexto, codificarConvite, ipDoHotspot, ipDoWifi, parLocal,
  type Convite, type Perfil, type Snapshot,
} from '@ja/multi';
import { JOGOS_MULTI } from '@ja/multi/jogos';
import { nativo } from '../plataforma.ts';
import { abrirServidor, enderecosLocais, type ServidorAberto } from './nativo.ts';
import { conectarWs } from './ws.ts';
import { anunciar, calar } from './perto.ts';
import { RedeSala, motivo, type DadosRede } from './rede.ts';
import { servicoHost, telaLigada } from './aparelho.ts';
import { perguntasDoQuiz } from '../banco.ts';
import { gerarNoFundo } from '../jogo/gerar.ts';
import type { Pergunta } from '@ja/nucleo-trivia/perguntas';

/** Situação da reconexão, para a tela. */
type Reconexao =
  | { fase: 'tentando' }
  /** Este aparelho é o sucessor: pode criar a sala nova. */
  | { fase: 'sucessor' }
  /** Esperando o sucessor criar a sala nova (na rede do app, é preciso ler o QR novo). */
  | { fase: 'esperando'; nome: string; lerQr?: boolean };

/** Retrato do cliente para as telas: um objeto novo a cada novidade (o Svelte vê a troca). */
interface VistaSala {
  situacao: Cliente['situacao'];
  membro: number | null;
  souHost: boolean;
  saguao: Cliente['saguao'];
  partida: Cliente['partida'];
  ultimaPartida: Cliente['ultimaPartida'];
  erro: Cliente['erro'];
  encerradaPor: string | null;
  ultimaRecusa: string | null;
  reconexao: Reconexao | null;
}

/** Sem nenhum toque no app por esse tempo, o aparelho sai da sala. */
const INATIVO_MS = 10 * 60 * 1000;
const PORTAS = [8765, 8766, 8767];

class SalaApp {
  tique = $state(0);
  vista = $state.raw<VistaSala | null>(null);
  /** Texto do QR (o convite da sala atual). */
  qr = $state<string | null>(null);
  /** Saiu sozinho da última sala por ficar parado (para avisar na tela do multiplayer). */
  saiuParado = $state(false);

  private _cliente: Cliente | null = null;
  private host: Host | null = null;
  private servidor: ServidorAberto | null = null;
  private desligar: (() => void) | null = null;
  private convite: Convite | null = null;
  private perfil: Perfil | null = null;
  private reconexao: Reconexao | null = null;
  private tentativas: { ativo: boolean; desde: number; timer: number } | null = null;
  private sondagem = 0;
  private ultimoToque = Date.now();
  /** Banco do Quiz, carregado no host (só ele sorteia as perguntas). */
  private bancoQuiz: Pergunta[] | null = null;
  /** Este aparelho ligou o hotspot da sala ("Criar rede"). */
  private hotspot = false;
  /** Este aparelho está amarrado à rede do app de outro host. */
  private naRedeDoHost = false;

  constructor() {
    const tocou = () => { this.ultimoToque = Date.now(); };
    addEventListener('pointerdown', tocou, { capture: true, passive: true });
    addEventListener('keydown', tocou, { capture: true, passive: true });
    setInterval(() => this.vigiarParado(), 30_000);
    // Fechou o app (ou a aba): sai da sala, avisando o host se ainda der tempo.
    addEventListener('pagehide', () => { if (this._cliente) void this.sair(); });
    // Voltou do segundo plano: se a conexão caiu nesse meio-tempo, tenta de novo na hora.
    if (nativo) {
      void import('@capacitor/app').then(({ App }) => App.addListener('resume', () => this.aoVoltar()));
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.aoVoltar(); });
  }

  /** Parado há 10 minutos (ou voltou de um sono longo): sai da sala. Devolve se saiu. */
  private vigiarParado(): boolean {
    if (!this._cliente || Date.now() - this.ultimoToque < INATIVO_MS) return false;
    this.saiuParado = true;
    void this.sair();
    return true;
  }

  private aoVoltar() {
    if (this.vigiarParado()) return;
    const c = this._cliente;
    if (!c || this.host) return;
    if (c.situacao === 'desconectado') {
      this.pararTentativasSoTimer();
      this.reconectar(this.reconexao?.fase === 'sucessor');
    }
  }

  /** Para o laço de tentativas sem esquecer a fase (para recomeçar já). */
  private pararTentativasSoTimer() {
    if (this.tentativas) { this.tentativas.ativo = false; clearTimeout(this.tentativas.timer); }
    this.tentativas = null;
  }

  get cliente(): Cliente | null { void this.tique; return this._cliente; }
  get ativa(): boolean { const v = this.vista; return !!v && v.situacao !== 'encerrada' && v.situacao !== 'recusado'; }
  get souHost(): boolean { void this.tique; return !!this.host; }

  // ---------- criar e entrar ----------

  /** Cria a sala na rede Wi-Fi atual. Devolve o motivo, se não deu. */
  async criarNestaRede(perfil: Perfil): Promise<string | null> {
    this.saiuParado = false;
    this.ultimoToque = Date.now();
    if (!nativo) return 'O multiplayer funciona no app Android.';
    await this.sair();
    const codigo = aleatorioTexto(10);
    return this.virarHost(perfil, codigo, null);
  }

  /** Cria a sala numa rede própria (hotspot do app), para lugares sem Wi-Fi. */
  async criarRede(perfil: Perfil): Promise<string | null> {
    this.saiuParado = false;
    this.ultimoToque = Date.now();
    if (!nativo) return 'O multiplayer funciona no app Android.';
    await this.sair();
    return this.virarHost(perfil, aleatorioTexto(10), null, true);
  }

  /** Sobe host e servidor neste aparelho; com `continuar`, assume uma sala que já existia. */
  private async virarHost(perfil: Perfil, codigo: string, continuar: { snapshot: Snapshot; token: string; membro: number } | null, comRede = false): Promise<string | null> {
    let rede: (DadosRede & { ip?: string }) | null = null;
    if (comRede) {
      try {
        rede = await RedeSala.criar();
      } catch (e) {
        return motivo(e, 'Não deu para criar a rede. Tente de novo.');
      }
      this.hotspot = true;
    }
    const host = new Host({
      codigo, jogos: JOGOS_MULTI,
      recursos: (jogo) => (jogo === 'quiz' ? this.bancoQuiz ?? undefined : undefined),
      pensar: (jogo, estado, nivel) => gerarNoFundo('ia', [jogo, estado, nivel], 'ia'),
      continuar: continuar ? { snapshot: continuar.snapshot, meuToken: continuar.token } : undefined,
      aoSuperado: () => void this.rebaixar(),
    });
    let servidor: ServidorAberto;
    try {
      servidor = await abrirServidor((c) => host.aceitar(c));
    } catch {
      host.fechar();
      await this.desligarHotspot();
      return 'Não deu para abrir a sala neste aparelho. Feche e abra o app e tente de novo.';
    }
    const ip = rede ? rede.ip ?? ipDoHotspot(servidor.enderecos) : ipDoWifi(servidor.enderecos);
    if (!ip) {
      host.fechar();
      await servidor.parar();
      await this.desligarHotspot();
      return rede ? 'A rede foi criada, mas o celular não recebeu um endereço nela. Tente de novo.' : 'Este celular não está numa rede Wi-Fi. Conecte o Wi-Fi (todos na mesma rede) e tente de novo.';
    }
    this.host = host;
    this.servidor = servidor;
    if (!this.bancoQuiz) void perguntasDoQuiz().then((q) => { this.bancoQuiz = q; this.host?.recursosProntos(); }).catch(() => {});
    this.convite = { protocolo: PROTOCOLO, codigo, ip, porta: servidor.porta, ...(rede ? { rede: { nome: rede.nome, senha: rede.senha, ...(rede.bssid ? { bssid: rede.bssid } : {}) } } : {}) };
    this.qr = codificarConvite(this.convite);
    // Na rede criada pelo app não adianta anunciar: quem não leu o QR nem está nela.
    if (!rede) void anunciar(this.convite, perfil.apelido);
    this.perfil = perfil;
    const cliente = this._cliente && continuar ? this._cliente : this.novoCliente(perfil, codigo, ip);
    const [a, b] = parLocal();
    host.aceitar(b, true);
    // Conecta antes de ligar: ligado ainda "desconectado", o app tentava reconectar na hora.
    cliente.conectar(a);
    this.ligar(cliente);
    this.vigiarHost();
    return null;
  }

  /** Entrada em andamento: um segundo pedido (QR lido de novo) espera o primeiro em vez de abrir outra conexão. */
  private entrando: Promise<string | null> | null = null;

  /** Entra na sala do convite lido no QR. Devolve o motivo, se não deu. */
  entrar(perfil: Perfil, convite: Convite): Promise<string | null> {
    if (this.entrando) return this.entrando;
    this.entrando = this.entrarDeVez(perfil, convite).finally(() => { this.entrando = null; });
    return this.entrando;
  }

  private async entrarDeVez(perfil: Perfil, convite: Convite): Promise<string | null> {
    this.saiuParado = false;
    this.ultimoToque = Date.now();
    if (convite.protocolo !== PROTOCOLO) {
      return convite.protocolo > PROTOCOLO
        ? 'O app do host é mais novo. Atualize o app para entrar nesta sala.'
        : 'O app do host é mais antigo. Peça para ele atualizar o app.';
    }
    // QR novo da mesma sala (o sucessor criou outra rede): continua com o mesmo lugar.
    const mesma = this._cliente && this.convite?.codigo === convite.codigo ? this._cliente : null;
    if (mesma) { this.pararTentativas(); await this.sairDaRedeDoHost(); } else await this.sair();
    if (convite.rede) {
      if (!nativo) return 'Esta sala usa a rede criada pelo app do host: entre pelo app Android.';
      try {
        await RedeSala.conectar(convite.rede);
      } catch (e) {
        return motivo(e, 'Não deu para entrar na rede da sala.');
      }
      this.naRedeDoHost = true;
    }
    let canal;
    try {
      canal = await conectarWs(`ws://${convite.ip}:${convite.porta}`, TEMPOS.alcancarHost);
    } catch {
      await this.sairDaRedeDoHost();
      return convite.rede
        ? 'Entrou na rede da sala, mas não achou o host. Tente ler o QR de novo.'
        : 'Não deu para alcançar o host. Confira se os dois estão no mesmo Wi-Fi. Em rede de visitante ou de faculdade, os aparelhos costumam não se enxergar: peça para o host usar "Criar rede".';
    }
    this.convite = convite;
    this.qr = codificarConvite(convite);
    this.perfil = perfil;
    if (mesma) { mesma.conectar(canal); this.mudou(); return null; }
    let ip: string | undefined;
    if (nativo) try { ip = ipDoWifi(await enderecosLocais()) ?? undefined; } catch { /* sem IP: não pode virar host */ }
    const cliente = this.novoCliente(perfil, convite.codigo, ip);
    // Primeiro conectar, depois ligar. Na ordem inversa, o cliente novo (ainda "desconectado") disparava
    // a reconexão automática: um segundo WebSocket que, chegando antes das boas-vindas, entrava sem
    // token e virava um jogador duplicado, com o aviso "Reconectando" na tela.
    cliente.conectar(canal);
    this.ligar(cliente);
    return null;
  }

  private async desligarHotspot() {
    if (!this.hotspot) return;
    this.hotspot = false;
    await RedeSala.parar().catch(() => {});
  }

  private async sairDaRedeDoHost() {
    if (!this.naRedeDoHost) return;
    this.naRedeDoHost = false;
    await RedeSala.desconectar().catch(() => {});
  }

  private novoCliente(perfil: Perfil, codigo: string, endereco?: string, token?: string) {
    return new Cliente({ codigo, perfil: $state.snapshot(perfil), jogos: JOGOS_MULTI, endereco, token, aparelho: idDoAparelho() });
  }

  // ---------- quedas ----------

  /**
   * Tenta voltar à sala: o host atual e, se ele sumiu, o sucessor. Passado `hostAusente`
   * sem host, o sucessor recebe a pergunta "Criar nova sala?".
   */
  private reconectar(jaSouSucessor = false) {
    if (this.tentativas?.ativo) return;
    this.tentativas = { ativo: true, desde: Date.now(), timer: 0 };
    this.reconexao = jaSouSucessor ? { fase: 'sucessor' } : { fase: 'tentando' };
    this.atualizar();
    const t = this.tentativas;
    const tentar = async () => {
      const c = this._cliente;
      if (!t.ativo || !c || this.tentativas !== t) return;
      const enderecos = this.candidatos();
      for (const [ip, porta] of enderecos) {
        if (!t.ativo) return;
        try {
          const canal = await conectarWs(`ws://${ip}:${porta}`, 2000);
          if (!t.ativo || this._cliente !== c) { canal.fechar(); return; }
          t.ativo = false;
          this.tentativas = null;
          this.reconexao = null;
          if (this.convite) { this.convite = { ...this.convite, ip, porta }; this.qr = codificarConvite(this.convite); }
          c.conectar(canal);
          return;
        } catch { /* próximo endereço */ }
      }
      if (!t.ativo) return;
      if (this.reconexao?.fase === 'tentando' && Date.now() - t.desde > TEMPOS.hostAusente) {
        const suc = c.sucessor;
        if (suc && suc.membro === c.membro) this.reconexao = { fase: 'sucessor' };
        else {
          const nome = c.saguao?.jogadores.find((j) => j.membro === suc?.membro)?.perfil.apelido ?? 'o próximo jogador';
          this.reconexao = { fase: 'esperando', nome, lerQr: !!this.convite?.rede };
        }
        this.atualizar();
      }
      t.timer = window.setTimeout(() => void tentar(), 1500);
    };
    void tentar();
  }

  /** Endereços onde a sala pode estar: o host conhecido e o sucessor. */
  private candidatos(): [string, number][] {
    const c = this._cliente;
    const lista: [string, number][] = [];
    if (this.convite) lista.push([this.convite.ip, this.convite.porta]);
    // Já sabe que o host antigo ficou para trás: nem tenta ele.
    if (c?.erro?.codigo === 'mandato') lista.shift();
    const suc = c?.sucessor;
    if (suc?.endereco && suc.membro !== c?.membro) for (const p of PORTAS) lista.push([suc.endereco, p]);
    return lista.filter(([ip, p], i) => lista.findIndex(([j, q]) => j === ip && q === p) === i);
  }

  private pararTentativas() {
    if (this.tentativas) { this.tentativas.ativo = false; clearTimeout(this.tentativas.timer); }
    this.tentativas = null;
    this.reconexao = null;
  }

  /** Sucessor: cria a sala nova, com a partida de onde parou. */
  async criarComoSucessor(): Promise<string | null> {
    const c = this._cliente;
    const snapshot = c?.paraSucessao();
    if (!c || !snapshot || !this.convite || !this.perfil || c.membro === null) return 'Não há o que retomar.';
    this.pararTentativas();
    const comRede = !!this.convite.rede;
    if (comRede) await this.sairDaRedeDoHost();
    const erro = await this.virarHost(this.perfil, this.convite.codigo, { snapshot, token: c.token!, membro: c.membro }, comRede);
    if (erro) this.reconectar(true);
    this.atualizar();
    return erro;
  }

  /**
   * Este host ficou para trás (outro aparelho já assumiu com mandato maior): fecha o
   * servidor e entra na sala nova como jogador comum, no mesmo lugar.
   */
  private async rebaixar() {
    const host = this.host, servidor = this.servidor;
    this.host = null;
    this.servidor = null;
    void calar();
    clearInterval(this.sondagem);
    host?.fechar('Esta sala passou para outro host.');
    await servidor?.parar().catch(() => {});
    await this.desligarHotspot();
    this.reconectar();
  }

  /**
   * No host: se todos os outros sumiram por `hostAusente`, talvez a rede dele tenha caído
   * e outro tenha assumido. Sonda o sucessor; se lá houver host com mandato maior, sai do caminho.
   */
  private vigiarHost() {
    clearInterval(this.sondagem);
    this.sondagem = window.setInterval(() => {
      const c = this._cliente, host = this.host;
      if (!c || !host || !c.saguao) return;
      const outros = c.saguao.jogadores.filter((j) => !j.host);
      if (!outros.length || outros.some((j) => j.conectado)) { this.sozinhoDesde = 0; return; }
      this.sozinhoDesde ||= Date.now();
      if (Date.now() - this.sozinhoDesde < TEMPOS.hostAusente) return;
      const suc = c.sucessor;
      if (!suc?.endereco || !this.convite) return;
      const sonda = this.novoCliente(this.perfil!, this.convite.codigo, undefined, c.token);
      sonda.restaurar(c.paraSucessao()!, c.membro!, c.mandato);
      void (async () => {
        for (const p of PORTAS) {
          try {
            const canal = await conectarWs(`ws://${suc.endereco}:${p}`, 1500);
            const pare = sonda.ouvir(() => {
              if (sonda.situacao !== 'conectado') return;
              pare();
              if (sonda.mandato > c.mandato && this.host === host) {
                // Já existe sala mais nova: fica lá, como jogador.
                this.host = null;
                const servidor = this.servidor;
                this.servidor = null;
                void calar();
                clearInterval(this.sondagem);
                host.fechar('Esta sala passou para outro host.');
                void servidor?.parar();
                this.convite = { ...this.convite!, ip: suc.endereco!, porta: p };
                this.qr = codificarConvite(this.convite);
                this.ligar(sonda);
              } else sonda.desconectar();
            });
            sonda.conectar(canal);
            return;
          } catch { /* sem sala ali */ }
        }
      })();
      this.sozinhoDesde = Date.now();
    }, 3000);
  }
  private sozinhoDesde = 0;

  // ---------- ciclo ----------

  private ligar(c: Cliente) {
    this.desligar?.();
    this._cliente = c;
    this.desligar = c.ouvir(() => this.mudou());
    this.mudou();
  }

  private mudou() {
    const c = this._cliente;
    // Caiu sem querer: tenta voltar sozinho.
    if (c && c.situacao === 'desconectado' && !this.host && !this.tentativas?.ativo) this.reconectar();
    // Já está na sala: nenhuma tentativa de reconexão continua (nem o aviso de "Reconectando").
    if (c && c.situacao === 'conectado' && this.reconexao) this.pararTentativas();
    if (c && (c.situacao === 'encerrada' || c.situacao === 'recusado')) this.pararTentativas();
    this.atualizar();
  }

  /** Tela ligada durante a partida; serviço em primeiro plano enquanto este aparelho for host. */
  private aparelho() {
    const c = this._cliente;
    telaLigada(!!c?.partida);
    const n = c?.saguao?.jogadores.length ?? 0;
    servicoHost(this.host ? `Sala aberta · ${n} ${n === 1 ? 'jogador' : 'jogadores'}${c?.partida ? ' · partida em andamento' : ''}` : '');
  }

  private atualizar() {
    this.aparelho();
    const c = this._cliente;
    this.vista = c ? {
      situacao: c.situacao, membro: c.membro, souHost: c.souHost, saguao: c.saguao, partida: c.partida,
      ultimaPartida: c.ultimaPartida, erro: c.erro, encerradaPor: c.encerradaPor, ultimaRecusa: c.ultimaRecusa,
      reconexao: this.reconexao,
    } : null;
    this.tique++;
  }

  /** Sai da sala. No host, encerra a sala para todos. */
  async sair() {
    const c = this._cliente, host = this.host, servidor = this.servidor;
    this.pararTentativas();
    clearInterval(this.sondagem);
    if (host) void calar();
    this.host = null;
    this.servidor = null;
    this.qr = null;
    this.convite = null;
    this.desligar?.();
    this.desligar = null;
    if (c && c.situacao !== 'encerrada') c.sair();
    this._cliente = null;
    host?.fechar('O host encerrou a sala.');
    if (servidor) await servidor.parar().catch(() => {});
    await this.desligarHotspot();
    await this.sairDaRedeDoHost();
    this.atualizar();
  }
}

/** Id fixo deste aparelho, sorteado uma vez e guardado: o host reconhece a mesma pessoa numa segunda conexão. */
function idDoAparelho(): string {
  const CHAVE_ID = 'jogos-abertos:multi:aparelho';
  try {
    let id = localStorage.getItem(CHAVE_ID);
    if (!id) { id = aleatorioTexto(16); localStorage.setItem(CHAVE_ID, id); }
    return id;
  } catch {
    return (idSessao ??= aleatorioTexto(16));
  }
}
let idSessao: string | null = null;

export const sala = new SalaApp();
