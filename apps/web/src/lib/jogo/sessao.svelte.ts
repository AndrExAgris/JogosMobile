/*
 * Sessão de um jogo de uma pessoa: fase (escolha, gerando, jogo), estado com
 * desfazer, relógio, salvamento automático da partida e registro do resultado.
 */
import { Relogio } from './relogio.svelte.ts';
import { apagarPartida, lerPartida, salvarPartida } from './partida.ts';
import { sentirJogada } from '../sensacao.ts';
import { registrarHistorico, registrarPartida } from '../estatisticas.ts';
import { tipoDoJogo, type TipoJogo } from '../tipos-jogo.ts';

type Resultado = 'vitoria' | 'derrota' | 'empate';

interface Salvo<Q, E> {
  quebra: Q;
  estado: E;
  tempo: number;
  variante: string;
  nomeVariante: string;
  historico?: E[];
}

export class Sessao<Q, E> {
  fase = $state<'carregando' | 'retomar' | 'escolha' | 'gerando' | 'jogo'>('carregando');
  quebra = $state<Q | null>(null);
  estado = $state<E | null>(null);
  variante = $state('');
  nomeVariante = $state('');
  terminou = $state<null | Resultado>(null);
  recorde = $state(false);
  /** Pontos no fim da partida (jogos com pontuação). */
  pontosFinais = $state<number | null>(null);
  erro = $state('');
  podeDesfazer = $state(false);
  podeRefazer = $state(false);
  /** Já houve jogada que não entra no desfazer (cartas, dados, perguntas). */
  private mexeu = $state(false);
  /** Há algo a perder se a partida for trocada agora. */
  get emAndamento() { return this.podeDesfazer || (this.mexeu && !this.opcoes.tempoReal); }
  /** Uma janela (ajuda, confirmação) está por cima do jogo: os jogos que correm sozinhos pausam. */
  coberta = $state(false);
  /** A partida atual veio da gravação (os jogos que correm sozinhos voltam pausados). */
  retomada = false;
  relogio = new Relogio();
  /** Resultado, pontos ou tempo (ver lib/tipos-jogo.ts). */
  get tipo(): TipoJogo { return tipoDoJogo(this.id); }
  get jogo(): string { return this.id; }
  private historico: E[] = [];
  private futuro: E[] = [];
  /** Partida guardada, esperando a pessoa escolher entre continuar e começar outra. */
  pendente = $state<{ nomeVariante: string; tempo: number } | null>(null);
  private salvo: Salvo<Q, E> | null = null;
  /** Jogo anterior que ficou sem terminar (com `guardarUltimo`): dá para voltar a ele na escolha. */
  ultimo = $state<{ nomeVariante: string; tempo: number } | null>(null);
  /** Fim marcado com `terminarEm`, à espera do prazo. */
  /** Conta as partidas começadas: o recorde de uma partida antiga não marca a nova. */
  private partida = 0;
  private fimAgendado: { relogio: ReturnType<typeof setTimeout>; resultado: Resultado } | null = null;

  constructor(private id: string, private opcoes: {
    /** Jogo que corre sozinho (Cobrinha, Despenca, Quebra-Tijolos): `mudar` só guarda, não é jogada. */
    tempoReal?: boolean;
    /** Sem o som curto de cada jogada (o jogo tem os próprios sons). */
    semSom?: boolean;
    semRelogio?: boolean; semEstatisticas?: boolean; pontuacao?: (e: E) => number | undefined; guardarUltimo?: boolean; venceu?: (q: Q, e: E) => boolean;
    /** Ao desfazer e refazer, junta o estado que volta com o atual (ex.: vidas perdidas não voltam). */
    manter?: (atual: E, volta: E) => E;
    /**
     * Resultado de um estado que já acabou (ou null). Nos jogos que terminam com `terminarEm`, a partida
     * salva nesse meio-tempo (app fechado ou no fundo) termina ao ser retomada, em vez de ficar parada.
     */
    fim?: (q: Q, e: E) => Resultado | null; } = {}) {
    document.addEventListener('visibilitychange', this.aoEsconder);
  }

  /**
   * Com a opção `venceu`, confere a vitória a cada mudança de estado (inclusive desfazer, refazer e
   * ao retomar), não só na jogada: assim nenhuma solução válida fica sem terminar o jogo.
   */
  private conferir() {
    if (this.terminou || this.fase !== 'jogo' || !this.quebra || !this.estado || !this.opcoes.venceu) return;
    if (this.opcoes.venceu(this.quebra, this.estado)) void this.terminar('vitoria');
  }

