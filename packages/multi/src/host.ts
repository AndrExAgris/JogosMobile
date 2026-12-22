/**
 * Host da sala: a autoridade. Recebe as ações, valida com a lógica do jogo e transmite o
 * resultado. Não desenha nada: o jogador do próprio aparelho do host entra como um
 * cliente comum, por um canal local (`aceitar(canal, true)`), e é ele quem manda escolher
 * jogo, iniciar e remover.
 */
import { criarAleatorio } from '@ja/contrato';
import { cabe, textoQuantidade, type FimPartida, type NivelComputador, type QualquerJogo } from './contrato.ts';
import {
  PROTOCOLO, codificar, decodificar,
  type CodigoErro, type InfoJogador, type MsgCliente, type MsgHost, type Partida, type Perfil, type Placar, type ResultadoSala, type Saguao, type Snapshot, type Sucessao,
} from './mensagens.ts';
import { TEMPOS, type Tempos } from './tempos.ts';

/** Lances (versões do estado) depois de uma recusa até poder propor empate de novo. */
const LANCES_ENTRE_EMPATES = 2;
import { aleatorioTexto, relogioReal, type Canal, type Relogio } from './transporte.ts';

const MAX_JOGADORES = 8;
const LEMBRAR_ACOES = 64;
const LATENCIAS = 10;

interface Membro {
  membro: number;
  token: string;
  perfil: Perfil;
  jogos: Record<string, number>;
  host: boolean;
  endereco?: string;
  aparelho?: string;
  canal: Canal | null;
  seq: number;
  conectado: boolean;
  ultimoSinal: number;
  latencias: number[];
  esperaVencida: boolean;
  cancelarEspera: (() => void) | null;
  /** Jogador a mais no aparelho do membro `dono` (sem conexão própria). */
  dono?: number;
  /** Lugar com o computador (dono é o host). */
  computador?: NivelComputador;
}

export interface OpcoesHost {
  /** Código da sala (vai no QR): o host só aceita quem o apresenta. */
  codigo: string;
  jogos: Record<string, QualquerJogo>;
  relogio?: Relogio;
  tempos?: Partial<Tempos>;
  max?: number;
  /** Gerador de textos aleatórios (tokens, sementes); os testes passam um determinístico. */
  aleatorio?: () => string;
  /**
   * Sucessão: continua a sala a partir do que este aparelho sabia (snapshot), com mandato
   * maior. `meuToken` é o token do próprio aparelho, que passa a ser o host.
   */
  continuar?: { snapshot: Snapshot; meuToken: string };
  /** Um aparelho chegou dizendo que já existe host com mandato maior: este host ficou para trás. */
  aoSuperado?: () => void;
  /** Dados que só o host carrega, por jogo (ex.: banco de perguntas do Quiz), para `automatica`. */
  recursos?: (jogo: string) => unknown;
  /**
   * Lance do computador: chama o `jogarIA` do núcleo (no app, pelo Web Worker). Sem isso, a
   * sala não aceita lugar com o computador.
   */
  pensar?: (jogo: string, estado: unknown, nivel: NivelComputador) => unknown;
}

export class Host {
  readonly codigo: string;
  private readonly jogos: Record<string, QualquerJogo>;
  private readonly relogio: Relogio;
  private readonly tempos: Tempos;
  private readonly max: number;
  private readonly aleatorio: () => string;
  private mandato: number;

  private membros: Membro[] = [];
  private removidos = new Set<string>();
  private proximoMembro = 1;
  private jogo: string | null = null;
  private opcoes: Record<string, string> = {};
  private placar: Placar = {};
  private readonly recursos?: (jogo: string) => unknown;
  private historico: ResultadoSala[] = [];
  private partida: Partida | null = null;
  private acoes: string[] = [];
  private acoesSet = new Set<string>();
  private prazo: { restante: number; inicio: number; cancelar: () => void } | null = null;
  private prazoRestante: number | null = null;
  private pararVigia: (() => void) | null = null;
  private fechado = false;
  private readonly aoSuperado?: () => void;
  private ordemAvisada = '';
  private readonly pensar?: OpcoesHost['pensar'];
  /** Versão do estado em que o computador está pensando (para não pedir duas vezes). */
  private pensando: number | null = null;

  constructor(o: OpcoesHost) {
    this.codigo = o.codigo;
    this.jogos = o.jogos;
    this.relogio = o.relogio ?? relogioReal;
    this.tempos = { ...TEMPOS, ...o.tempos };
    this.max = o.max ?? MAX_JOGADORES;
    this.aleatorio = o.aleatorio ?? (() => aleatorioTexto());
    this.mandato = 1;
    this.aoSuperado = o.aoSuperado;
    this.recursos = o.recursos;
    this.pensar = o.pensar;
    if (o.continuar) this.retomar(o.continuar.snapshot, o.continuar.meuToken);
    this.vigiar();
  }

