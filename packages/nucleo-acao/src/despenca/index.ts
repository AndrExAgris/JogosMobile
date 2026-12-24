/*
 * Despenca (14/12/2026, categoria Arcade): peças de quatro quadrados caem num poço; linhas completas
 * somem. Nome e visual próprios (o nome do jogo original é marca registrada): poço de 10 × 19, cores do
 * app. Sempre o mesmo jogo, sem fases nem desbloqueios; a queda acelera a cada 10 linhas, que é o desafio
 * do gênero.
 *
 * Regras: sorteio por saco de 7 (cada peça sai uma vez a cada 7), giro com os chutes de parede usuais
 * (as peças desviam da parede ao girar), peça fantasma, guardar uma peça (uma troca por peça), três
 * próximas à vista, atraso de 500 ms para travar (mover ou girar renova, até 15 vezes).
 * Pontos: 1, 2, 3 e 4 linhas = 100, 300, 500 e 800 × (velocidade + 1); descer 1 por casa; cair direto 2.
 *
 * O estado é mutável (a interface chama a cada quadro); tempos em ms.
 */
import type { Aleatorio } from '@ja/contrato';

export const COLUNAS = 10;
export const LINHAS = 19;
/** Linhas escondidas acima do poço, onde as peças nascem. */
const ESCONDIDAS = 2;
const TOTAL = LINHAS + ESCONDIDAS;

export type Tipo = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export const TIPOS: Tipo[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

/** Formas no estado 0, em células [coluna, linha] de uma caixa (linha cresce para baixo). */
const FORMAS: Record<Tipo, [number, number][]> = {
  I: [[0, 1], [1, 1], [2, 1], [3, 1]],
  O: [[1, 0], [2, 0], [1, 1], [2, 1]],
  T: [[1, 0], [0, 1], [1, 1], [2, 1]],
  S: [[1, 0], [2, 0], [0, 1], [1, 1]],
  Z: [[0, 0], [1, 0], [1, 1], [2, 1]],
  J: [[0, 0], [0, 1], [1, 1], [2, 1]],
  L: [[2, 0], [0, 1], [1, 1], [2, 1]],
};
const CAIXA: Record<Tipo, number> = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 };

/** Células da peça na rotação r (0 a 3, sentido horário). */
export function celulas(tipo: Tipo, r: number): [number, number][] {
  const n = CAIXA[tipo];
  let c = FORMAS[tipo];
  if (tipo === 'O') return c;
  for (let k = 0; k < ((r % 4) + 4) % 4; k++) c = c.map(([x, y]) => [n - 1 - y, x]);
  return c;
}

/** Chutes de parede (deslocamentos a testar ao girar), por transição de/para; y para cima é negativo aqui. */
const CHUTES_JLSTZ: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]], '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};
const CHUTES_I: Record<string, [number, number][]> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]], '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]], '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]], '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]], '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

export interface Peca { tipo: Tipo; r: number; x: number; y: number }

export interface EstadoDespenca {
  /** Poço com as linhas escondidas no alto: TOTAL × COLUNAS, 0 = vazio, 1 a 7 = tipo (índice + 1). */
  poco: number[];
  peca: Peca | null;
  proximas: Tipo[];
  saco: Tipo[];
  guardada: Tipo | null;
  /** Já trocou nesta peça. */
  trocou: boolean;
  linhas: number;
  pontos: number;
  /** Acumulado para a próxima descida e para travar. */
  tempoQueda: number;
  tempoTrava: number;
  /** Encostou no chão e quantas vezes o travamento foi renovado. */
  noChao: boolean;
  renovacoes: number;
  fim: boolean;
  /** Linhas visíveis que a última trava fechou, na posição de antes de sumirem (só para o efeito na tela). */
  limpas?: number[];
}

export type EventoDespenca = 'travou' | 'linha' | 'quatro' | 'fim' | 'girou' | 'moveu' | 'guardou';

