import { gravar, ler } from './armazenamento.ts';
import { fontesDoJogo } from './jogos-unidos.ts';

/** Estatísticas de uma variante de um jogo (um nível, um tamanho...). */
interface Estatistica {
  jogadas: number;
  vitorias: number;
  sequenciaAtual: number;
  maiorSequencia: number;
  /** Melhor tempo de vitória, em milissegundos. */
  melhorTempo: number | null;
  /** Maior pontuação, nos jogos com pontos. */
  melhorPontuacao?: number | null;
  /** Nome da variante para a tela de recordes ("Fácil (9×9, 10 minas)"). */
  nome?: string;
}

export type EstatisticasJogo = Record<string, Estatistica>;

export const vazia = (): Estatistica => ({
  jogadas: 0, vitorias: 0, sequenciaAtual: 0, maiorSequencia: 0, melhorTempo: null,
});

export async function lerEstatisticas(jogo: string): Promise<EstatisticasJogo> {
  return (await ler<EstatisticasJogo>('estatisticas', jogo)) ?? {};
}

/** Estatísticas de tudo o que o jogo é hoje: nos jogos unidos, as opções de cada modo com o nome dele. */
export async function lerEstatisticasDoJogo(jogo: string): Promise<EstatisticasJogo> {
  const fontes = fontesDoJogo(jogo);
  if (fontes.length === 1) return lerEstatisticas(fontes[0].id);
  const r: EstatisticasJogo = {};
  for (const f of fontes) {
    for (const [v, e] of Object.entries(await lerEstatisticas(f.id))) r[`${f.id}:${v}`] = { ...e, nome: `${f.nome}: ${e.nome ?? v}` };
  }
  return r;
}

let filaEstatisticas: Promise<unknown> = Promise.resolve();

/**
 * Registra o fim de uma partida. Devolve true se for recorde (de pontos nos jogos com pontuação, senão
 * de tempo). Em fila: dois fins seguidos não leem a mesma versão e um não apaga o outro.
 */
export function registrarPartida(
  jogo: string, variante: string, venceu: boolean, tempo: number, nome?: string, pontuacao?: number,
): Promise<boolean> {
  const tarefa = filaEstatisticas.then(() => gravarPartida(jogo, variante, venceu, tempo, nome, pontuacao));
  filaEstatisticas = tarefa.catch(() => {});
  return tarefa;
}

async function gravarPartida(
  jogo: string, variante: string, venceu: boolean, tempo: number, nome?: string, pontuacao?: number,
): Promise<boolean> {
  const todas = await lerEstatisticas(jogo);
  const e = { ...vazia(), ...todas[variante] };
  if (nome) e.nome = nome;
  e.jogadas++;
  let recordePontos = false;
  if (pontuacao !== undefined) {
    recordePontos = e.melhorPontuacao != null && pontuacao > e.melhorPontuacao;
    if (e.melhorPontuacao == null || pontuacao > e.melhorPontuacao) e.melhorPontuacao = pontuacao;
  }
  let recorde = false;
  if (venceu) {
    e.vitorias++;
    e.sequenciaAtual++;
    e.maiorSequencia = Math.max(e.maiorSequencia, e.sequenciaAtual);
    if (tempo > 0 && (e.melhorTempo === null || tempo < e.melhorTempo)) {
      recorde = e.melhorTempo !== null;
      e.melhorTempo = tempo;
    }
  } else {
    e.sequenciaAtual = 0;
  }
  todas[variante] = e;
  await gravar('estatisticas', jogo, todas);
  return pontuacao !== undefined ? recordePontos : recorde;
}