  /** Monta a sala a partir do snapshot de um cliente (sucessão de host). */
  private retomar(s: Snapshot, meuToken: string) {
    this.mandato = s.saguao.mandato + 1;
    this.removidos = new Set(s.removidos);
    this.jogo = s.saguao.jogo;
    this.opcoes = { ...s.saguao.opcoes };
    this.placar = JSON.parse(JSON.stringify(s.saguao.placar));
    this.historico = JSON.parse(JSON.stringify(s.saguao.historico ?? []));
    for (const j of s.saguao.jogadores) {
      const token = s.tokens[j.membro];
      if (!token) continue;
      this.membros.push({
        membro: j.membro, token, perfil: j.perfil, jogos: {}, host: token === meuToken, endereco: j.endereco,
        canal: null, seq: 0, conectado: false, ultimoSinal: 0, latencias: [], esperaVencida: false, cancelarEspera: null,
        ...(j.dono !== undefined ? { dono: j.dono } : {}), ...(j.computador ? { computador: j.computador } : {}),
      });
    }
    // O computador passa para o novo host (sem `pensar`, sai da sala).
    const novoHost = this.membros.find((m) => m.host)?.membro;
    for (const m of this.membros) if (m.computador && novoHost !== undefined) m.dono = novoHost;
    this.proximoMembro = Math.max(0, ...this.membros.map((m) => m.membro)) + 1;
    if (s.partida) {
      this.partida = { ...s.partida, pausada: true };
      this.prazoRestante = s.partida.restanteMs;
      for (const id of s.ultimasAcoes) this.lembrarAcao(id);
      for (const m of this.membros) this.comecarEspera(m);
    }
  }

  private lembrarAcao(id: string) {
    if (this.acoesSet.has(id)) return;
    this.acoes.push(id);
    this.acoesSet.add(id);
    if (this.acoes.length > LEMBRAR_ACOES) this.acoesSet.delete(this.acoes.shift()!);
  }

  // ---------- conexões ----------

  /** Nova conexão. `local` marca o jogador do próprio aparelho do host. */
  aceitar(canal: Canal, local = false) {
    if (this.fechado) { canal.fechar(); return; }
    let membro: Membro | null = null;
    let seqAnonimo = 0;
    canal.aoReceber((texto) => {
      const m = decodificar<MsgCliente>(texto);
      if (!m) return;
      if (!membro) {
        if (m.t !== 'entrar') return;
        membro = this.entrar(canal, m, local, () => ++seqAnonimo);
        return;
      }
      if (membro.canal !== canal) return; // canal antigo de quem já reconectou
      membro.ultimoSinal = this.relogio.agora();
      if (!membro.conectado) this.marcarConexao(membro, true);
      this.tratar(membro, m);
    });
    canal.aoFechar(() => {
      if (membro && membro.canal === canal) {
        membro.canal = null;
        this.marcarConexao(membro, false);
      }
    });
  }

  private entrar(canal: Canal, m: Extract<MsgCliente, { t: 'entrar' }>, local: boolean, seq: () => number): Membro | null {
    const recusar = (codigo: CodigoErro, texto: string) => {
      canal.enviar(codificar(seq(), { t: 'erro', codigo, texto } satisfies MsgHost));
      canal.fechar();
      return null;
    };
    if (m.protocolo !== PROTOCOLO) return recusar('protocolo', 'Atualize o app para entrar nesta sala.');
    if (m.codigo !== this.codigo) return recusar('codigo', 'Código da sala errado. Leia o QR de novo.');
    if ((m.mandato ?? 0) > this.mandato) {
      // Já existe um host mais novo: este ficou para trás e não aceita ninguém.
      recusar('mandato', 'Esta sala já tem um host mais novo.');
      this.aoSuperado?.();
      return null;
    }
    if (m.token && this.removidos.has(m.token)) return recusar('removido', 'O host tirou você desta sala.');
    let membro = m.token ? this.membros.find((x) => x.token === m.token) : undefined;
    // Sem token (ou com um token de outra sala), mas o aparelho já tem assento: é o mesmo jogador
    // com uma segunda conexão (corrida entre a entrada e uma reconexão, QR lido duas vezes).
    if (!membro && m.aparelho && !local) membro = this.membros.find((x) => x.aparelho === m.aparelho && !x.host);
    if (membro) {
      // Voltando: mesmo lugar, conexão nova.
      const antigo = membro.canal;
      membro.canal = canal;
      membro.seq = 0;
      if (antigo && antigo !== canal) antigo.fechar();
      membro.perfil = m.perfil;
      membro.jogos = m.jogos;
      if (!membro.host && local) membro.host = !this.membros.some((x) => x.host && x !== membro);
      if (m.endereco ?? canal.remoto) membro.endereco = m.endereco ?? canal.remoto;
      if (m.aparelho) membro.aparelho = m.aparelho;
    } else {
      if (this.membros.length >= this.max) return recusar('cheia', `A sala está cheia (máximo de ${this.max}).`);
      membro = {
        membro: this.proximoMembro++, token: this.aleatorio(), perfil: m.perfil, jogos: m.jogos, host: local && !this.membros.some((x) => x.host),
        endereco: m.endereco ?? canal.remoto, aparelho: m.aparelho, canal, seq: 0, conectado: true, ultimoSinal: this.relogio.agora(), latencias: [],
        esperaVencida: false, cancelarEspera: null,
      };
      this.membros.push(membro);
    }
    membro.conectado = true;
    membro.ultimoSinal = this.relogio.agora();
    this.pararEspera(membro);
    this.adotarPartida(m.partida, m.acoes);
    this.enviar(membro, { t: 'boas-vindas', membro: membro.membro, token: membro.token, mandato: this.mandato });
    this.enviar(membro, { t: 'snapshot', snapshot: this.snapshot() });
    this.atualizarPausa();
    this.transmitirSaguao(membro);
    return membro;
  }