export const velocidadeAtual = (e: Pick<EstadoDespenca, 'linhas'>) => Math.floor(e.linhas / 10);
/** Tempo de uma descida, em ms: 800 no começo, cai até 50. */
const intervaloQueda = (e: Pick<EstadoDespenca, 'linhas'>) => Math.max(50, Math.round(800 * Math.pow(0.82, velocidadeAtual(e))));
const TRAVA_MS = 500;
const MAX_RENOVACOES = 15;

const indice = (x: number, y: number) => y * COLUNAS + x;
/** Peça cabe nesta posição. */
export function cabe(e: EstadoDespenca, p: Peca): boolean {
  for (const [cx, cy] of celulas(p.tipo, p.r)) {
    const x = p.x + cx, y = p.y + cy;
    if (x < 0 || x >= COLUNAS || y >= TOTAL) return false;
    if (y >= 0 && e.poco[indice(x, y)]) return false;
  }
  return true;
}

function reabastecer(e: EstadoDespenca, a: Aleatorio) {
  while (e.proximas.length < 4) {
    if (!e.saco.length) e.saco = a.embaralhar([...TIPOS]);
    e.proximas.push(e.saco.shift()!);
  }
}

function nascer(e: EstadoDespenca, tipo: Tipo): boolean {
  const p: Peca = { tipo, r: 0, x: tipo === 'O' ? 3 : 3, y: tipo === 'I' ? 0 : 0 };
  e.peca = p;
  e.tempoQueda = 0;
  e.tempoTrava = 0;
  e.noChao = false;
  e.renovacoes = 0;
  if (!cabe(e, p)) { e.fim = true; return false; }
  // Desce uma linha já ao nascer, se der (aparece logo no poço).
  if (cabe(e, { ...p, y: p.y + 1 })) p.y++;
  return true;
}

export function novoDespenca(a: Aleatorio): EstadoDespenca {
  const e: EstadoDespenca = {
    poco: new Array(TOTAL * COLUNAS).fill(0), peca: null, proximas: [], saco: [], guardada: null, trocou: false,
    linhas: 0, pontos: 0, tempoQueda: 0, tempoTrava: 0, noChao: false, renovacoes: 0, fim: false,
  };
  reabastecer(e, a);
  nascer(e, e.proximas.shift()!);
  reabastecer(e, a);
  return e;
}

function renovarTrava(e: EstadoDespenca) {
  if (!e.peca) return;
  const noChao = !cabe(e, { ...e.peca, y: e.peca.y + 1 });
  if (noChao && e.noChao && e.renovacoes < MAX_RENOVACOES) { e.tempoTrava = 0; e.renovacoes++; }
  e.noChao = noChao;
}

export function mover(e: EstadoDespenca, dx: number): boolean {
  if (e.fim || !e.peca) return false;
  const n = { ...e.peca, x: e.peca.x + dx };
  if (!cabe(e, n)) return false;
  e.peca = n;
  renovarTrava(e);
  return true;
}

/** Gira (1 = horário, -1 = anti-horário), tentando os chutes de parede. */
export function girar(e: EstadoDespenca, dir: 1 | -1): boolean {
  if (e.fim || !e.peca) return false;
  const p = e.peca;
  if (p.tipo === 'O') return false;
  const r2 = (p.r + dir + 4) % 4;
  const chutes = (p.tipo === 'I' ? CHUTES_I : CHUTES_JLSTZ)[`${p.r}>${r2}`];
  for (const [dx, dy] of chutes) {
    // As tabelas usam y para cima positivo.
    const n = { ...p, r: r2, x: p.x + dx, y: p.y - dy };
    if (cabe(e, n)) { e.peca = n; renovarTrava(e); return true; }
  }
  return false;
}

/** Linha em que a peça pararia (para a fantasma e a queda direta). */
export function fantasma(e: EstadoDespenca): Peca | null {
  if (!e.peca) return null;
  let p = e.peca;
  while (cabe(e, { ...p, y: p.y + 1 })) p = { ...p, y: p.y + 1 };
  return p;
}

