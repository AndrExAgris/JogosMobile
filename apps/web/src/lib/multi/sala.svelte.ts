/**
 * A sala multiplayer do app: no máximo uma por vez, viva enquanto o app estiver aberto
 * (independente da tela). No aparelho do host roda o `Host` e o servidor nativo; em
 * todos, um `Cliente`. As telas leem `vista` (um retrato novo a cada novidade).
 *
 * Quedas: o cliente que perde a conexão tenta voltar sozinho, pelo token. Se o host não
 * volta em `hostAusente`, o sucessor (primeiro do ranking) recebe "Criar nova sala?" e os
 * outros procuram por ele no IP que já conhecem. O estado da sala fica salvo no aparelho
 * para voltar mesmo se o app for fechado.
 */
import {
  Cliente, Host, PROTOCOLO, TEMPOS, aleatorioTexto, codificarConvite, ipDoHotspot, ipDoWifi, parLocal,
  type Convite, type Perfil, type Snapshot,
} from '@ja/multi';
import { JOGOS_MULTI } from '@ja/multi/jogos';
import { apagar, gravar, ler } from '../armazenamento.ts';
import { nativo } from '../plataforma.ts';
import { abrirServidor, enderecosLocais, type ServidorAberto } from './nativo.ts';
import { conectarWs } from './ws.ts';
import { RedeSala, motivo, type DadosRede } from './rede.ts';
import { servicoHost, telaLigada } from './aparelho.ts';
import { perguntasDoQuiz } from '../banco.ts';
import type { Pergunta } from '@ja/nucleo-trivia/perguntas';

/** Situação da reconexão, para a tela. */
export type Reconexao =
  | { fase: 'tentando' }
  /** Este aparelho é o sucessor: pode criar a sala nova. */
  | { fase: 'sucessor'; eraHost?: boolean }
  /** Esperando o sucessor criar a sala nova (na rede do app, é preciso ler o QR novo). */
  | { fase: 'esperando'; nome: string; lerQr?: boolean };

/** Retrato do cliente para as telas: um objeto novo a cada novidade (o Svelte vê a troca). */
export interface VistaSala {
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

interface SalaSalva {
  convite: Convite;
  perfil: Perfil;
  token: string;
  membro: number;
  mandato: number;
  souHost: boolean;
  snapshot: Snapshot;
  salvaEm: number;
}

const CHAVE = 'multi:sala';
/** Sala salva mais velha que isso não é oferecida de volta. */
const VALIDADE_SALVA = 3 * 60 * 60 * 1000;
const PORTAS = [8765, 8766, 8767];

class SalaApp {
  tique = $state(0);
  vista = $state.raw<VistaSala | null>(null);
  /** Texto do QR (o convite da sala atual). */
  qr = $state<string | null>(null);
  /** Há uma sala salva no aparelho (o app foi fechado com ela aberta). */
  salva = $state<SalaSalva | null>(null);

  private _cliente: Cliente | null = null;
  private host: Host | null = null;
  private servidor: ServidorAberto | null = null;
  private desligar: (() => void) | null = null;
  private convite: Convite | null = null;
  private perfil: Perfil | null = null;
  private reconexao: Reconexao | null = null;
  private tentativas: { ativo: boolean; desde: number; timer: number } | null = null;
  private sondagem = 0;
  private salvar = 0;
  /** Banco do Quiz, carregado no host (só ele sorteia as perguntas). */
  private bancoQuiz: Pergunta[] | null = null;
  /** Este aparelho ligou o hotspot da sala ("Criar rede"). */
  private hotspot = false;
  /** Este aparelho está amarrado à rede do app de outro host. */
  private naRedeDoHost = false;

  constructor() {
    void ler<SalaSalva>('preferencias', CHAVE).then((s) => {
      if (s && Date.now() - s.salvaEm < VALIDADE_SALVA) this.salva = s;
      else if (s) void apagar('preferencias', CHAVE);
    });
    // Voltou do segundo plano: se a conexão caiu nesse meio-tempo, tenta de novo na hora.
    if (nativo) {
      void import('@capacitor/app').then(({ App }) => App.addListener('resume', () => this.aoVoltar()));
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') this.aoVoltar(); });
  }

  private aoVoltar() {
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
    if (!nativo) return 'O multiplayer funciona no app Android.';
    await this.sair();
    const codigo = aleatorioTexto(10);
    return this.virarHost(perfil, codigo, null);
  }

  /** Cria a sala numa rede própria (hotspot do app), para lugares sem Wi-Fi. */
  async criarRede(perfil: Perfil): Promise<string | null> {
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
    this.perfil = perfil;
    const cliente = this._cliente && continuar ? this._cliente : this.novoCliente(perfil, codigo, ip);
    const [a, b] = parLocal();
    host.aceitar(b, true);
    this.ligar(cliente);
    cliente.conectar(a);
    this.vigiarHost();
    return null;
  }

  /** Entra na sala do convite lido no QR. Devolve o motivo, se não deu. */
  async entrar(perfil: Perfil, convite: Convite): Promise<string | null> {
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
    this.ligar(cliente);
    cliente.conectar(canal);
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
    return new Cliente({ codigo, perfil: $state.snapshot(perfil), jogos: JOGOS_MULTI, endereco, token });
  }

  /** Volta para a sala salva (o app tinha sido fechado com ela aberta). */
  async voltarParaSalva(): Promise<void> {
    const s = this.salva;
    if (!s) return;
    this.salva = null;
    const cliente = this.novoCliente(s.perfil, s.convite.codigo, undefined, s.token);
    cliente.restaurar(s.snapshot, s.membro, s.mandato);
    this.convite = s.convite;
    this.qr = codificarConvite(s.convite);
    this.perfil = s.perfil;
    this.ligar(cliente);
    // Era o host: ninguém mais tem o servidor dele. Pode reabrir a sala logo.
    this.salvaEraHost = s.souHost;
    this.reconectar(s.souHost);
  }

  // ---------- quedas ----------

  /**
   * Tenta voltar à sala: o host atual e, se ele sumiu, o sucessor. Passado `hostAusente`
   * sem host, o sucessor recebe a pergunta "Criar nova sala?".
   */
  private reconectar(jaSouSucessor = false) {
    if (this.tentativas?.ativo) return;
    this.tentativas = { ativo: true, desde: Date.now(), timer: 0 };
    this.reconexao = jaSouSucessor ? { fase: 'sucessor', eraHost: this.salvaEraHost } : { fase: 'tentando' };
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
  private salvaEraHost = false;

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
    if (c && (c.situacao === 'encerrada' || c.situacao === 'recusado')) { this.pararTentativas(); void apagar('preferencias', CHAVE); }
    else this.agendarSalvar();
    this.atualizar();
  }

  private agendarSalvar() {
    clearTimeout(this.salvar);
    this.salvar = window.setTimeout(() => {
      const c = this._cliente;
      const snapshot = c?.paraSucessao();
      if (!c || !snapshot || !this.convite || !this.perfil || c.membro === null || !c.token) return;
      const s: SalaSalva = {
        convite: this.convite, perfil: $state.snapshot(this.perfil), token: c.token, membro: c.membro, mandato: c.mandato,
        souHost: !!this.host, snapshot: JSON.parse(JSON.stringify(snapshot)), salvaEm: Date.now(),
      };
      void gravar('preferencias', CHAVE, s);
    }, 400);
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
    clearTimeout(this.salvar);
    this.host = null;
    this.servidor = null;
    this.qr = null;
    this.convite = null;
    this.salva = null;
    void apagar('preferencias', CHAVE);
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

export const sala = new SalaApp();