  /**
   * Quem entra traz a partida que tem. Depois de uma troca de host, vale a mais recente
   * (mesma semente, mais ações aplicadas), com as ações que ela já contém.
   */
  private adotarPartida(p: Partida | null | undefined, acoes: string[] | undefined) {
    const atual = this.partida;
    if (!p || !atual || p.semente !== atual.semente || p.versao <= atual.versao) return;
    this.partida = { ...p, pausada: atual.pausada };
    this.prazoRestante = p.restanteMs;
    for (const id of acoes ?? []) this.lembrarAcao(id);
    this.transmitir({ t: 'snapshot', snapshot: this.snapshot() });
  }

  private marcarConexao(m: Membro, conectado: boolean) {
    if (m.conectado === conectado) return;
    m.conectado = conectado;
    if (!conectado && m.canal) { const c = m.canal; m.canal = null; c.fechar(); }
    if (conectado) this.pararEspera(m); else this.comecarEspera(m);
    this.atualizarPausa();
    this.transmitirSaguao();
  }

  /** Quem cai no meio da partida tem `espera` para voltar; depois, o host decide. */
  private comecarEspera(m: Membro) {
    this.pararEspera(m);
    if (!this.partida?.assentos.includes(m.membro) || m.host || m.dono !== undefined) return;
    m.cancelarEspera = this.relogio.depois(this.tempos.espera, () => {
      m.cancelarEspera = null;
      if (m.conectado || !this.partida?.assentos.includes(m.membro)) return;
      m.esperaVencida = true;
      this.transmitirSaguao();
    });
  }

  private pararEspera(m: Membro) {
    m.cancelarEspera?.();
    m.cancelarEspera = null;
    m.esperaVencida = false;
  }

  /** Confere os sinais de vida: quem sumiu aparece como desconectado. */
  private vigiar() {
    const passo = () => {
      if (this.fechado) return;
      const agora = this.relogio.agora();
      for (const m of this.membros) if (m.dono === undefined && m.conectado && agora - m.ultimoSinal > this.tempos.desconectado) this.marcarConexao(m, false);
      // A ordem de sucessão mudou (latências): todos precisam saber quem assume.
      const ordem = this.ranking().map((r) => r.membro).join();
      if (ordem !== this.ordemAvisada) this.transmitirSaguao();
      this.pararVigia = this.relogio.depois(this.tempos.vida, passo);
    };
    this.pararVigia = this.relogio.depois(this.tempos.vida, passo);
  }

  // ---------- mensagens ----------

