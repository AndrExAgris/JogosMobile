/*
 * 15 deslizante: peças numeradas numa grade n × n com um vazio (0). Resolvido: os números em ordem, com o
 * vazio na última casa. Metade dos embaralhamentos possíveis não tem solução: com o vazio na última casa,
 * só têm os de permutação par (troca de duas peças a mais inverte a paridade).
 */
import { criarAleatorio } from '@ja/contrato';

export type Grade = number[];

export const resolvida = (g: Grade): boolean => g.every((v, i) => v === (i + 1) % g.length);
export const lado = (g: Grade): number => Math.round(Math.sqrt(g.length));

/** Tem solução? Vale com o vazio em qualquer casa. */
export function temSolucao(g: Grade): boolean {
  const n = lado(g);
  let inversoes = 0;
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (g[i] && g[j] && g[i] > g[j]) inversoes++;
  if (n % 2) return inversoes % 2 === 0;
  // Lado par: a linha do vazio, contada de baixo, também muda a paridade.
  const deBaixo = n - Math.floor(g.indexOf(0) / n);
  return (inversoes + deBaixo) % 2 === 1;
}

/** Soma das distâncias de cada peça até o lugar dela: o mínimo de jogadas que faltam. */
export function distancia(g: Grade): number {
  const n = lado(g);
  return g.reduce((t, v, i) => t + (v ? Math.abs(Math.floor((v - 1) / n) - Math.floor(i / n)) + Math.abs(((v - 1) % n) - (i % n)) : 0), 0);
}

export function gerarDeslizante(n: number, semente: string): Grade {
  const rnd = criarAleatorio(semente);
  for (;;) {
    const g = [...rnd.embaralhar(Array.from({ length: n * n - 1 }, (_, i) => i + 1)), 0];
    if (!temSolucao(g)) [g[0], g[1]] = [g[1], g[0]];
    // Nunca um tabuleiro quase pronto.
    if (distancia(g) >= n * n) return g;
  }
}

/** Empurra a peça da casa `i` (e as que estão entre ela e o vazio) na direção do vazio. Null se não estão alinhadas. */
export function empurrar(g: Grade, i: number): Grade | null {
  const n = lado(g), z = g.indexOf(0);
  if (i === z || i < 0 || i >= g.length) return null;
  const mesmaLinha = Math.floor(i / n) === Math.floor(z / n);
  if (!mesmaLinha && i % n !== z % n) return null;
  const passo = mesmaLinha ? Math.sign(i - z) : n * Math.sign(i - z);
  const novo = [...g];
  for (let k = z; k !== i; k += passo) novo[k] = g[k + passo];
  novo[i] = 0;
  return novo;
}

/** Casa da peça que anda na direção pedida (dx, dy), ou −1. */
export function pecaPara(g: Grade, dx: number, dy: number): number {
  const n = lado(g), z = g.indexOf(0);
  const x = (z % n) - dx, y = Math.floor(z / n) - dy;
  return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x;
}
