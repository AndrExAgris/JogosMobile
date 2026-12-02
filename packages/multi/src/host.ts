/**
 * Host da sala: a autoridade. Recebe as ações, valida com a lógica do jogo e transmite o
 * resultado. Não desenha nada: o jogador do próprio aparelho do host entra como um
 * cliente comum, por um canal local (`aceitar(canal, true)`), e é ele quem manda escolher
 * jogo, iniciar e remover.
 */
import { criarAleatorio } from '@ja/contrato';
import type { FimPartida, QualquerJogo } from './contrato.ts';
import {
  PROTOCOLO, codificar, decodificar,
  type CodigoErro, type InfoJogador, type MsgCliente, type MsgHost, type Partida, type Perfil, type Placar, type Saguao, type Snapshot,
} from './mensagens.ts';
import { TEMPOS, type Tempos } from './tempos.ts';
import { aleatorioTexto, relogioReal, type Canal, type Relogio } from './transporte.ts';

export const MAX_JOGADORES = 8;
const LEMBRAR_ACOES = 64;
const LATENCIAS = 10;

interface Membro {
  membro: number;
  token: string;
  perfil: Perfil;
  jogos: Record<string, number>;
  host: boolean;
  endereco?: string;
  canal: Canal | null;
  seq: number;
  conectado: boolean;
  ultimoSinal: number;
  latencias: number[];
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
  mandato?: number;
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
  private partida: Partida | null = null;
  private acoes: string[] = [];
  private acoesSet = new Set<string>();
  private prazo: { restante: number; inicio: number; cancelar: () => void } | null = null;
  private prazoRestante: number | null = null;
  private pararVigia: (() => void) | null = null;
  private fechado = false;

  constructor(o: OpcoesHost) {
    this.codigo = o.codigo;
    this.jogos = o.jogos;
    this.relogio = o.relogio ?? relogioReal;
    this.tempos = { ...TEMPOS, ...o.tempos };
    this.max = o.max ?? MAX_JOGADORES;
    this.aleatorio = o.aleatorio ?? (() => aleatorioTexto());
    this.mandato = o.mandato ?? 1;
    this.vigiar();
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
    if (m.token && this.removidos.has(m.token)) return recusar('removido', 'O host tirou você desta sala.');
    let membro = m.token ? this.membros.find((x) => x.token === m.token) : undefined;
    if (membro) {
      // Voltando: mesmo lugar, conexão nova.
      const antigo = membro.canal;
      membro.canal = canal;
      membro.seq = 0;
      if (antigo && antigo !== canal) antigo.fechar();
      membro.perfil = m.perfil;
      membro.jogos = m.jogos;
      if (m.endereco ?? canal.remoto) membro.endereco = m.endereco ?? canal.remoto;
    } else {
      if (this.membros.length >= this.max) return recusar('cheia', `A sala está cheia (máximo de ${this.max}).`);
      membro = {
        membro: this.proximoMembro++, token: this.aleatorio(), perfil: m.perfil, jogos: m.jogos, host: local && !this.membros.some((x) => x.host),
        endereco: m.endereco ?? canal.remoto, canal, seq: 0, conectado: true, ultimoSinal: this.relogio.agora(), latencias: [],
      };
      this.membros.push(membro);
    }
    membro.conectado = true;
    membro.ultimoSinal = this.relogio.agora();
    this.enviar(membro, { t: 'boas-vindas', membro: membro.membro, token: membro.token, mandato: this.mandato });
    this.enviar(membro, { t: 'snapshot', snapshot: this.snapshot() });
    this.atualizarPausa();
    this.transmitirSaguao(membro);
    return membro;
  }

  private marcarConexao(m: Membro, conectado: boolean) {
    if (m.conectado === conectado) return;
    m.conectado = conectado;
    if (!conectado && m.canal) { const c = m.canal; m.canal = null; c.fechar(); }
    this.atualizarPausa();
    this.transmitirSaguao();
  }

