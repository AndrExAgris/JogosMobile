/**
 * Cliente da sala: um por aparelho (inclusive no do host, por um canal local). Guarda o
 * estado completo da partida, igual ao do host, e a interface mostra só a visão do
 * próprio assento. Toda ação vai ao host com um identificador único e fica pendente até
 * voltar como atualização (ou recusa).
 */
import type { FimPartida, NivelComputador, QualquerJogo } from './contrato.ts';
import {
  PROTOCOLO, codificar, decodificar,
  type CodigoErro, type MsgCliente, type MsgHost, type Partida, type Perfil, type Placar, type Saguao, type Snapshot,
} from './mensagens.ts';
import { TEMPOS, type Tempos } from './tempos.ts';
import { aleatorioTexto, relogioReal, type Canal, type Relogio } from './transporte.ts';

type SituacaoCliente = 'desconectado' | 'conectando' | 'conectado' | 'recusado' | 'encerrada';

interface OpcoesCliente {
  codigo: string;
  perfil: Perfil;
  jogos: Record<string, QualquerJogo>;
  relogio?: Relogio;
  tempos?: Partial<Tempos>;
  /** Token de assento guardado (de uma sala em que já estava). */
  token?: string;
  /** IP deste aparelho, que os outros usariam se ele virar host. */
  endereco?: string;
  /** Id fixo do aparelho (o mesmo em toda sala): o host não abre um segundo assento para ele. */
  aparelho?: string;
  gerarId?: () => string;
}

export class Cliente {
  situacao: SituacaoCliente = 'desconectado';
  membro: number | null = null;
  token: string | undefined;
  mandato = 0;
  saguao: Saguao | null = null;
  partida: Partida | null = null;
  /** Última partida terminada (para a tela de fim, com o tabuleiro final). */
  ultimaPartida: { partida: Partida; fim: FimPartida | null } | null = null;
  placar: Placar = {};
  erro: { codigo: CodigoErro; texto: string } | null = null;
  ultimaRecusa: string | null = null;
  encerradaPor: string | null = null;
  latencia: number | null = null;
  ranking: Snapshot['ranking'] = [];
  tokens: Snapshot['tokens'] = {};
  removidos: string[] = [];
  /** Ids das últimas ações aplicadas na partida atual (vão para um novo host). */
  aplicadas: string[] = [];
  /** Passou do tempo sem notícia do host. */
  hostAusente = false;

  private canal: Canal | null = null;
  private seqSaida = 0;
  private seqEntrada = 0;
  private pendentes = new Map<string, unknown>();
  private ouvintes = new Set<() => void>();
  private nVida = 0;
  private ultimoHost = 0;
  private pararVida: (() => void) | null = null;
  private readonly relogio: Relogio;
  private readonly tempos: Tempos;
  private readonly gerarId: () => string;
  private contadorId = 0;

  constructor(private readonly o: OpcoesCliente) {
    this.relogio = o.relogio ?? relogioReal;
    this.tempos = { ...TEMPOS, ...o.tempos };
    this.token = o.token;
    const prefixo = aleatorioTexto(6);
    this.gerarId = o.gerarId ?? (() => `${prefixo}-${++this.contadorId}`);
  }

  // ---------- conexão ----------

  conectar(canal: Canal) {
    this.desligarCanal();
    this.canal = canal;
    this.seqSaida = 0;
    this.seqEntrada = 0;
    this.situacao = 'conectando';
    this.erro = null;
    this.hostAusente = false;
    this.ultimoHost = this.relogio.agora();
    canal.aoReceber((t) => { if (this.canal === canal) this.receber(t); });
    canal.aoFechar(() => {
      if (this.canal !== canal) return;
      this.canal = null;
      this.pararVida?.();
      if (this.situacao === 'conectando' || this.situacao === 'conectado') this.situacao = 'desconectado';
      this.avisar();
    });
    this.mandar({
      t: 'entrar', protocolo: PROTOCOLO, codigo: this.o.codigo, perfil: this.o.perfil, token: this.token, aparelho: this.o.aparelho, endereco: this.o.endereco,
      mandato: this.mandato || undefined, partida: this.partida, acoes: this.partida ? [...this.aplicadas] : undefined,
      jogos: Object.fromEntries(Object.values(this.o.jogos).map((j) => [j.id, j.versao])),
    });
    this.vida();
    this.avisar();
  }

  private desligarCanal() {
    this.pararVida?.();
    const c = this.canal;
    this.canal = null;
    c?.fechar();
  }

  private vida() {
    const passo = () => {
      if (!this.canal) return;
      const agora = this.relogio.agora();
      if (!this.hostAusente && agora - this.ultimoHost > this.tempos.hostAusente) {
        this.hostAusente = true;
        this.avisar();
      }
      this.mandar({ t: 'vida', n: ++this.nVida, envio: agora, rtt: this.latencia ?? undefined });
      this.pararVida = this.relogio.depois(this.tempos.vida, passo);
    };
    this.pararVida = this.relogio.depois(this.tempos.vida, passo);
  }

