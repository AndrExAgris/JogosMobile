/*
 * Sessão de um jogo de uma pessoa: fase (escolha, gerando, jogo), estado com
 * desfazer, relógio, salvamento automático da partida e registro do resultado.
 */
import { Relogio } from './relogio.svelte.ts';
import { apagarPartida, lerPartida, salvarPartida, vibrar } from './partida.ts';
import { registrarHistorico, registrarPartida } from '../estatisticas.ts';
import { tipoDoJogo, type TipoJogo } from '../tipos-jogo.ts';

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
  terminou = $state<null | 'vitoria' | 'derrota' | 'empate'>(null);
  recorde = $state(false);
  /** Pontos no fim da partida (jogos com pontuação). */
  pontosFinais = $state<number | null>(null);
  erro = $state('');
  podeDesfazer = $state(false);
  podeRefazer = $state(false);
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

  constructor(private id: string, private opcoes: { semRelogio?: boolean; semEstatisticas?: boolean; pontuacao?: (e: E) => number | undefined; guardarUltimo?: boolean; venceu?: (q: Q, e: E) => boolean;
    /** Ao desfazer e refazer, junta o estado que volta com o atual (ex.: vidas perdidas não voltam). */
    manter?: (atual: E, volta: E) => E; } = {}) {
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
    this.terminou = null;
    this.pontosFinais = null;
    this.relogio.zerar(s.tempo);
    this.relogio.iniciar();
    this.fase = 'jogo';
    this.conferir();
  }

  /** Gera (talvez no Web Worker) e começa a partida. */
  async comecar(variante: string, nomeVariante: string, gerar: () => Promise<{ quebra: Q; estado: E }> | { quebra: Q; estado: E }) {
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
      this.terminou = null;
    this.pontosFinais = null;
      this.recorde = false;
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
    }
    this.estado = novo;
    void this.salvar();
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
    void this.salvar();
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
    void this.salvar();
    this.conferir();
  }

  async terminar(resultado: 'vitoria' | 'derrota' | 'empate') {
    if (this.terminou) return;
    this.terminou = resultado;
    this.relogio.parar();
    vibrar(resultado === 'vitoria' ? [30, 60, 30] : 200);
    await apagarPartida(this.id);
    // O relógio corre mesmo nos jogos sem relógio à vista: é a duração do histórico.
    void registrarHistorico(this.id, resultado, this.relogio.ms).catch(() => {});
    const pontos = this.opcoes.pontuacao && this.estado ? this.opcoes.pontuacao(this.estado) : undefined;
    this.pontosFinais = pontos ?? null;
    if (this.opcoes.semEstatisticas) return;
    // Jogos de tempo: desistir não é derrota, só a partida concluída conta (22/12/2026).
    if (this.tipo === 'tempo' && resultado !== 'vitoria') return;
    this.recorde = await registrarPartida(this.id, this.variante, resultado === 'vitoria', this.opcoes.semRelogio ? 0 : this.relogio.ms, this.nomeVariante, pontos);
  }

  nova() {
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

  salvar() {
    if (this.terminou) return;
    const r = this.retrato();
    if (!r) return;
    return salvarPartida<Salvo<Q, E>>(this.id, r);
  }

  destruir() {
    this.relogio.parar();
    void this.salvar();
    this.relogio.destruir();
    document.removeEventListener('visibilitychange', this.aoEsconder);
  }

  private aoEsconder = () => {
    if (document.visibilityState === 'hidden') void this.salvar();
  };
}
