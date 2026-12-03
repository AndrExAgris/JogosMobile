/*
 * Mahjong Paciência: retire pares de peças iguais que estejam livres (nada por cima e um dos
 * lados, esquerdo ou direito, desimpedido). Estações combinam entre si, e flores também.
 * O gerador garante solução: sorteia uma ordem de retirada (sempre dois livres por vez) e só
 * depois põe as peças, par a par, nessa ordem.
 *
 * Peças (tipo 0 a 41, na ordem dos arquivos do conjunto): 0-2 dragões (branco, verde, vermelho),
 * 3-6 ventos (leste, sul, oeste, norte), 7-15 caracteres 1-9, 16-24 círculos 1-9,
 * 25-33 bambus 1-9, 34-37 estações, 38-41 flores.
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';

/** Posição em meias peças: cada peça ocupa 2 × 2; z é a camada. */
export interface Posicao { x: number; y: number; z: number }
export interface Formacao { id: string; nome: string; posicoes: Posicao[] }

/** Camadas: linhas de 'X' a partir do deslocamento (dx, dy), em meias peças. */
function montar(id: string, nome: string, camadas: { dx: number; dy: number; linhas: string[] }[]): Formacao {
  const posicoes: Posicao[] = [];
  camadas.forEach((c, z) => c.linhas.forEach((l, r) => [...l].forEach((ch, k) => ch === 'X' && posicoes.push({ x: c.dx + 2 * k, y: c.dy + 2 * r, z }))));
  return { id, nome, posicoes };
}

export const FORMACOES: Formacao[] = [
  montar('piramide', 'Pirâmide', [
    { dx: 0, dy: 0, linhas: Array(8).fill('XXXXXX') },
    { dx: 2, dy: 2, linhas: Array(6).fill('XXXX') },
    { dx: 4, dy: 4, linhas: Array(4).fill('XX') },
  ]),
  montar('fortaleza', 'Fortaleza', [
    { dx: 0, dy: 0, linhas: [' XXXXX ', ...Array(6).fill('XXXXXXX'), ' XXXXX '] },
    { dx: 2, dy: 2, linhas: Array(6).fill('XXXXX') },
    { dx: 4, dy: 4, linhas: Array(4).fill('XXX') },
    { dx: 6, dy: 6, linhas: ['X', 'X'] },
  ]),
  montar('torres', 'Torres', [
    { dx: 0, dy: 0, linhas: Array(9).fill('XXXXXXXX') },
    { dx: 2, dy: 2, linhas: Array(7).fill('XXXXXX') },
    { dx: 4, dy: 4, linhas: Array(5).fill('XXXX') },
    { dx: 6, dy: 6, linhas: Array(3).fill('XX') },
    { dx: 7, dy: 7, linhas: ['X', 'X'] },
  ]),
];

export const combinam = (a: number, b: number) => a === b || (a >= 34 && a <= 37 && b >= 34 && b <= 37) || (a >= 38 && b >= 38);

export interface EstadoPaciencia {
  formacao: string;
  /** Tipo da peça em cada posição da formação (-1: já retirada). */
  pecas: number[];
  /** Embaralhadas usadas. */
  embaralhadas: number;
  dicas: number;
  /** Uma ordem de retirada que resolve a partida (a do gerador). Vale enquanto o jogador a seguir. */
  solucao: [number, number][];
}

const sobrepoe = (a: Posicao, b: Posicao) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;

/** Peça livre: nada na camada de cima por cima dela, e o lado esquerdo ou o direito vazio na mesma camada. */
export function livre(f: Formacao, presente: (i: number) => boolean, i: number): boolean {
  const p = f.posicoes[i];
  let esq = false, dir = false;
  for (let j = 0; j < f.posicoes.length; j++) {
    if (j === i || !presente(j)) continue;
    const q = f.posicoes[j];
    if (q.z === p.z + 1 && sobrepoe(p, q)) return false;
    if (q.z === p.z && Math.abs(q.y - p.y) < 2) {
      if (q.x === p.x - 2) esq = true;
      if (q.x === p.x + 2) dir = true;
    }
  }
  return !esq || !dir;
}

export const acharFormacao = (id: string) => FORMACOES.find((f) => f.id === id) ?? FORMACOES[0];

/** Todos os tipos, 4 de cada (estações e flores: um de cada), embaralhados em pares. */
function paresSorteados(n: number, a: Aleatorio): [number, number][] {
  const pares: [number, number][] = [];
  for (let t = 0; t < 34; t++) { pares.push([t, t], [t, t]); }
  pares.push([34, 35], [36, 37], [38, 39], [40, 41]);
  return a.embaralhar(pares).slice(0, n);
}