  private tratar(m: Membro, msg: MsgCliente) {
    switch (msg.t) {
      case 'vida':
        if (typeof msg.rtt === 'number' && msg.rtt >= 0) {
          m.latencias.push(msg.rtt);
          if (m.latencias.length > LATENCIAS) m.latencias.shift();
        }
        this.enviar(m, { t: 'vida', n: msg.n, envio: msg.envio });
        return;
      case 'acao': return this.acao(m, msg.id, msg.acao, msg.assento);
      case 'convidado': return this.convidado(m, msg.perfil, msg.computador);
      case 'tirar-convidado': return this.tirarConvidado(m, msg.membro);
      case 'pedir-snapshot': this.enviar(m, { t: 'snapshot', snapshot: this.snapshot() }); return;
      case 'sair': return this.sair(m);
      case 'desistir': return this.desistir(m);
      case 'propor-empate': return this.proporEmpate(m);
      case 'responder-empate': return this.responderEmpate(m, msg.aceita === true);
      case 'entrar': return;
    }
    // Daqui para baixo, só o host.
    if (!m.host) { this.enviar(m, { t: 'erro', codigo: 'nao-host', texto: 'Só o host pode fazer isso.' }); return; }
    switch (msg.t) {
      case 'escolher': return this.escolher(m, msg.jogo, msg.opcoes);
      case 'iniciar': return this.iniciar(m);
      case 'encerrar-partida': return this.encerrarPartida(null);
      case 'remover': return this.remover(m, msg.membro);
      case 'esperar': {
        const x = this.membros.find((y) => y.membro === msg.membro);
        if (x && !x.conectado) { this.comecarEspera(x); this.transmitirSaguao(); }
        return;
      }
    }
  }

  private escolher(m: Membro, jogo: string | null, opcoes?: Record<string, string>) {
    if (this.partida) return;
    if (jogo !== null && !this.jogosComuns().includes(jogo)) {
      this.enviar(m, { t: 'erro', codigo: 'jogo', texto: 'Nem todos os aparelhos têm esse jogo nesta versão.' });
      return;
    }
    this.jogo = jogo;
    this.opcoes = jogo ? { ...this.jogos[jogo].opcoesPadrao, ...opcoes } : {};
    this.transmitirSaguao();
  }

  private iniciar(m: Membro) {
    if (this.partida || !this.jogo) return;
    const jogo = this.jogos[this.jogo];
    const presentes = this.membros.filter((x) => this.presente(x));
    if (jogo.oculto && presentes.some((x) => x.dono !== undefined && !x.computador)) {
      this.enviar(m, { t: 'erro', codigo: 'jogo', texto: `${jogo.nome} esconde coisas de cada jogador: cada um precisa do próprio aparelho. Tire os jogadores a mais da sala ou escolha outro jogo.` });
      return;
    }
    if (presentes.some((x) => x.computador) && (!jogo.computador || !this.pensar)) {
      this.enviar(m, { t: 'erro', codigo: 'jogo', texto: `${jogo.nome} não tem computador. Tire o computador da sala para jogar.` });
      return;
    }
    if (!cabe(jogo, presentes.length)) {
      this.enviar(m, { t: 'erro', codigo: 'jogo', texto: `${jogo.nome} é para ${textoQuantidade(jogo)} jogadores.` });
      return;
    }
    const semente = this.aleatorio();
    // Quem senta onde (e quem começa) sai da semente.
    const assentos = criarAleatorio(`${semente}:assentos`).embaralhar(presentes.map((x) => x.membro));
    const hostMembro = this.membros.find((x) => x.host)?.membro ?? -1;
    const estado = jogo.setup(assentos.length, this.opcoes, semente, { host: assentos.indexOf(hostMembro) });
    this.partida = {
      jogo: jogo.id, versaoJogo: jogo.versao, opcoes: { ...this.opcoes }, semente, assentos, jogaram: [...assentos], estado, versao: 0, pausada: false, restanteMs: null, empate: null,
    };
    this.acoes = [];
    this.acoesSet.clear();
    this.prazoRestante = null;
    this.armarPrazo();
    this.pensando = null;
    this.transmitir({ t: 'iniciar', partida: this.partidaParaEnvio()! });
    this.automatica();
    this.vezDoComputador();
  }

  private acao(m: Membro, id: string, acao: unknown, pedido?: number) {
    if (typeof id !== 'string') return;
    if (this.acoesSet.has(id)) return; // reenviada depois de uma queda: já entrou
    const p = this.partida;
    if (!p) { this.enviar(m, { t: 'recusada', acaoId: id, motivo: 'Não há partida em andamento.' }); return; }
    // Aparelho com mais de um jogador diz por qual lugar joga; só vale um lugar dele.
    const assento = typeof pedido === 'number' ? (this.controla(m, p.assentos[pedido]) ? pedido : -1) : p.assentos.indexOf(m.membro);
    if (assento < 0) { this.enviar(m, { t: 'recusada', acaoId: id, motivo: 'Você não está nesta partida.' }); return; }
    if (p.pausada) { this.enviar(m, { t: 'recusada', acaoId: id, motivo: 'A partida está pausada.' }); return; }
    const erro = this.aplicar(assento, acao, id);
    if (erro) this.enviar(m, { t: 'recusada', acaoId: id, motivo: erro });
  }