export function formatarTempo(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const h = Math.floor(m / 60);
  const dois = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${dois(m % 60)}:${dois(s % 60)}` : `${m}:${dois(s % 60)}`;
}

/*
 * Histórico de partidas terminadas (pedido de 13/12/2026): uma linha por partida que chegou ao fim
 * (vitória, derrota ou empate), com o momento do fim, a duração e o resultado. Partida abandonada
 * ou trocada no meio não entra. Fica na mesma loja das estatísticas, na chave `historico:<jogo>`,
 * então entra no exportar, no importar e no apagar progresso sem mudar o formato da cópia.
 */
export interface Registro {
  /** Fim da partida (ms desde 1970, hora do aparelho). */
  t: number;
  /** Duração, em milissegundos (tempo de jogo com o app aberto). */
  d: number;
  /** v = vitória, d = derrota, e = empate. */
  r: 'v' | 'd' | 'e';
}

const MAX_REGISTROS = 5000;
const chaveHistorico = (jogo: string) => `historico:${jogo}`;

export async function lerHistorico(jogo: string): Promise<Registro[]> {
  return (await ler<Registro[]>('estatisticas', chaveHistorico(jogo))) ?? [];
}

/** Histórico de tudo o que o jogo é hoje (nos jogos unidos, o de cada modo, em ordem de data). */
export async function lerHistoricoDoJogo(jogo: string): Promise<Registro[]> {
  const listas = await Promise.all(fontesDoJogo(jogo).map((f) => lerHistorico(f.id)));
  return listas.length === 1 ? listas[0] : listas.flat().sort((a, b) => a.t - b.t);
}

let filaHistorico: Promise<unknown> = Promise.resolve();

/** Acrescenta uma partida terminada ao histórico do jogo (em fila, para dois fins seguidos não se atropelarem). */
export function registrarHistorico(jogo: string, resultado: 'vitoria' | 'derrota' | 'empate', duracao: number): Promise<void> {
  const r: Registro = { t: Date.now(), d: Math.max(0, Math.round(duracao)), r: resultado === 'vitoria' ? 'v' : resultado === 'derrota' ? 'd' : 'e' };
  const tarefa = filaHistorico.then(async () => {
    const lista = await lerHistorico(jogo);
    lista.push(r);
    if (lista.length > MAX_REGISTROS) lista.splice(0, lista.length - MAX_REGISTROS);
    await gravar('estatisticas', chaveHistorico(jogo), lista);
  });
  filaHistorico = tarefa.catch(() => {});
  return tarefa;
}

/** Resumo do histórico para as telas de estatísticas. */
export interface Resumo {
  partidas: number;
  vitorias: number;
  derrotas: number;
  empates: number;
  tempoTotal: number;
  ultima: number | null;
  /** Partidas por hora do dia (0 a 23). */
  porHora: number[];
  /** Partidas por dia da semana (0 = domingo). */
  porDia: number[];
}

export function resumir(lista: Registro[]): Resumo {
  const res: Resumo = { partidas: 0, vitorias: 0, derrotas: 0, empates: 0, tempoTotal: 0, ultima: null, porHora: Array(24).fill(0), porDia: Array(7).fill(0) };
  for (const x of lista) {
    res.partidas++;
    if (x.r === 'v') res.vitorias++; else if (x.r === 'd') res.derrotas++; else res.empates++;
    res.tempoTotal += x.d;
    if (res.ultima === null || x.t > res.ultima) res.ultima = x.t;
    // Conta a partida na hora e no dia em que ela começou.
    const inicio = new Date(x.t - x.d);
    res.porHora[inicio.getHours()]++;
    res.porDia[inicio.getDay()]++;
  }
  return res;
}

/** Vitórias seguidas até a última partida (empate também interrompe). A lista vem em ordem de data. */
export function sequenciaAtual(lista: Registro[]): number {
  let n = 0;
  for (let i = lista.length - 1; i >= 0 && lista[i].r === 'v'; i--) n++;
  return n;
}

/** Duração média das partidas; com `soVitorias`, só das vencidas. Partida sem duração não conta. */
export function duracaoMedia(lista: Registro[], soVitorias = false): number | null {
  const d = lista.filter((x) => x.d > 0 && (!soVitorias || x.r === 'v')).map((x) => x.d);
  return d.length ? d.reduce((t, x) => t + x, 0) / d.length : null;
}

/** Duração longa por extenso curto: "3 h 05 min", "12 min", "40 s". */
export function formatarDuracao(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, '0')} min`;
}

/**
 * Totais de um jogo juntando as duas fontes (15/12/2026): as estatísticas por opção existem desde o começo e o
 * histórico detalhado (hora, dia, duração) só desde a v0.26.0. As partidas de antes valem nos totais, mas não
 * nos gráficos; `semDetalhe` diz quantas são.
 */
interface Totais { partidas: number; vitorias: number; semDetalhe: number }
export function juntarTotais(r: Resumo, est: EstatisticasJogo): Totais {
  const jogadas = Object.values(est).reduce((t, e) => t + (e.jogadas ?? 0), 0);
  const vitorias = Object.values(est).reduce((t, e) => t + (e.vitorias ?? 0), 0);
  const partidas = Math.max(r.partidas, jogadas);
  return { partidas, vitorias: Math.max(r.vitorias, vitorias), semDetalhe: partidas - r.partidas };
}
