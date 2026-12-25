/*
 * Três tipos de jogo para as estatísticas e o fim de partida (pedido de 22/12/2026):
 * - resultado: vitória e derrota (contra o computador, a dois, e os quebra-cabeças em que dá para perder,
 *   como o Campo Minado e o Sudoku com vidas). Continua como antes.
 * - pontos: não tem vitória nem derrota, conta até onde a pessoa chega. Estatísticas: partidas e melhor
 *   pontuação; no fim, "Você fez X pontos".
 * - tempo: o que conta é a rapidez para concluir. Desistir ou começar outro não é derrota. Estatísticas:
 *   partidas concluídas (só as terminadas) e melhor tempo; no fim, "Concluído".
 * Os dados salvos não mudam de formato: cada tipo só lê o que faz sentido para ele.
 */
import type { EstatisticasJogo, Resumo } from './estatisticas.ts';

export type TipoJogo = 'resultado' | 'pontos' | 'tempo';

export const JOGOS_PONTOS = [
  '2048', 'blocos', 'cobrinha', 'despenca', 'tijolos', 'sequencia', 'perguntas', 'milhao', 'linha-tempo',
  'capitais', 'descobre-bandeiras', 'vinte-e-um', 'general', 'quem',
] as const;

export const JOGOS_TEMPO = [
  'nonograma', 'charada', 'akari', 'tendas', 'pontes', 'rainhas', 'ligue', 'luzes', 'slitherlink', 'sumplete',
  'conta', 'separe', 'rush', 'deslizante', 'hanoi', 'desembaraco', 'roda', 'cruzadas', 'escada', 'caca', 'grade-paises',
  'paciencia', 'spider', 'freecell', 'mahjong-paciencia',
] as const;

const PONTOS = new Set<string>(JOGOS_PONTOS);
const TEMPO = new Set<string>(JOGOS_TEMPO);

export function tipoDoJogo(id: string): TipoJogo {
  return PONTOS.has(id) ? 'pontos' : TEMPO.has(id) ? 'tempo' : 'resultado';
}

const milhar = (n: number) => n.toLocaleString('pt-BR');
/** O Milhão guarda o prêmio em mil reais. */
const reais = (mil: number) => (mil >= 1000 ? 'R$ 1 milhão' : `R$ ${milhar(Math.round(mil * 1000))}`);

/** Pontuação com a unidade do jogo ("1.250 pts", "R$ 50.000", "120 fichas"). */
export function formatarPontos(id: string, n: number): string {
  if (id === 'milhao') return reais(n);
  if (id === 'vinte-e-um') return `${milhar(n)} ${n === 1 ? 'ficha' : 'fichas'}`;
  return `${milhar(n)} pts`;
}

/** Frase do fim de partida nos jogos de pontos. */
export function fraseDosPontos(id: string, n: number): string {
  if (id === 'milhao') return n > 0 ? `Você ganhou ${reais(n)}` : 'Você não ganhou nada';
  if (id === 'vinte-e-um') return `Você ficou com ${milhar(n)} ${n === 1 ? 'ficha' : 'fichas'}`;
  return `Você fez ${milhar(n)} ${n === 1 ? 'ponto' : 'pontos'}`;
}

/** Números de um jogo, já do jeito do tipo dele. */
interface NumerosJogo {
  tipo: TipoJogo;
  /** Partidas que contam: todas (resultado, pontos) ou só as concluídas (tempo). */
  partidas: number;
  /** Só em resultado. */
  vitorias: number;
  derrotas: number;
  empates: number;
  /** Melhor pontuação entre todas as opções (pontos). */
  melhorPontos: number | null;
  /** Melhor tempo entre todas as opções (tempo e resultado). */
  melhorTempo: number | null;
  /** Partidas de antes do histórico detalhado (contam nos totais, não nos gráficos). */
  semDetalhe: number;
}

export function numerosDoJogo(id: string, r: Resumo, est: EstatisticasJogo): NumerosJogo {
  const tipo = tipoDoJogo(id);
  const lista = Object.values(est);
  const soma = (f: (e: EstatisticasJogo[string]) => number) => lista.reduce((t, e) => t + (f(e) ?? 0), 0);
  const jogadas = soma((e) => e.jogadas);
  const vitoriasEst = soma((e) => e.vitorias);
  const tempos = lista.map((e) => e.melhorTempo).filter((t): t is number => t != null && t > 0);
  const pontos = lista.map((e) => e.melhorPontuacao).filter((p): p is number => p != null);
  const melhorTempo = tempos.length ? Math.min(...tempos) : null;
  if (tipo === 'tempo') {
    // Só as concluídas: nesses jogos a única partida que termina "de verdade" é a vitória.
    const partidas = Math.max(r.vitorias, vitoriasEst);
    return { tipo, partidas, vitorias: 0, derrotas: 0, empates: 0, melhorPontos: null, melhorTempo, semDetalhe: partidas - r.vitorias };
  }
  const partidas = Math.max(r.partidas, jogadas);
  if (tipo === 'pontos') {
    return { tipo, partidas, vitorias: 0, derrotas: 0, empates: 0, melhorPontos: pontos.length ? Math.max(...pontos) : null, melhorTempo: null, semDetalhe: partidas - r.partidas };
  }
  return {
    tipo, partidas, vitorias: Math.max(r.vitorias, vitoriasEst), derrotas: r.derrotas, empates: r.empates,
    melhorPontos: null, melhorTempo, semDetalhe: partidas - r.partidas,
  };
}
