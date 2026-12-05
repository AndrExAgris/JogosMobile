/*
 * Slitherlink: desenhar um único laço fechado pelas linhas da grade de pontos. O número numa casa
 * diz quantos dos seus quatro lados fazem parte do laço; o laço não se cruza nem se ramifica.
 *
 * Arestas numeradas: as horizontais primeiro (h[y][x], y de 0 a A, x de 0 a L-1), depois as
 * verticais (v[y][x], y de 0 a A-1, x de 0 a L). Gerador próprio: cresce uma região de casas sem
 * buracos nem pontas encostadas (a borda dela é o laço), põe todos os números e tira um por um
 * enquanto a solução continua única (contada pelo solucionador abaixo, com propagação e busca).
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';

export interface Slither {
  l: number;
  a: number;
  /** Número de cada casa (y * l + x), ou -1 sem número. */
  pistas: number[];
  /** Laço da solução: 1 nas arestas dele. */
  solucao: number[];
}

/** Estado de uma aresta no jogo: 0 vazia, 1 linha, 2 marcada com X. */
export type Marca = 0 | 1 | 2;

export const nArestas = (l: number, a: number) => (a + 1) * l + a * (l + 1);
export const horizontal = (l: number, x: number, y: number) => y * l + x;
export const vertical = (l: number, a: number, x: number, y: number) => (a + 1) * l + y * (l + 1) + x;

/** As quatro arestas de uma casa: cima, baixo, esquerda, direita. */
export function lados(l: number, a: number, c: number): [number, number, number, number] {
  const x = c % l, y = Math.floor(c / l);
  return [horizontal(l, x, y), horizontal(l, x, y + 1), vertical(l, a, x, y), vertical(l, a, x + 1, y)];
}

/** Os dois pontos (índice y * (l + 1) + x) de uma aresta. */
export function pontas(l: number, a: number, e: number): [number, number] {
  const L = l + 1;
  if (e < (a + 1) * l) { const y = Math.floor(e / l), x = e % l; return [y * L + x, y * L + x + 1]; }
  const k = e - (a + 1) * l, y = Math.floor(k / L), x = k % L;
  return [y * L + x, (y + 1) * L + x];
}

interface Estrutura { l: number; a: number; n: number; pontas: [number, number][]; doPonto: number[][]; daCasa: number[][] }
const cacheEstr = new Map<string, Estrutura>();
function estrutura(l: number, a: number): Estrutura {
  const k = `${l}x${a}`;
  let s = cacheEstr.get(k);
  if (s) return s;
  const n = nArestas(l, a);
  const p: [number, number][] = [];
  const doPonto: number[][] = Array.from({ length: (l + 1) * (a + 1) }, () => []);
  for (let e = 0; e < n; e++) { const pp = pontas(l, a, e); p.push(pp); doPonto[pp[0]].push(e); doPonto[pp[1]].push(e); }
  const daCasa = Array.from({ length: l * a }, (_, c) => lados(l, a, c));
  s = { l, a, n, pontas: p, doPonto, daCasa };
  cacheEstr.set(k, s);
  return s;
}

/** Arestas da borda de uma região de casas. */
function borda(l: number, a: number, regiao: Uint8Array): number[] {
  const sol = new Array<number>(nArestas(l, a)).fill(0);
  for (let c = 0; c < l * a; c++) if (regiao[c]) for (const e of lados(l, a, c)) sol[e] ^= 1;
  return sol;
}

/** Confere se as arestas marcadas formam exatamente um laço (todo ponto com 0 ou 2, tudo ligado). */
export function umLaco(l: number, a: number, linhas: ArrayLike<number>): boolean {
  const s = estrutura(l, a);
  let total = 0, inicio = -1;
  for (let e = 0; e < s.n; e++) if (linhas[e] === 1) { total++; if (inicio < 0) inicio = e; }
  if (!total) return false;
  for (const lista of s.doPonto) {
    let g = 0;
    for (const e of lista) if (linhas[e] === 1) g++;
    if (g !== 0 && g !== 2) return false;
  }
  // Percorre o laço a partir de uma aresta e conta.
  const visto = new Uint8Array(s.n);
  let e = inicio, p = s.pontas[e][1], cont = 0;
  while (!visto[e]) {
    visto[e] = 1; cont++;
    const prox = s.doPonto[p].find((f) => f !== e && linhas[f] === 1 && !visto[f]);
    if (prox === undefined) break;
    e = prox;
    p = s.pontas[e][0] === p ? s.pontas[e][1] : s.pontas[e][0];
  }
  return cont === total;
}

