/*
 * Hora do Rush. Grade 6×6 com carros de 2 e caminhões de 3 casas, cada um só
 * anda na própria direção. Tire o carro vermelho (o primeiro, na linha 3)
 * pela saída à direita.
 */
import { criarAleatorio } from '@ja/contrato';

export const LADO = 6;
export const LINHA_SAIDA = 2;

interface Veiculo { x: number; y: number; tam: number; horizontal: boolean }
export type Rush = Veiculo[];

function ocupacao(v: Rush): Int8Array {
  const o = new Int8Array(LADO * LADO).fill(-1);
  v.forEach((c, k) => { for (let d = 0; d < c.tam; d++) o[(c.y + (c.horizontal ? 0 : d)) * LADO + c.x + (c.horizontal ? d : 0)] = k; });
  return o;
}

/** Até onde o veículo k pode andar para trás (negativo) e para frente. */
export function limites(v: Rush, k: number): [number, number] {
  const o = ocupacao(v);
  const c = v[k];
  let menos = 0, mais = 0;
  if (c.horizontal) {
    while (c.x + menos - 1 >= 0 && o[c.y * LADO + c.x + menos - 1] < 0) menos--;
    while (c.x + c.tam + mais < LADO && o[c.y * LADO + c.x + c.tam + mais] < 0) mais++;
  } else {
    while (c.y + menos - 1 >= 0 && o[(c.y + menos - 1) * LADO + c.x] < 0) menos--;
    while (c.y + c.tam + mais < LADO && o[(c.y + c.tam + mais) * LADO + c.x] < 0) mais++;
  }
  return [menos, mais];
}

export function mover(v: Rush, k: number, d: number): Rush {
  return v.map((c, i) => (i !== k ? c : c.horizontal ? { ...c, x: c.x + d } : { ...c, y: c.y + d }));
}

export const resolvido = (v: Rush) => v[0].x + v[0].tam === LADO;

/**
 * Tabuleiro compacto para a busca: só a posição de cada veículo muda. A chave junta as posições num
 * número (base 6; 14 veículos cabem com folga num inteiro exato).
 */
interface Busca {
  estados: Int8Array[];
  vizinhos: number[][];
  /** Estados em que o bloco destacado já está na saída. */
  finais: number[];
}

/** Todos os tabuleiros alcançáveis a partir de `v` (ou null se passar de `limite`). */
function explorar(v: Rush, limite: number): Busca | null {
  const n = v.length;
  const passo = v.map((c) => (c.horizontal ? 1 : LADO));
  const base = v.map((c) => (c.horizontal ? c.y * LADO : c.x));
  const tam = v.map((c) => c.tam);
  const peso = v.map((_, k) => LADO ** k);
  const inicio = Int8Array.from(v, (c) => (c.horizontal ? c.x : c.y));
  const estados = [inicio];
  let ch0 = 0;
  for (let k = 0; k < n; k++) ch0 += inicio[k] * peso[k];
  const chaves = [ch0];
  const vistos = new Map<number, number>([[ch0, 0]]);
  const vizinhos: number[][] = [];
  const finais: number[] = [];
  const o = new Uint8Array(LADO * LADO);
  for (let i = 0; i < estados.length; i++) {
    const p = estados[i];
    if (p[0] + tam[0] === LADO) finais.push(i);
    o.fill(0);
    for (let k = 0; k < n; k++) for (let d = 0; d < tam[k]; d++) o[base[k] + (p[k] + d) * passo[k]] = 1;
    const viz: number[] = [];
    for (let k = 0; k < n; k++) {
      for (const sentido of [-1, 1]) {
        for (let q = p[k] + sentido; q >= 0 && q + tam[k] <= LADO; q += sentido) {
          if (o[base[k] + (sentido < 0 ? q : q + tam[k] - 1) * passo[k]]) break;
          const ch = chaves[i] + (q - p[k]) * peso[k];
          let j = vistos.get(ch);
          if (j === undefined) {
            if (estados.length >= limite) return null;
            j = estados.length;
            vistos.set(ch, j);
            chaves.push(ch);
            const novo = p.slice();
            novo[k] = q;
            estados.push(novo);
          }
          viz.push(j);
        }
      }
    }
    vizinhos.push(viz);
  }
  return { estados, vizinhos, finais };
}

/** Movimentos que faltam em cada estado (os movimentos têm volta, então a busca sai dos finais). */
function distancias(b: Busca): Int16Array {
  const d = new Int16Array(b.estados.length).fill(-1);
  const fila = b.finais.slice();
  for (const i of fila) d[i] = 0;
  for (let q = 0; q < fila.length; q++) for (const j of b.vizinhos[fila[q]]) if (d[j] < 0) { d[j] = d[fila[q]] + 1; fila.push(j); }
  return d;
}