  /** Aplica a ação e transmite. Devolve o motivo, se recusada. */
  private aplicar(assento: number, acao: unknown, id: string | null): string | null {
    const p = this.partida!;
    const jogo = this.jogos[p.jogo];
    let r;
    try {
      r = jogo.aplicarAcao(p.estado, assento, acao);
    } catch {
      return 'Jogada inválida.';
    }
    if ('erro' in r) return r.erro;
    p.estado = r.estado;
    p.versao++;
    if (id) this.lembrarAcao(id);
    this.prazoRestante = null;
    this.armarPrazo();
    this.transmitir({ t: 'atualizacao', versao: p.versao, acaoId: id, assento, acao, estado: p.estado, restanteMs: p.restanteMs });
    const fim = jogo.fim(p.estado);
    if (fim) this.encerrarPartida(fim);
    else { this.automatica(); this.vezDoComputador(); }
    return null;
  }

  /**
   * Na vez de um lugar com o computador, pede o lance (`pensar`) e aplica depois de uma pausa
   * curta. Se o estado mudou enquanto pensava, descarta.
   */
  private vezDoComputador() {
    const p = this.partida;
    if (!p || p.pausada || !this.pensar) return;
    const jogo = this.jogos[p.jogo];
    const comp = jogo.computador;
    if (!comp) return;
    const assento = jogo.vez(p.estado).find((a) => this.membros.find((x) => x.membro === p.assentos[a])?.computador);
    if (assento === undefined || this.pensando === p.versao) return;
    const nivel = this.membros.find((x) => x.membro === p.assentos[assento])!.computador!;
    const versao = p.versao, inicio = this.relogio.agora();
    this.pensando = versao;
    const valida = () => this.partida === p && p.versao === versao;
    const aplicar = (acao: unknown) => {
      this.relogio.depois(Math.max(0, this.tempos.computador - (this.relogio.agora() - inicio)), () => {
        if (!valida()) return;
        this.pensando = null;
        if (p.pausada) return; // ao voltar da pausa, pede de novo
        if (this.aplicar(assento, acao, null)) {
          // Lance recusado (não deveria acontecer): joga qualquer lance válido para a partida não parar.
          const validas = jogo.jogadasValidas?.(p.estado, assento) ?? [];
          if (validas.length) this.aplicar(assento, validas[0], null);
        }
      });
    };
    const falhou = () => { if (valida()) { this.pensando = null; this.relogio.depois(1000, () => this.vezDoComputador()); } };
    let pedido;
    try { pedido = comp.pedido(p.estado, assento); } catch { falhou(); return; }
    if ('acao' in pedido) { aplicar(pedido.acao); return; }
    const converter = (lance: unknown) => { if (valida()) aplicar(comp.acao(p.estado, assento, lance)); };
    let r;
    try { r = this.pensar(jogo.id, pedido.ia, nivel); } catch { falhou(); return; }
    if (r instanceof Promise) r.then(converter, falhou); else converter(r);
  }

  /** Chegaram os recursos (ex.: o banco terminou de carregar): tenta de novo a ação automática. */
  recursosProntos() { this.automatica(); }

  /** Aplica a ação automática do jogo, se houver (sorteio com dados que só o host tem). */
  private automatica() {
    const p = this.partida;
    if (!p) return;
    const jogo = this.jogos[p.jogo];
    if (!jogo.automatica) return;
    let a;
    try { a = jogo.automatica(p.estado, this.recursos?.(p.jogo)); } catch { return; }
    if (a !== null && a !== undefined) this.aplicar(-1, a, null);
  }

  private encerrarPartida(fim: FimPartida | null) {
    const p = this.partida;
    if (!p) return;
    this.cancelarPrazo();
    if (fim) {
      const tabela = (this.placar[p.jogo] ??= {});
      for (const a of fim.vencedores) if (p.assentos[a] >= 0) tabela[p.assentos[a]] = (tabela[p.assentos[a]] ?? 0) + 1;
    }
    this.historico.push({
      jogo: p.jogo,
      jogadores: (p.jogaram ?? p.assentos).filter((x) => x >= 0),
      vencedores: fim ? fim.vencedores.map((a) => p.assentos[a]).filter((x) => x >= 0) : [],
      empate: !!fim?.empate,
      ...(fim?.motivo ? { motivo: fim.motivo } : {}),
      ...(fim ? {} : { semResultado: true }),
      ...(fim?.semVencedor ? { semVencedor: true } : {}),
    });
    if (this.historico.length > 100) this.historico.shift();
    this.partida = null;
    this.pensando = null;
    this.transmitir({ t: 'fim-partida', fim, placar: this.placar });
    this.transmitirSaguao();
  }