function travar(e: EstadoDespenca, a: Aleatorio): EventoDespenca[] {
  const p = e.peca!;
  const ev: EventoDespenca[] = ['travou'];
  let acimaDoPoco = true;
  for (const [cx, cy] of celulas(p.tipo, p.r)) {
    const y = p.y + cy;
    if (y >= 0) e.poco[indice(p.x + cx, y)] = TIPOS.indexOf(p.tipo) + 1;
    if (y >= ESCONDIDAS) acimaDoPoco = false;
  }
  // Linhas completas.
  let n = 0;
  e.limpas = [];
  for (let y = TOTAL - 1; y >= 0; y--) {
    let cheia = true;
    for (let x = 0; x < COLUNAS; x++) if (!e.poco[indice(x, y)]) { cheia = false; break; }
    if (cheia) {
      e.limpas.push(y - n - ESCONDIDAS);
      e.poco.splice(y * COLUNAS, COLUNAS);
      e.poco.unshift(...new Array(COLUNAS).fill(0));
      n++;
      y++;
    }
  }
  if (n) {
    e.pontos += [0, 100, 300, 500, 800][n] * (velocidadeAtual(e) + 1);
    e.linhas += n;
    ev.push(n === 4 ? 'quatro' : 'linha');
  }
  e.trocou = false;
  // Travou toda acima do poço: fim (a pilha passou do topo).
  if (acimaDoPoco && !n) { e.fim = true; e.peca = null; ev.push('fim'); return ev; }
  nascer(e, e.proximas.shift()!);
  reabastecer(e, a);
  if (e.fim) ev.push('fim');
  return ev;
}

/** Desce uma casa (descida rápida pelo jogador): 1 ponto. Encostado no chão, não faz nada. */
export function descer(e: EstadoDespenca): boolean {
  if (e.fim || !e.peca) return false;
  const n = { ...e.peca, y: e.peca.y + 1 };
  if (!cabe(e, n)) return false;
  e.peca = n;
  e.pontos += 1;
  e.tempoQueda = 0;
  renovarTrava(e);
  return true;
}

/** Cai direto e trava: 2 pontos por casa. */
export function cairDireto(e: EstadoDespenca, a: Aleatorio): EventoDespenca[] {
  if (e.fim || !e.peca) return [];
  const f = fantasma(e)!;
  e.pontos += 2 * (f.y - e.peca.y);
  e.peca = f;
  return travar(e, a);
}

/** Guarda a peça atual (ou troca com a guardada). Uma vez por peça. */
export function guardar(e: EstadoDespenca, a: Aleatorio): boolean {
  if (e.fim || !e.peca || e.trocou) return false;
  const atual = e.peca.tipo;
  const vem = e.guardada ?? e.proximas.shift()!;
  e.guardada = atual;
  reabastecer(e, a);
  nascer(e, vem);
  e.trocou = true;
  return true;
}

/** Avança o tempo: gravidade e travamento. */
export function avancar(e: EstadoDespenca, dt: number, a: Aleatorio): EventoDespenca[] {
  if (e.fim || !e.peca) return [];
  const p = e.peca;
  const noChao = !cabe(e, { ...p, y: p.y + 1 });
  e.noChao = noChao;
  if (noChao) {
    e.tempoTrava += dt;
    if (e.tempoTrava >= TRAVA_MS) return travar(e, a);
    return [];
  }
  e.tempoTrava = 0;
  e.tempoQueda += dt;
  const iv = intervaloQueda(e);
  while (e.tempoQueda >= iv && e.peca && cabe(e, { ...e.peca, y: e.peca.y + 1 })) {
    e.tempoQueda -= iv;
    e.peca = { ...e.peca, y: e.peca.y + 1 };
  }
  if (e.tempoQueda >= iv) e.tempoQueda = 0;
  return [];
}

/** Valor da casa visível (x, y), com y de 0 a LINHAS - 1. */
export const casa = (e: EstadoDespenca, x: number, y: number) => e.poco[indice(x, y + ESCONDIDAS)];
export const ALTURA_ESCONDIDA = ESCONDIDAS;