/** Põe as peças nas posições `vagas` (as outras ficam como estão) de modo que exista solução. */
function distribuir(f: Formacao, vagas: number[], tipos: [number, number][], a: Aleatorio): { pecas: number[]; ordem: [number, number][] } | null {
  const pecas = new Array(f.posicoes.length).fill(-1);
  const resta = new Set(vagas);
  const ordem: [number, number][] = [];
  while (resta.size) {
    const livres = [...resta].filter((i) => livre(f, (j) => resta.has(j), i));
    if (livres.length < 2) return null;
    // Prefere tirar peças das camadas altas: evita becos sem saída no fim.
    livres.sort((x, y) => f.posicoes[y].z - f.posicoes[x].z + (a.real() - 0.5) * 2.5);
    const i = livres[0], j = livres[1 + a.inteiro(Math.min(livres.length - 1, 4))];
    resta.delete(i);
    resta.delete(j);
    ordem.push([i, j]);
  }
  ordem.forEach(([i, j], k) => { pecas[i] = tipos[k][0]; pecas[j] = tipos[k][1]; });
  return { pecas, ordem };
}

export function novaPaciencia(formacao: string, semente: string): EstadoPaciencia {
  const f = acharFormacao(formacao);
  const a = criarAleatorio(semente);
  const todas = f.posicoes.map((_, i) => i);
  for (let t = 0; t < 200; t++) {
    const r = distribuir(f, todas, paresSorteados(todas.length / 2, a), a);
    if (r) return { formacao: f.id, pecas: r.pecas, embaralhadas: 0, dicas: 0, solucao: r.ordem };
  }
  throw new Error('Não foi possível montar a formação.');
}

export const livresDe = (e: EstadoPaciencia) => {
  const f = acharFormacao(e.formacao);
  return e.pecas.map((t, i) => t >= 0 && livre(f, (j) => e.pecas[j] >= 0, i));
};

/**
 * Dica: o próximo par da solução guardada, se ainda estiver de pé; senão, qualquer par livre
 * (que pode não levar à vitória: aí vale embaralhar).
 */
export function dica(e: EstadoPaciencia): [number, number] | null {
  const l = livresDe(e);
  const daSolucao = e.solucao.find(([i, j]) => e.pecas[i] >= 0 && e.pecas[j] >= 0);
  if (daSolucao && l[daSolucao[0]] && l[daSolucao[1]] && combinam(e.pecas[daSolucao[0]], e.pecas[daSolucao[1]])) return daSolucao;
  return paresLivres(e)[0] ?? null;
}

/** Pares disponíveis agora. */
export function paresLivres(e: EstadoPaciencia): [number, number][] {
  const l = livresDe(e);
  const r: [number, number][] = [];
  for (let i = 0; i < e.pecas.length; i++) if (l[i]) for (let j = i + 1; j < e.pecas.length; j++) if (l[j] && combinam(e.pecas[i], e.pecas[j])) r.push([i, j]);
  return r;
}

export function retirar(e: EstadoPaciencia, i: number, j: number): EstadoPaciencia | null {
  const l = livresDe(e);
  if (i === j || !l[i] || !l[j] || !combinam(e.pecas[i], e.pecas[j])) return null;
  const pecas = e.pecas.slice();
  pecas[i] = -1;
  pecas[j] = -1;
  return { ...e, pecas };
}

export const venceu = (e: EstadoPaciencia) => e.pecas.every((t) => t < 0);

/** Embaralha as peças que sobraram, de novo com solução garantida. */
export function embaralhar(e: EstadoPaciencia, semente: string): EstadoPaciencia {
  const f = acharFormacao(e.formacao);
  const a = criarAleatorio(semente);
  const vagas = e.pecas.map((t, i) => (t >= 0 ? i : -1)).filter((i) => i >= 0);
  // Mantém as mesmas peças: refaz os pares com os tipos que sobraram.
  const tipos = vagas.map((i) => e.pecas[i]);
  const pares: [number, number][] = [];
  const usados = new Set<number>();
  for (let k = 0; k < tipos.length; k++) {
    if (usados.has(k)) continue;
    const m = tipos.findIndex((t, z) => z > k && !usados.has(z) && combinam(t, tipos[k]));
    usados.add(k); usados.add(m);
    pares.push([tipos[k], tipos[m]]);
  }
  for (let t = 0; t < 200; t++) {
    const r = distribuir(f, vagas, a.embaralhar(pares), a);
    if (r) {
      // As posições já vazias continuam vazias (distribuir só preenche as vagas).
      return { ...e, pecas: r.pecas, embaralhadas: e.embaralhadas + 1, solucao: r.ordem };
    }
  }
  return e;
}