const montar = (v: Rush, p: Int8Array): Rush => v.map((c, k) => (c.horizontal ? { ...c, x: p[k] } : { ...c, y: p[k] }));

/** Menor número de movimentos; -1 se não tem solução. */
export function minimoMovimentos(v: Rush, limite = 200000): number {
  const b = explorar(v, limite);
  return b?.finais.length ? distancias(b)[0] : -1;
}

/** Primeiro lance de um caminho mais curto até a saída: veículo e quantas casas ele anda. Null se não achar. */
export function dicaRush(v: Rush, limite = 200000): { k: number; passos: number; faltam: number } | null {
  const b = explorar(v, limite);
  if (!b?.finais.length) return null;
  const d = distancias(b);
  const j = b.vizinhos[0].find((i) => d[i] >= 0 && d[i] === d[0] - 1);
  if (j === undefined) return null;
  const k = b.estados[j].findIndex((p, i) => p !== b.estados[0][i]);
  return { k, passos: b.estados[j][k] - b.estados[0][k], faltam: d[0] };
}

/** Tenta pôr `quantos` veículos a mais em lugares livres sorteados. */
function encher(v: Rush, quantos: number, a: ReturnType<typeof criarAleatorio>): Rush {
  const r = v.slice();
  const o = ocupacao(r);
  for (let t = 0; t < 60 && r.length < quantos; t++) {
    const horizontal = a.real() < 0.5;
    const tam = a.real() < 0.3 ? 3 : 2;
    const x = a.inteiro(horizontal ? LADO - tam + 1 : LADO), y = a.inteiro(horizontal ? LADO : LADO - tam + 1);
    // Nada horizontal na linha da saída além do destacado.
    if (horizontal && y === LINHA_SAIDA) continue;
    const casas = Array.from({ length: tam }, (_, d) => (y + (horizontal ? 0 : d)) * LADO + x + (horizontal ? d : 0));
    if (casas.some((c) => o[c] >= 0)) continue;
    for (const c of casas) o[c] = r.length;
    r.push({ x, y, tam, horizontal });
  }
  return r;
}

/**
 * Sorteia um estacionamento e, entre todos os tabuleiros que saem dele, escolhe um com o número de
 * movimentos pedido; enquanto não houver, troca um ou dois veículos e fica com a versão mais difícil
 * (24/12/2026). Antes cada sorteio só valia pelo tabuleiro inicial, e um Difícil levava segundos.
 */
export function gerarRush(minimo: number, maximo: number, semente: string, prazo = 3000): { veiculos: Rush; movimentos: number } {
  const a = criarAleatorio(semente);
  const fim = Date.now() + prazo;
  const LIMITE = 5000;
  let melhor: { veiculos: Rush; movimentos: number } | null = null;
  let base: Rush | null = null;
  let nota = 0, paradas = 0;
  while (Date.now() < fim || !melhor) {
    const quantos = 9 + a.inteiro(5);
    let v: Rush;
    if (base && paradas < 40) {
      const tirar = 1 + a.inteiro(3);
      const resto: Rush = [base[0], ...a.embaralhar(base.slice(1)).slice(tirar)];
      v = encher(resto, Math.max(quantos, base.length), a);
    } else {
      paradas = 0;
      nota = 0;
      base = null;
      v = encher([{ x: a.inteiro(3), y: LINHA_SAIDA, tam: 2, horizontal: true }], quantos, a);
    }
    paradas++;
    const b = explorar(v, LIMITE);
    if (!b?.finais.length) continue;
    const d = distancias(b);
    // Só tabuleiros com o destacado longe da saída; e o número de movimentos é sorteado antes do tabuleiro,
    // senão sairia quase sempre o menor da faixa.
    const servem = new Map<number, number[]>();
    let maior = -1;
    for (let i = 0; i < d.length; i++) {
      if (d[i] <= 0 || b.estados[i][0] > 2) continue;
      if (maior < 0 || d[i] > d[maior]) maior = i;
      if (d[i] >= minimo && d[i] <= maximo) { const l = servem.get(d[i]); if (l) l.push(i); else servem.set(d[i], [i]); }
    }
    if (servem.size) {
      const contagens = [...servem.keys()].sort((x, y) => x - y);
      const lista = servem.get(contagens[a.inteiro(contagens.length)])!;
      const i = lista[a.inteiro(lista.length)];
      return { veiculos: montar(v, b.estados[i]), movimentos: d[i] };
    }
    if (maior < 0) continue;
    if (d[maior] >= nota) {
      if (d[maior] > nota) paradas = 0;
      nota = d[maior];
      base = montar(v, b.estados[maior]);
    }
    if (d[maior] <= maximo && (!melhor || d[maior] > melhor.movimentos)) melhor = { veiculos: montar(v, b.estados[maior]), movimentos: d[maior] };
  }
  return melhor;
}