  // ---------- ações ----------

  get jogo(): QualquerJogo | null {
    return this.partida ? this.o.jogos[this.partida.jogo] ?? null : null;
  }

  /** Membros que jogam por este aparelho: o próprio e os jogadores a mais dele. */
  get meusMembros(): number[] {
    if (this.membro === null) return [];
    const extras = this.saguao?.jogadores.filter((j) => j.dono === this.membro && !j.computador).map((j) => j.membro) ?? [];
    return [this.membro, ...extras];
  }

  /** Lugares da partida deste aparelho. */
  get meusAssentos(): number[] {
    const p = this.partida;
    if (!p) return [];
    const meus = this.meusMembros;
    return p.assentos.map((a, i) => (meus.includes(a) ? i : -1)).filter((i) => i >= 0);
  }

  /**
   * Lugar que este aparelho mostra e por onde joga: com mais de um jogador no aparelho, o que
   * está na vez; senão, o próprio.
   */
  get meuAssento(): number {
    const p = this.partida, j = this.jogo;
    if (!p || this.membro === null) return -1;
    const meus = this.meusAssentos;
    if (meus.length > 1 && j) {
      const vez = j.vez(p.estado);
      const daVez = meus.find((a) => vez.includes(a));
      if (daVez !== undefined) return daVez;
    }
    const proprio = p.assentos.indexOf(this.membro);
    return proprio >= 0 ? proprio : (meus[0] ?? -1);
  }

  get souHost(): boolean {
    return !!this.saguao && this.saguao.hostMembro === this.membro;
  }

  get visao(): unknown {
    const j = this.jogo;
    return j && this.partida ? j.visao(this.partida.estado, this.meuAssento) : null;
  }

  get minhaVez(): boolean {
    const j = this.jogo;
    return !!j && !!this.partida && !this.partida.pausada && j.vez(this.partida.estado).includes(this.meuAssento);
  }

  get temPendentes(): boolean { return this.pendentes.size > 0; }

  /**
   * Manda uma ação ao host. Antes confere com a lógica local: se já se sabe que é
   * inválida, devolve o motivo e nem envia.
   */
  agir(acao: unknown): string | null {
    const p = this.partida, j = this.jogo;
    if (!p || !j) return 'Não há partida em andamento.';
    if (p.pausada) return 'A partida está pausada.';
    const assento = this.meuAssento;
    if (assento < 0) return 'Você não está nesta partida.';
    let r;
    try { r = j.aplicarAcao(p.estado, assento, acao); } catch { return 'Jogada inválida.'; }
    if ('erro' in r) return r.erro;
    const id = this.gerarId();
    this.pendentes.set(id, acao);
    this.mandar({ t: 'acao', id, acao, ...(this.meusAssentos.length > 1 ? { assento } : {}) });
    return null;
  }

  /** Mais um jogador neste aparelho, ou (host) um lugar com o computador no nível dado. */
  convidar(perfil: Perfil, computador?: NivelComputador) { this.mandar({ t: 'convidado', perfil, ...(computador ? { computador } : {}) }); }
  tirarConvidado(membro: number) { this.mandar({ t: 'tirar-convidado', membro }); }

  escolher(jogo: string | null, opcoes?: Record<string, string>) { this.mandar({ t: 'escolher', jogo, opcoes }); }
  iniciar() { this.mandar({ t: 'iniciar' }); }
  encerrarPartida() { this.mandar({ t: 'encerrar-partida' }); }
  desistir() { this.mandar({ t: 'desistir' }); }
  proporEmpate() { this.mandar({ t: 'propor-empate' }); }
  responderEmpate(aceita: boolean) { this.mandar({ t: 'responder-empate', aceita }); }
  remover(membro: number) { this.mandar({ t: 'remover', membro }); }
  /** Host: dá mais uma espera para quem caiu. */
  esperar(membro: number) { this.mandar({ t: 'esperar', membro }); }

  /**
   * O que este aparelho sabe da sala, para virar host se o atual sumir (sucessão). Null se
   * ainda não recebeu nada.
   */
  paraSucessao(): Snapshot | null {
    if (!this.saguao || !this.token) return null;
    return {
      saguao: this.saguao, partida: this.partida, ultimasAcoes: [...this.aplicadas], ranking: this.ranking,
      tokens: this.tokens, removidos: this.removidos,
    };
  }

  /** Volta ao estado salvo no aparelho (app fechado no meio da sala), antes de reconectar. */
  restaurar(s: Snapshot, membro: number, mandato: number) {
    this.membro = membro;
    this.mandato = mandato;
    this.aplicarSnapshot(s);
  }

  /** Quem assume se o host sumir: o primeiro do ranking que não seja o próprio host. */
  get sucessor(): Snapshot['ranking'][number] | null {
    const host = this.saguao?.hostMembro;
    return this.ranking.find((r) => r.membro !== host) ?? null;
  }