function crescerRegiao(l: number, a: number, rnd: Aleatorio, alvo: number): Uint8Array {
  const reg = new Uint8Array(l * a);
  reg[rnd.inteiro(l * a)] = 1;
  let tam = 1, falhas = 0;
  while (tam < alvo && falhas < l * a * 20) {
    // Uma casa de fora, vizinha da região.
    const cand: number[] = [];
    for (let c = 0; c < l * a; c++) {
      if (reg[c]) continue;
      const x = c % l, y = Math.floor(c / l);
      if ((x > 0 && reg[c - 1]) || (x < l - 1 && reg[c + 1]) || (y > 0 && reg[c - l]) || (y < a - 1 && reg[c + l])) cand.push(c);
    }
    if (!cand.length) break;
    const c = cand[rnd.inteiro(cand.length)];
    reg[c] = 1;
    if (umLaco(l, a, borda(l, a, reg))) tam++;
    else { reg[c] = 0; falhas++; }
  }
  return reg;
}

/**
 * Conta as soluções (até `limite`). `fixas` (opcional) começa a busca com arestas já decididas.
 * Propagação: números das casas, grau 0 ou 2 nos pontos e nada de laço pequeno antes da hora.
 * Com `orcamento` (número de nós da busca), estourou, devolve `limite`: o gerador trata como "não
 * dá para garantir que é única" e mantém a pista (o tempo de geração fica limitado).
 */
export function contarSolucoes(l: number, a: number, pistas: number[], limite = 2, orcamento = Infinity): number {
  const s = estrutura(l, a);
  const est = new Int8Array(s.n); // 0 indefinida, 1 linha, -1 vazia
  let achadas = 0;
  const pilha: number[] = [];

  const definir = (e: number, v: 1 | -1, fila: number[]): boolean => {
    if (est[e] === v) return true;
    if (est[e] !== 0) return false;
    est[e] = v; pilha.push(e); fila.push(e);
    return true;
  };

  // Componentes das linhas (para o laço precoce): achar a outra ponta do caminho.
  const outraPonta = (p0: number, e0: number): number => {
    let p = p0, e = e0;
    for (let passos = 0; passos < s.n; passos++) {
      p = s.pontas[e][0] === p ? s.pontas[e][1] : s.pontas[e][0];
      const prox = s.doPonto[p].find((f) => f !== e && est[f] === 1);
      if (prox === undefined) return p;
      e = prox;
      if (e === e0) return -1; // fechou
    }
    return -1;
  };

  const propagar = (fila: number[]): boolean => {
    while (fila.length) {
      const e = fila.pop()!;
      // Casas vizinhas da aresta.
      for (const c of casasDaAresta(e)) {
        const q = pistas[c];
        if (q < 0) continue;
        let lin = 0, ind = 0;
        for (const f of s.daCasa[c]) { if (est[f] === 1) lin++; else if (est[f] === 0) ind++; }
        if (lin > q || lin + ind < q) return false;
        if (ind && lin === q) { for (const f of s.daCasa[c]) if (est[f] === 0 && !definir(f, -1, fila)) return false; }
        else if (ind && lin + ind === q) { for (const f of s.daCasa[c]) if (est[f] === 0 && !definir(f, 1, fila)) return false; }
      }
      // Pontos da aresta.
      for (const p of s.pontas[e]) {
        let lin = 0, ind = 0, uma = -1;
        for (const f of s.doPonto[p]) { if (est[f] === 1) lin++; else if (est[f] === 0) { ind++; uma = f; } }
        if (lin > 2 || (lin === 1 && ind === 0)) return false;
        if (lin === 2 && ind) { for (const f of s.doPonto[p]) if (est[f] === 0 && !definir(f, -1, fila)) return false; }
        else if (lin === 1 && ind === 1) { if (!definir(uma, 1, fila)) return false; }
        else if (lin === 0 && ind === 1) { if (!definir(uma, -1, fila)) return false; }
      }
      // Laço fechado antes da hora: só vale se for a solução inteira.
      if (est[e] === 1) {
        const [p0] = s.pontas[e];
        if (outraPonta(p0, e) === -1 && !completo()) return false;
      }
    }
    return true;
  };

  const casasDaAresta = (e: number): number[] => {
    const r: number[] = [];
    if (e < (a + 1) * l) { const y = Math.floor(e / l), x = e % l; if (y > 0) r.push((y - 1) * l + x); if (y < a) r.push(y * l + x); }
    else { const k = e - (a + 1) * l, y = Math.floor(k / (l + 1)), x = k % (l + 1); if (x > 0) r.push(y * l + x - 1); if (x < l) r.push(y * l + x); }
    return r;
  };

  const completo = (): boolean => {
    for (let c = 0; c < l * a; c++) {
      if (pistas[c] < 0) continue;
      let lin = 0;
      for (const f of s.daCasa[c]) if (est[f] === 1) lin++;
      if (lin !== pistas[c]) return false;
    }
    const linhas = Array.from(est, (v) => (v === 1 ? 1 : 0));
    return umLaco(l, a, linhas);
  };

  const desfazerAte = (marco: number) => { while (pilha.length > marco) est[pilha.pop()!] = 0; };

  const escolherAresta = (): number => {
    // Ponta solta de um caminho primeiro (força a continuação); senão a primeira indefinida perto de número.
    for (let p = 0; p < s.doPonto.length; p++) {
      let lin = 0, uma = -1;
      for (const f of s.doPonto[p]) { if (est[f] === 1) lin++; else if (est[f] === 0 && uma < 0) uma = f; }
      if (lin === 1 && uma >= 0) return uma;
    }
    for (let c = 0; c < l * a; c++) if (pistas[c] >= 0) for (const f of s.daCasa[c]) if (est[f] === 0) return f;
    for (let e = 0; e < s.n; e++) if (est[e] === 0) return e;
    return -1;
  };

  let nos = 0;
  const buscar = () => {
    if (achadas >= limite) return;
    if (++nos > orcamento) { achadas = limite; return; }
    const e = escolherAresta();
    if (e < 0) { if (completo()) achadas++; return; }
    for (const v of [1, -1] as const) {
      const marco = pilha.length;
      const fila: number[] = [];
      if (definir(e, v, fila) && propagar(fila)) {
        // Laço completo achado na propagação: o resto fica vazio.
        buscar();
      }
      desfazerAte(marco);
      if (achadas >= limite) return;
    }
  };

  // Começo: zeros apagam os lados; propaga tudo uma vez.
  const fila0: number[] = [];
  for (let c = 0; c < l * a; c++) if (pistas[c] === 0) for (const f of s.daCasa[c]) definir(f, -1, fila0);
  if (!propagar(fila0)) return 0;
  // Sem nenhuma linha ainda, a propagação de pontas não começa: a busca resolve.
  buscar();
  return achadas;
}