  /** Termina daqui a `ms` (tempo para ver a última jogada). Sair ou começar outra antes disso termina na hora. */
  terminarEm(resultado: Resultado, ms: number) {
    if (this.fimAgendado) clearTimeout(this.fimAgendado.relogio);
    const relogio = setTimeout(() => {
      this.fimAgendado = null;
      void this.terminar(resultado);
    }, ms);
    this.fimAgendado = { relogio, resultado };
  }

  /** Antecipa o fim agendado: a partida já tinha acabado. */
  private concluirAgendado() {
    const f = this.fimAgendado;
    if (!f) return;
    clearTimeout(f.relogio);
    this.fimAgendado = null;
    void this.terminar(f.resultado);
  }

  /** O jogo guarda a partida sem terminar como "jogo anterior" ao começar outra. */
  get guardaUltimo() { return !!this.opcoes.guardarUltimo; }
  private get chaveUltimo() { return `${this.id}-ultimo`; }

  async carregar(): Promise<boolean> {
    if (this.opcoes.guardarUltimo) {
      const u = await lerPartida<Salvo<Q, E>>(this.chaveUltimo);
      this.ultimo = u ? { nomeVariante: u.nomeVariante, tempo: u.tempo } : null;
    }
    const s = await lerPartida<Salvo<Q, E>>(this.id);
    if (s) {
      this.salvo = s;
      this.pendente = { nomeVariante: s.nomeVariante, tempo: s.tempo };
      this.fase = 'retomar';
      return true;
    }
    this.fase = 'escolha';
    return false;
  }

  /** Volta ao jogo anterior guardado (ele vira a partida atual). */
  async continuarUltimo() {
    const u = await lerPartida<Salvo<Q, E>>(this.chaveUltimo);
    await apagarPartida(this.chaveUltimo);
    this.ultimo = null;
    if (!u) return;
    this.salvo = u;
    this.continuar();
    void this.salvar();
  }

  /** Continua a partida guardada. */
  continuar() {
    const s = this.salvo;
    if (!s) return;
    this.salvo = null;
    this.pendente = null;
    this.quebra = s.quebra;
    this.estado = s.estado;
    this.variante = s.variante;
    this.nomeVariante = s.nomeVariante;
    this.historico = s.historico ?? [];
    this.futuro = [];
    this.podeDesfazer = this.historico.length > 0;
    this.podeRefazer = false;
    this.mexeu = true;
    this.retomada = true;
    this.terminou = null;
    this.pontosFinais = null;
    this.recorde = false;
    this.partida++;
    this.relogio.zerar(s.tempo);
    this.relogio.iniciar();
    this.fase = 'jogo';
    const fim = this.opcoes.fim?.(s.quebra, s.estado);
    if (fim) void this.terminar(fim);
    else this.conferir();
  }

  /** Gera (talvez no Web Worker) e começa a partida. */
  async comecar(variante: string, nomeVariante: string, gerar: () => Promise<{ quebra: Q; estado: E }> | { quebra: Q; estado: E }) {
    this.concluirAgendado();
    this.fase = 'gerando';
    this.erro = '';
    try {
      const { quebra, estado } = await gerar();
      this.quebra = quebra;
      this.estado = estado;
      this.variante = variante;
      this.nomeVariante = nomeVariante;
      this.historico = [];
      this.futuro = [];
      this.podeDesfazer = false;
      this.podeRefazer = false;
      this.mexeu = false;
      this.retomada = false;
      this.terminou = null;
      this.pontosFinais = null;
      this.recorde = false;
      this.partida++;
      this.relogio.zerar();
      this.relogio.iniciar();
      this.fase = 'jogo';
      void this.salvar();
    } catch (e) {
      this.erro = (e as Error).message;
      this.fase = 'escolha';
    }
  }

  /** Troca o estado guardando o anterior para desfazer. */
  mudar(novo: E, guardar = true) {
    if (this.terminou || !this.estado) return;
    if (guardar) {
      this.historico.push($state.snapshot(this.estado) as E);
      if (this.historico.length > 300) this.historico.shift();
      this.podeDesfazer = true;
      this.futuro = [];
      this.podeRefazer = false;
    } else this.mexeu = true;
    this.estado = novo;
    if (!this.opcoes.tempoReal && !this.opcoes.semSom) sentirJogada();
    this.salvarLogo();
    this.conferir();
  }