  /** Fecha a conexão sem sair da sala (o lugar continua guardado pelo token). */
  desconectar() {
    this.desligarCanal();
    if (this.situacao === 'conectando' || this.situacao === 'conectado') this.situacao = 'desconectado';
    this.avisar();
  }

  sair() {
    this.mandar({ t: 'sair' });
    this.situacao = 'encerrada';
    this.desligarCanal();
    this.avisar();
  }

  // ---------- recebimento ----------

  private receber(texto: string) {
    const m = decodificar<MsgHost>(texto);
    if (!m) return;
    this.ultimoHost = this.relogio.agora();
    if (this.hostAusente) this.hostAusente = false;
    // Buraco na sequência: pede o estado inteiro (o snapshot repõe tudo).
    if (m.seq !== this.seqEntrada + 1 && m.t !== 'snapshot') this.mandar({ t: 'pedir-snapshot' });
    this.seqEntrada = m.seq;
    switch (m.t) {
      case 'boas-vindas':
        this.membro = m.membro;
        this.token = m.token;
        this.mandato = Math.max(this.mandato, m.mandato);
        this.situacao = 'conectado';
        break;
      case 'snapshot': this.aplicarSnapshot(m.snapshot); break;
      case 'saguao':
        this.saguao = m.saguao;
        this.placar = m.saguao.placar;
        this.mandato = Math.max(this.mandato, m.saguao.mandato);
        this.ranking = m.sucessao.ranking;
        this.tokens = m.sucessao.tokens;
        this.removidos = m.sucessao.removidos;
        break;
      case 'iniciar':
        this.partida = m.partida;
        this.ultimaPartida = null;
        this.pendentes.clear();
        this.aplicadas = [];
        break;
      case 'atualizacao': {
        if (m.acaoId) {
          this.pendentes.delete(m.acaoId);
          this.aplicadas.push(m.acaoId);
          if (this.aplicadas.length > 64) this.aplicadas.shift();
        }
        const p = this.partida;
        if (!p || m.versao <= p.versao) break;
        if (m.versao !== p.versao + 1) { this.mandar({ t: 'pedir-snapshot' }); break; }
        this.partida = { ...p, estado: m.estado, versao: m.versao, restanteMs: m.restanteMs, ...(m.assentos ? { assentos: m.assentos } : {}) };
        break;
      }
      case 'empate':
        if (this.partida) this.partida = { ...this.partida, empate: m.proposta, ...(m.recusaEmpate !== undefined ? { recusaEmpate: m.recusaEmpate } : {}) };
        break;
      case 'pausa':
        if (this.partida) this.partida = { ...this.partida, pausada: m.pausada, restanteMs: m.restanteMs };
        break;
      case 'recusada':
        this.pendentes.delete(m.acaoId);
        this.ultimaRecusa = m.motivo;
        break;
      case 'fim-partida':
        if (this.partida) this.ultimaPartida = { partida: this.partida, fim: m.fim };
        this.partida = null;
        this.pendentes.clear();
        this.placar = m.placar;
        break;
      case 'vida':
        if (typeof m.envio === 'number') this.latencia = this.relogio.agora() - m.envio;
        return; // sem avisar a interface a cada sinal
      case 'erro':
        this.erro = { codigo: m.codigo, texto: m.texto };
        // Host ultrapassado (já existe outro, mais novo): não é recusa, é procurar o outro.
        if (m.codigo === 'mandato') { this.desligarCanal(); this.situacao = 'desconectado'; break; }
        if (this.situacao === 'conectando' || ['protocolo', 'codigo', 'cheia', 'removido'].includes(m.codigo)) this.situacao = 'recusado';
        break;
      case 'encerrada':
        this.encerradaPor = m.motivo;
        this.situacao = 'encerrada';
        this.desligarCanal();
        break;
    }
    this.avisar();
  }

  private aplicarSnapshot(s: Snapshot) {
    this.saguao = s.saguao;
    this.placar = s.saguao.placar;
    this.mandato = Math.max(this.mandato, s.saguao.mandato);
    this.ranking = s.ranking;
    this.tokens = s.tokens;
    this.removidos = s.removidos;
    this.aplicadas = [...s.ultimasAcoes];
    const antes = this.partida;
    this.partida = s.partida;
    if (!s.partida || (antes && antes.semente !== s.partida.semente)) { this.pendentes.clear(); return; }
    // Ações que já entraram saem da fila; as outras são reenviadas (o host ignora repetidas).
    for (const id of s.ultimasAcoes) this.pendentes.delete(id);
    for (const [id, acao] of this.pendentes) this.mandar({ t: 'acao', id, acao });
  }

  // ---------- interface ----------

  /** Chamado a cada mudança de estado visível. Devolve a função para parar de ouvir. */
  ouvir(cb: () => void): () => void {
    this.ouvintes.add(cb);
    return () => this.ouvintes.delete(cb);
  }

  private avisar() { for (const cb of this.ouvintes) cb(); }

  private mandar(m: MsgCliente) {
    this.canal?.enviar(codificar(++this.seqSaida, m));
  }
}