  /**
   * Alguém deixou a partida (removido pelo host ou saiu). Numa partida de 2, quem fica
   * ganha por abandono, menos quando o host removeu o outro: aí a partida acaba sem vencedor
   * (14/12/2026). Com mais gente, a partida segue sem ele, se o jogo sabe tirar um
   * assento (`retirar`), e acaba sem placar se não sabe (decidido com o André em 02/12/2026).
   */
  private abandono(x: Membro, motivo = `${x.perfil.apelido} saiu da partida`, removido = false) {
    const p = this.partida;
    if (!p) return;
    const assento = p.assentos.indexOf(x.membro);
    if (assento < 0) return;
    const jogo = this.jogos[p.jogo];
    const ficam = p.assentos.filter((a, i) => a >= 0 && i !== assento).length;
    if (ficam === 1) {
      if (removido) { this.encerrarPartida({ vencedores: [], semVencedor: true, motivo: `${x.perfil.apelido} foi removido da sala. A partida acabou sem vencedor.` }); return; }
      this.encerrarPartida({ vencedores: [p.assentos.findIndex((a, i) => a >= 0 && i !== assento)], motivo });
      return;
    }
    // Quem saiu não conta mais na proposta de empate.
    if (p.empate) p.empate = null;
    if (!jogo.retirar) { this.encerrarPartida(null); return; }
    let estado;
    try { estado = jogo.retirar(p.estado, assento); } catch { this.encerrarPartida(null); return; }
    p.assentos = p.assentos.map((a, i) => (i === assento ? -1 : a));
    p.estado = estado;
    p.versao++;
    this.prazoRestante = null;
    this.transmitir({ t: 'atualizacao', versao: p.versao, acaoId: null, assento, acao: null, estado, restanteMs: p.restanteMs, assentos: p.assentos });
    const fim = jogo.fim(estado);
    if (fim) this.encerrarPartida(fim);
    else { this.armarPrazo(); this.automatica(); this.vezDoComputador(); }
  }

  /** Desistir: numa partida de 2, o outro vence; com mais gente, sai e a partida segue sem ele. */
  private desistir(m: Membro) {
    if (!this.partida || this.partida.assentos.indexOf(m.membro) < 0) return;
    this.abandono(m, `${m.perfil.apelido} desistiu`);
    this.transmitirSaguao();
  }

  /** Propor empate. Depois de uma recusa, só de novo dois lances depois. */
  private proporEmpate(m: Membro) {
    const p = this.partida;
    if (!p || p.empate) return;
    const assento = p.assentos.indexOf(m.membro);
    if (assento < 0) return;
    if (p.recusaEmpate !== undefined && p.versao < p.recusaEmpate + LANCES_ENTRE_EMPATES) {
      this.enviar(m, { t: 'erro', codigo: 'invalida', texto: 'O empate acabou de ser recusado. Dá para propor de novo daqui a pouco.' });
      return;
    }
    if (p.assentos.some((a) => this.membros.find((x) => x.membro === a)?.computador)) {
      this.enviar(m, { t: 'erro', codigo: 'invalida', texto: 'O computador não aceita empate.' });
      return;
    }
    // Os lugares do mesmo aparelho propõem juntos.
    p.empate = { de: assento, aceitos: this.assentosDe(m) };
    this.transmitir({ t: 'empate', proposta: p.empate });
  }

  /** Lugares da partida que este aparelho controla (o próprio e os jogadores a mais). */
  private assentosDe(m: Membro): number[] {
    const p = this.partida;
    return p ? p.assentos.map((a, i) => (this.controla(m, a) ? i : -1)).filter((i) => i >= 0) : [];
  }

  private responderEmpate(m: Membro, aceita: boolean) {
    const p = this.partida;
    if (!p?.empate) return;
    const assento = p.assentos.indexOf(m.membro);
    if (assento < 0 || p.empate.aceitos.includes(assento)) return;
    if (!aceita) {
      p.empate = null;
      p.recusaEmpate = p.versao;
      this.transmitir({ t: 'empate', proposta: null, recusaEmpate: p.versao });
      return;
    }
    p.empate = { ...p.empate, aceitos: [...new Set([...p.empate.aceitos, ...this.assentosDe(m)])] };
    const ativos = p.assentos.map((a, i) => (a >= 0 ? i : -1)).filter((i) => i >= 0);
    if (ativos.every((i) => p.empate!.aceitos.includes(i))) {
      this.encerrarPartida({ vencedores: [], empate: true, motivo: 'Empate combinado' });
      return;
    }
    this.transmitir({ t: 'empate', proposta: p.empate });
  }