  /** Confere os sinais de vida: quem sumiu aparece como desconectado. */
  private vigiar() {
    const passo = () => {
      if (this.fechado) return;
      const agora = this.relogio.agora();
      for (const m of this.membros) if (m.conectado && agora - m.ultimoSinal > this.tempos.desconectado) this.marcarConexao(m, false);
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
      case 'acao': return this.acao(m, msg.id, msg.acao);
      case 'pedir-snapshot': this.enviar(m, { t: 'snapshot', snapshot: this.snapshot() }); return;
      case 'sair': return this.sair(m);
      case 'entrar': return;
    }
    // Daqui para baixo, só o host.
    if (!m.host) { this.enviar(m, { t: 'erro', codigo: 'nao-host', texto: 'Só o host pode fazer isso.' }); return; }
    switch (msg.t) {
      case 'escolher': return this.escolher(m, msg.jogo, msg.opcoes);
      case 'iniciar': return this.iniciar(m);
      case 'encerrar-partida': return this.encerrarPartida(null);
      case 'remover': return this.remover(m, msg.membro);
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
    const presentes = this.membros.filter((x) => x.conectado);
    if (presentes.length < jogo.min || presentes.length > jogo.max) {
      this.enviar(m, { t: 'erro', codigo: 'jogo', texto: `${jogo.nome} é para ${jogo.min === jogo.max ? jogo.min : `${jogo.min} a ${jogo.max}`} jogadores.` });
      return;
    }
    const semente = this.aleatorio();
    // Quem senta onde (e quem começa) sai da semente.
    const assentos = criarAleatorio(`${semente}:assentos`).embaralhar(presentes.map((x) => x.membro));
    const estado = jogo.setup(assentos.length, this.opcoes, semente);
    this.partida = {
      jogo: jogo.id, versaoJogo: jogo.versao, opcoes: { ...this.opcoes }, semente, assentos, estado, versao: 0, pausada: false, restanteMs: null,
    };
    this.acoes = [];
    this.acoesSet.clear();
    this.prazoRestante = null;
    this.armarPrazo();
    this.transmitir({ t: 'iniciar', partida: this.partidaParaEnvio()! });
  }

  private acao(m: Membro, id: string, acao: unknown) {
    if (typeof id !== 'string') return;
    if (this.acoesSet.has(id)) return; // reenviada depois de uma queda: já entrou
    const p = this.partida;
    if (!p) { this.enviar(m, { t: 'recusada', acaoId: id, motivo: 'Não há partida em andamento.' }); return; }
    const assento = p.assentos.indexOf(m.membro);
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
    if (id) {
      this.acoes.push(id);
      this.acoesSet.add(id);
      if (this.acoes.length > LEMBRAR_ACOES) this.acoesSet.delete(this.acoes.shift()!);
    }
    this.prazoRestante = null;
    this.armarPrazo();
    this.transmitir({ t: 'atualizacao', versao: p.versao, acaoId: id, assento, acao, estado: p.estado, restanteMs: p.restanteMs });
    const fim = jogo.fim(p.estado);
    if (fim) this.encerrarPartida(fim);
    return null;
  }

  private encerrarPartida(fim: FimPartida | null) {
    const p = this.partida;
    if (!p) return;
    this.cancelarPrazo();
    if (fim) {
      const tabela = (this.placar[p.jogo] ??= {});
      for (const a of fim.vencedores) tabela[p.assentos[a]] = (tabela[p.assentos[a]] ?? 0) + 1;
    }
    this.partida = null;
    this.transmitir({ t: 'fim-partida', fim, placar: this.placar });
    this.transmitirSaguao();
  }

  private remover(m: Membro, alvo: number) {
    const x = this.membros.find((y) => y.membro === alvo);
    if (!x || x.host) return;
    if (this.partida?.assentos.includes(alvo)) {
      // O que fazer com a partida ainda vai ser decidido; por enquanto, só fora dela.
      this.enviar(m, { t: 'erro', codigo: 'invalida', texto: 'Não dá para remover quem está na partida.' });
      return;
    }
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
    // Quem sai no meio encerra a partida sem placar (provisório, junto da decisão sobre remover).
    if (this.partida?.assentos.includes(m.membro)) this.encerrarPartida(null);
    this.membros = this.membros.filter((y) => y !== m);
    const c = m.canal;
    m.canal = null;
    c?.fechar();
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
    for (const m of this.membros) { const c = m.canal; m.canal = null; c?.fechar(); }
  }

  // ---------- pausa e prazo ----------

  private atualizarPausa() {
    const p = this.partida;
    if (!p) return;
    const pausada = p.assentos.some((a) => !this.membros.find((x) => x.membro === a)?.conectado);
    if (pausada === p.pausada) return;
    p.pausada = pausada;
    if (pausada) this.cancelarPrazo(); else this.armarPrazo();
    this.transmitir({ t: 'pausa', pausada, restanteMs: p.restanteMs });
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
    return Object.values(this.jogos)
      .filter((j) => this.membros.every((m) => m.jogos[j.id] === j.versao))
      .map((j) => j.id);
  }

  private infoJogadores(): InfoJogador[] {
    return this.membros.map((m) => ({
      membro: m.membro, perfil: m.perfil, conectado: m.conectado, host: m.host, endereco: m.endereco,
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
    };
  }

  private partidaParaEnvio(): Partida | null {
    const p = this.partida;
    if (!p) return null;
    if (this.prazo) p.restanteMs = Math.max(0, this.prazo.restante - (this.relogio.agora() - this.prazo.inicio));
    return p;
  }

  snapshot(): Snapshot {
    const jogadores = this.infoJogadores().filter((j) => !j.host);
    const ordem = new Map(this.membros.map((m, i) => [m.membro, i]));
    const ranking = jogadores
      .sort((a, b) => (a.latencia ?? Infinity) - (b.latencia ?? Infinity) || ordem.get(a.membro)! - ordem.get(b.membro)!)
      .map((j) => ({ membro: j.membro, endereco: j.endereco, latencia: j.latencia }));
    return { saguao: this.saguao(), partida: this.partidaParaEnvio(), ultimasAcoes: [...this.acoes], ranking };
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
    const saguao = this.saguao();
    for (const m of this.membros) if (m !== exceto) this.enviar(m, { t: 'saguao', saguao });
  }
}
