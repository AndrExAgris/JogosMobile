/*
 * Quebra-cabeça de blocos numa grade 9 × 9 dividida em quadrados 3 × 3 (como a do Sudoku).
 * O jogador recebe 3 peças, encaixa as 3 (em qualquer ordem) e recebe outras 3. Completar uma
 * linha, uma coluna ou um quadrado 3 × 3 faz ele sumir e dá pontos; vários de uma vez valem mais,
 * e limpar em jogadas seguidas soma um bônus de sequência. Acaba quando nenhuma peça da mão cabe.
 *
 * As peças saem de um sorteio com a semente da partida e o número da rodada.
 */
import { criarAleatorio } from '@ja/contrato';

export const LADO = 9;
export type Forma = [number, number][];
export interface PecaBloco { forma: Forma; cor: number }
export interface EstadoBlocos {
  /** 0 = vazia; senão, a cor do bloco (1 a 7). */
  grade: number[];
  mao: (PecaBloco | null)[];
  pontos: number;
  rodada: number;
  /** Jogadas seguidas que limparam alguma coisa. */
  sequencia: number;
  semente: string;
}

const BASES: Forma[] = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [1, 0], [2, 0]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 0], [1, 1]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [1, 1]],
  [[1, 0], [2, 0], [0, 1], [1, 1]],
  [[0, 0], [0, 1], [0, 2], [1, 2]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
];

function normalizar(f: Forma): Forma {
  const mx = Math.min(...f.map(([x]) => x)), my = Math.min(...f.map(([, y]) => y));
  return f.map(([x, y]) => [x - mx, y - my] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
/** Todas as rotações e espelhos de cada forma base, sem repetir. */
export const VARIANTES: Forma[][] = BASES.map((b) => {
  const vistas = new Map<string, Forma>();
  let f = b;
  for (let r = 0; r < 4; r++) {
    f = f.map(([x, y]) => [-y, x] as [number, number]);
    for (const g of [f, f.map(([x, y]) => [-x, y] as [number, number])]) {
      const n = normalizar(g);
      vistas.set(JSON.stringify(n), n);
    }
  }
  return [...vistas.values()];
});

function sortearMao(semente: string, rodada: number): PecaBloco[] {
  const a = criarAleatorio(`${semente}:${rodada}`);
  return [0, 1, 2].map(() => {
    const vs = VARIANTES[a.inteiro(VARIANTES.length)];
    return { forma: vs[a.inteiro(vs.length)], cor: 1 + a.inteiro(7) };
  });
}

export function novoBlocos(semente: string): EstadoBlocos {
  return { grade: new Array(LADO * LADO).fill(0), mao: sortearMao(semente, 0), pontos: 0, rodada: 0, sequencia: 0, semente };
}

export function cabe(grade: number[], forma: Forma, x: number, y: number): boolean {
  return forma.every(([dx, dy]) => {
    const cx = x + dx, cy = y + dy;
    return cx >= 0 && cy >= 0 && cx < LADO && cy < LADO && !grade[cy * LADO + cx];
  });
}

/** Grupos (linhas, colunas e quadrados) completos numa grade, como listas de casas. */
export function gruposCompletos(grade: number[]): number[][] {
  const g: number[][] = [];
  for (let k = 0; k < LADO; k++) {
    const linha = Array.from({ length: LADO }, (_, j) => k * LADO + j);
    const coluna = Array.from({ length: LADO }, (_, j) => j * LADO + k);
    const bx = (k % 3) * 3, by = Math.floor(k / 3) * 3;
    const quadrado = Array.from({ length: LADO }, (_, j) => (by + Math.floor(j / 3)) * LADO + bx + (j % 3));
    for (const c of [linha, coluna, quadrado]) if (c.every((i) => grade[i])) g.push(c);
  }
  return g;
}

/** O que aconteceria colocando a peça em (x, y): casas que limpam e quantos grupos. */
export function previa(grade: number[], forma: Forma, x: number, y: number): { limpas: Set<number>; grupos: number } | null {
  if (!cabe(grade, forma, x, y)) return null;
  const g = grade.slice();
  for (const [dx, dy] of forma) g[(y + dy) * LADO + x + dx] = 1;
  const grupos = gruposCompletos(g);
  return { limpas: new Set(grupos.flat()), grupos: grupos.length };
}

export function pontosDaJogada(celulas: number, grupos: number, sequencia: number): number {
  if (!grupos) return celulas;
  return celulas + 18 * grupos + 9 * grupos * (grupos - 1) + 10 * sequencia;
}

/** Coloca a peça `k` da mão em (x, y). Devolve null se não couber. */
export function colocarBloco(e: EstadoBlocos, k: number, x: number, y: number): { estado: EstadoBlocos; limpas: number[]; grupos: number; ganho: number } | null {
  const p = e.mao[k];
  if (!p || !cabe(e.grade, p.forma, x, y)) return null;
  const grade = e.grade.slice();
  for (const [dx, dy] of p.forma) grade[(y + dy) * LADO + x + dx] = p.cor;
  const grupos = gruposCompletos(grade);
  const limpas = [...new Set(grupos.flat())];
  for (const i of limpas) grade[i] = 0;
  const ganho = pontosDaJogada(p.forma.length, grupos.length, e.sequencia);
  let mao = e.mao.map((q, j) => (j === k ? null : q));
  let rodada = e.rodada;
  if (mao.every((q) => !q)) { rodada++; mao = sortearMao(e.semente, rodada); }
  const estado: EstadoBlocos = { ...e, grade, mao, rodada, pontos: e.pontos + ganho, sequencia: grupos.length ? e.sequencia + 1 : 0 };
  return { estado, limpas, grupos: grupos.length, ganho };
}

/** A peça cabe em algum lugar da grade? */
export function cabeEmAlgumLugar(grade: number[], forma: Forma): boolean {
  for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (cabe(grade, forma, x, y)) return true;
  return false;
}

export function acabou(e: EstadoBlocos): boolean {
  return e.mao.every((p) => !p || !cabeEmAlgumLugar(e.grade, p.forma));
}