  private remover(m: Membro, alvo: number) {
    const x = this.membros.find((y) => y.membro === alvo);
    if (!x || x.host) return;
    if (x.dono !== undefined) { this.tirarConvidado(m, alvo); return; }
    for (const c of this.convidadosDe(x)) this.tirarConvidado(m, c.membro);
    this.pararEspera(x);
    this.abandono(x, `${x.perfil.apelido} foi removido da sala`, true);
    this.removidos.add(x.token);
    if (x.canal) {
      this.enviar(x, { t: 'erro', codigo: 'removido', texto: 'O host tirou você desta sala.' });
      x.canal.fechar();
    }
    this.membros = this.membros.filter((y) => y !== x);
    this.transmitirSaguao();
  }

  private sair(m: Membro) {
    if (m.host) { this.fechar('O host encerrou a sala.'); return; }
    for (const c of this.convidadosDe(m)) this.tirarConvidado(m, c.membro);
    this.pararEspera(m);
    this.abandono(m);
    this.membros = this.membros.filter((y) => y !== m);
    const c = m.canal;
    m.canal = null;
    c?.fechar();
    this.atualizarPausa();
    this.transmitirSaguao();
  }

  /** Jogadores a mais do aparelho deste membro (sem o computador). */
  private convidadosDe(m: Membro): Membro[] {
    return this.membros.filter((x) => x.dono === m.membro && !x.computador);
  }

  /** O membro `alvo` joga por este aparelho (é ele mesmo ou um jogador a mais dele)? */
  private controla(m: Membro, alvo: number | undefined): boolean {
    if (alvo === undefined || alvo < 0) return false;
    if (alvo === m.membro) return true;
    const x = this.membros.find((y) => y.membro === alvo);
    return !!x && x.dono === m.membro && !x.computador;
  }

  /** Está na sala de verdade: conectado; jogador a mais, se o aparelho dele está; computador, sempre. */
  private presente(m: Membro): boolean {
    if (m.computador) return true;
    if (m.dono !== undefined) return !!this.membros.find((x) => x.membro === m.dono)?.conectado;
    return m.conectado;
  }

  /** Mais um jogador no aparelho de `m`, ou (só o host) um lugar com o computador. */
  private convidado(m: Membro, perfil: unknown, computador?: NivelComputador) {
    const erro = (codigo: CodigoErro, texto: string) => this.enviar(m, { t: 'erro', codigo, texto });
    if (this.partida) { erro('invalida', 'Espere a partida acabar para mudar os jogadores.'); return; }
    if (computador !== undefined) {
      if (!m.host) { erro('nao-host', 'Só o host pode pôr o computador na sala.'); return; }
      if (!this.pensar || !['facil', 'medio', 'dificil'].includes(computador)) { erro('invalida', 'Este aparelho não tem computador.'); return; }
    }
    const pf = perfil as Perfil | undefined;
    if (!pf || typeof pf.apelido !== 'string' || !pf.apelido.trim() || typeof pf.cor !== 'number') { erro('invalida', 'Jogador sem nome.'); return; }
    if (this.membros.length >= this.max) { erro('invalida', `A sala está cheia (máximo de ${this.max}).`); return; }
    this.membros.push({
      membro: this.proximoMembro++, token: this.aleatorio(), perfil: { apelido: pf.apelido.trim().slice(0, 16), cor: pf.cor }, jogos: {}, host: false,
      canal: null, seq: 0, conectado: true, ultimoSinal: this.relogio.agora(), latencias: [], esperaVencida: false, cancelarEspera: null,
      dono: m.membro, ...(computador ? { computador } : {}),
    });
    this.transmitirSaguao();
  }

  /** Tira um jogador a mais (o dono ou o host). No meio da partida, conta como saída. */
  private tirarConvidado(m: Membro, alvo: number) {
    const x = this.membros.find((y) => y.membro === alvo && y.dono !== undefined);
    if (!x || (x.dono !== m.membro && !m.host)) return;
    this.abandono(x);
    this.membros = this.membros.filter((y) => y !== x);
    this.atualizarPausa();
    this.transmitirSaguao();
  }

  /** Encerra a sala para todos. */
  fechar(motivo = 'A sala foi encerrada.') {
    if (this.fechado) return;
    this.transmitir({ t: 'encerrada', motivo });
    this.fechado = true;
    this.pararVigia?.();
    this.cancelarPrazo();
    for (const m of this.membros) { this.pararEspera(m); const c = m.canal; m.canal = null; c?.fechar(); }
  }

  // ---------- pausa e prazo ----------

  private atualizarPausa() {
    const p = this.partida;
    if (!p) return;
    const pausada = p.assentos.some((a) => { const x = this.membros.find((y) => y.membro === a); return a >= 0 && (!x || !this.presente(x)); });
    if (pausada === p.pausada) return;
    p.pausada = pausada;
    if (pausada) this.cancelarPrazo(); else this.armarPrazo();
    this.transmitir({ t: 'pausa', pausada, restanteMs: p.restanteMs });
    if (!pausada) this.vezDoComputador();
  }