  desfazer() {
    const anterior = this.historico.pop();
    if (anterior === undefined || this.terminou) return;
    const atual = this.estado ? ($state.snapshot(this.estado) as E) : null;
    if (atual) this.futuro.push(atual);
    this.estado = atual && this.opcoes.manter ? this.opcoes.manter(atual, anterior) : anterior;
    this.podeDesfazer = this.historico.length > 0;
    this.podeRefazer = this.futuro.length > 0;
    this.salvarLogo();
    this.conferir();
  }

  refazer() {
    const proximo = this.futuro.pop();
    if (proximo === undefined || this.terminou) return;
    const atual = this.estado ? ($state.snapshot(this.estado) as E) : null;
    if (atual) this.historico.push(atual);
    this.estado = atual && this.opcoes.manter ? this.opcoes.manter(atual, proximo) : proximo;
    this.podeDesfazer = true;
    this.podeRefazer = this.futuro.length > 0;
    this.salvarLogo();
    this.conferir();
  }

  async terminar(resultado: Resultado) {
    if (this.terminou) return;
    if (this.fimAgendado) { clearTimeout(this.fimAgendado.relogio); this.fimAgendado = null; }
    this.terminou = resultado;
    this.relogio.parar();
    // Tudo lido antes de esperar o banco: uma partida nova pode começar nesse meio-tempo.
    const { variante, nomeVariante, partida } = this;
    const ms = this.relogio.ms;
    const pontos = this.opcoes.pontuacao && this.estado ? this.opcoes.pontuacao(this.estado) : undefined;
    this.pontosFinais = pontos ?? null;
    await apagarPartida(this.id);
    // O relógio corre mesmo nos jogos sem relógio à vista: é a duração do histórico.
    void registrarHistorico(this.id, resultado, ms).catch(() => {});
    if (this.opcoes.semEstatisticas) return;
    // Jogos de tempo: desistir não é derrota, só a partida concluída conta (22/12/2026).
    if (this.tipo === 'tempo' && resultado !== 'vitoria') return;
    const recorde = await registrarPartida(this.id, variante, resultado === 'vitoria', this.opcoes.semRelogio ? 0 : ms, nomeVariante, pontos);
    if (partida === this.partida) this.recorde = recorde;
  }

  nova() {
    this.concluirAgendado();
    // A partida sem terminar vira o "jogo anterior" (e o anterior a ela é descartado).
    if (this.opcoes.guardarUltimo && !this.terminou) {
      const atual = this.salvo ?? this.retrato();
      if (atual) {
        this.ultimo = { nomeVariante: atual.nomeVariante, tempo: atual.tempo };
        void salvarPartida(this.chaveUltimo, atual);
      }
    }
    this.salvo = null;
    this.pendente = null;
    this.relogio.zerar();
    this.quebra = null;
    this.estado = null;
    this.terminou = null;
    this.pontosFinais = null;
    void apagarPartida(this.id);
    this.fase = 'escolha';
  }

  private retrato(): Salvo<Q, E> | null {
    if (!this.quebra || !this.estado || this.fase !== 'jogo') return null;
    return {
      quebra: $state.snapshot(this.quebra) as Q,
      estado: $state.snapshot(this.estado) as E,
      tempo: this.relogio.ms,
      variante: this.variante,
      nomeVariante: this.nomeVariante,
      historico: this.historico.slice(-60),
    };
  }

  /**
   * Guarda daqui a pouco: copiar a partida com o histórico custa alguns milissegundos, e fazer isso dentro
   * da jogada atrasava a tela. Jogadas seguidas viram uma gravação só; sair ou ir para o fundo grava na hora.
   */
  private espera: ReturnType<typeof setTimeout> | null = null;
  private salvarLogo() {
    if (this.espera) return;
    this.espera = setTimeout(() => { void this.salvar(); }, 300);
  }

  salvar() {
    if (this.espera) { clearTimeout(this.espera); this.espera = null; }
    if (this.terminou) return;
    const r = this.retrato();
    if (!r) return;
    return salvarPartida<Salvo<Q, E>>(this.id, r);
  }

  destruir() {
    this.concluirAgendado();
    this.relogio.parar();
    void this.salvar();
    this.relogio.destruir();
    document.removeEventListener('visibilitychange', this.aoEsconder);
  }

  private aoEsconder = () => {
    if (document.visibilityState === 'hidden') void this.salvar();
  };
}