export type NivelSlither = 'facil' | 'medio' | 'dificil';
export const TAMANHO: Record<NivelSlither, number> = { facil: 5, medio: 7, dificil: 10 };

/**
 * Gera um Slitherlink com solução única. No fácil sobram mais números (para depois de tirar uns 45%
 * das pistas); no médio e no difícil, tira tudo o que der.
 */
export function gerarSlither(l: number, a: number, semente: string, nivel: NivelSlither = 'medio'): Slither {
  const rnd = criarAleatorio(semente);
  for (;;) {
    const reg = crescerRegiao(l, a, rnd, Math.round(l * a * (0.45 + rnd.real() * 0.15)));
    const solucao = borda(l, a, reg);
    if (!umLaco(l, a, solucao)) continue;
    const pistas = Array.from({ length: l * a }, (_, c) => lados(l, a, c).reduce((t, e) => t + solucao[e], 0));
    if (contarSolucoes(l, a, pistas) !== 1) continue;
    const ordem = rnd.embaralhar(Array.from({ length: l * a }, (_, i) => i));
    const maxTirar = nivel === 'facil' ? Math.round(l * a * 0.45) : l * a;
    let tiradas = 0;
    for (const c of ordem) {
      if (tiradas >= maxTirar) break;
      const q = pistas[c];
      pistas[c] = -1;
      if (contarSolucoes(l, a, pistas, 2, 4000) === 1) tiradas++;
      else pistas[c] = q;
    }
    return { l, a, pistas, solucao };
  }
}

/** Vitória: as linhas do jogador formam um laço e batem com todos os números. */
export function resolveu(p: Slither, marcas: ArrayLike<number>): boolean {
  const linhas = Array.from(marcas, (m) => (m === 1 ? 1 : 0));
  for (let c = 0; c < p.l * p.a; c++) {
    if (p.pistas[c] < 0) continue;
    if (lados(p.l, p.a, c).reduce((t, e) => t + linhas[e], 0) !== p.pistas[c]) return false;
  }
  return umLaco(p.l, p.a, linhas);
}

/** Casas com mais linhas do que o número pede (para pintar de erro). */
export function casasComErro(p: Slither, marcas: ArrayLike<number>): number[] {
  const r: number[] = [];
  for (let c = 0; c < p.l * p.a; c++) {
    if (p.pistas[c] < 0) continue;
    const ls = lados(p.l, p.a, c);
    const lin = ls.reduce((t, e) => t + (marcas[e] === 1 ? 1 : 0), 0);
    const x = ls.reduce((t, e) => t + (marcas[e] === 2 ? 1 : 0), 0);
    if (lin > p.pistas[c] || 4 - x < p.pistas[c]) r.push(c);
  }
  return r;
}