  private cancelarPrazo() {
    if (!this.prazo) return;
    this.prazo.cancelar();
    this.prazoRestante = Math.max(0, this.prazo.restante - (this.relogio.agora() - this.prazo.inicio));
    if (this.partida) this.partida.restanteMs = this.prazoRestante;
    this.prazo = null;
  }

  private armarPrazo() {
    if (this.prazo) { this.prazo.cancelar(); this.prazo = null; }
    const p = this.partida;
    if (!p) return;
    const jogo = this.jogos[p.jogo];
    const def = jogo.prazo?.(p.estado) ?? null;
    if (!def) { p.restanteMs = null; this.prazoRestante = null; return; }
    const restante = this.prazoRestante ?? def.ms;
    p.restanteMs = restante;
    if (p.pausada) return;
    const versao = p.versao;
    const cancelar = this.relogio.depois(restante, () => {
      this.prazo = null;
      if (this.partida === p && p.versao === versao && !p.pausada) this.aplicar(-1, def.acao, null);
    });
    this.prazo = { restante, inicio: this.relogio.agora(), cancelar };
  }

  // ---------- estado público ----------

  private jogosComuns(): string[] {
    // Depois de uma troca de host, quem ainda não voltou não sabe dizer os jogos: conta só quem está.
    return Object.values(this.jogos)
      .filter((j) => this.membros.every((m) => m.dono !== undefined || (!m.conectado && !Object.keys(m.jogos).length) || m.jogos[j.id] === j.versao))
      .map((j) => j.id);
  }

  private infoJogadores(): InfoJogador[] {
    return this.membros.map((m) => ({
      membro: m.membro, perfil: m.perfil, conectado: this.presente(m), host: m.host, endereco: m.endereco, esperaVencida: m.esperaVencida || undefined,
      ...(m.dono !== undefined ? { dono: m.dono } : {}), ...(m.computador ? { computador: m.computador } : {}),
      latencia: m.latencias.length ? Math.round(m.latencias.reduce((a, b) => a + b, 0) / m.latencias.length) : null,
    }));
  }

  saguao(): Saguao {
    return {
      mandato: this.mandato,
      hostMembro: this.membros.find((m) => m.host)?.membro ?? 0,
      jogadores: this.infoJogadores(),
      jogo: this.jogo,
      opcoes: this.opcoes,
      jogosComuns: this.jogosComuns(),
      placar: this.placar,
      historico: this.historico,
    };
  }

  private partidaParaEnvio(): Partida | null {
    const p = this.partida;
    if (!p) return null;
    if (this.prazo) p.restanteMs = Math.max(0, this.prazo.restante - (this.relogio.agora() - this.prazo.inicio));
    return p;
  }

  /** Ordem de sucessão: conectados primeiro, menor latência, desempate pela ordem de entrada. */
  private ranking(): Snapshot['ranking'] {
    const ordem = new Map(this.membros.map((m, i) => [m.membro, i]));
    return this.infoJogadores()
      .filter((j) => !j.host && j.dono === undefined)
      .sort((a, b) => Number(b.conectado) - Number(a.conectado) || (a.latencia ?? Infinity) - (b.latencia ?? Infinity) || ordem.get(a.membro)! - ordem.get(b.membro)!)
      .map((j) => ({ membro: j.membro, endereco: j.endereco, latencia: j.latencia }));
  }

  private sucessao(): Sucessao {
    return { ranking: this.ranking(), tokens: Object.fromEntries(this.membros.map((m) => [m.membro, m.token])), removidos: [...this.removidos] };
  }

  snapshot(): Snapshot {
    return { saguao: this.saguao(), partida: this.partidaParaEnvio(), ultimasAcoes: [...this.acoes], ...this.sucessao() };
  }

  /** Partida atual (para testes e para salvar em disco). */
  get partidaAtual(): Partida | null { return this.partida; }

  private enviar(m: Membro, msg: MsgHost) {
    m.canal?.enviar(codificar(++m.seq, msg));
  }

  private transmitir(msg: MsgHost) {
    for (const m of this.membros) this.enviar(m, msg);
  }

  private transmitirSaguao(exceto?: Membro) {
    const saguao = this.saguao(), sucessao = this.sucessao();
    this.ordemAvisada = sucessao.ranking.map((r) => r.membro).join();
    for (const m of this.membros) if (m !== exceto) this.enviar(m, { t: 'saguao', saguao, sucessao });
  }
}
