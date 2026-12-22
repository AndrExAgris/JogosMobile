/*
 * Sudoku com regras combináveis.
 *
 * Grade de 81 casas (0 = vazia). As regras globais (diagonais, anti-rei,
 * anti-cavalo, não consecutivo) e as gaiolas do killer viram listas de
 * vizinhos e restrições de soma. O solucionador usa candidatos em bits,
 * propagação de singles e ramificação pela casa com menos candidatos.
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';

export type Regra = 'diagonais' | 'anti-rei' | 'anti-cavalo' | 'nao-consecutivo' | 'killer' | 'kropki' | 'xv' | 'par-impar' | 'termometro' | 'palindromo';
/** Regras que só existem por pistas desenhadas (não mudam a solução). */
export const REGRAS_PISTA: Regra[] = ['killer', 'kropki', 'xv', 'par-impar', 'termometro', 'palindromo'];
export type Dificuldade = 'facil' | 'medio' | 'dificil';

export interface Gaiola {
  casas: number[];
  soma: number;
}

/** Ponto entre duas casas vizinhas: Kropki (branco: consecutivos; preto: dobro) ou XV (somam 10 ou 5). */
export interface Ponto {
  a: number;
  b: number;
  tipo: 'branco' | 'preto' | 'x' | 'v';
}

/** Pistas desenhadas na grade. */
export interface Pistas {
  gaiolas?: Gaiola[];
  pontos?: Ponto[];
  /** Termômetros: do bulbo à ponta, sempre crescente. */
  termometros?: number[][];
  /** Casas marcadas: 1 = ímpar (círculo), 2 = par (quadrado). */
  paridade?: [number, 1 | 2][];
  /** Palíndromos: linhas que se leem igual nos dois sentidos. */
  palindromos?: number[][];
}

export interface Quebra extends Pistas {
  regras: Regra[];
  dadas: number[];
  solucao: number[];
  gaiolas: Gaiola[];
  dificuldade: Dificuldade;
}

type Par = { a: number; b: number; tipo: Ponto['tipo'] | 'menor' | 'igual' };

function normalizar(p: Pistas | Gaiola[] | undefined): Pistas {
  if (!p) return {};
  return Array.isArray(p) ? { gaiolas: p } : p;
}

/** Dígitos de b compatíveis com o dígito d em a (para o par). */
function compativeis(tipo: Par['tipo'], d: number, ladoA: boolean): number {
  switch (tipo) {
    case 'branco': return (d > 1 ? bit(d - 1) : 0) | (d < 9 ? bit(d + 1) : 0);
    case 'preto': return (d * 2 <= 9 ? bit(d * 2) : 0) | (d % 2 === 0 ? bit(d / 2) : 0);
    case 'x': return d !== 5 ? bit(10 - d) : 0;
    case 'v': return d < 5 ? bit(5 - d) : 0;
    case 'menor': return ladoA ? TODOS & ~((bit(d + 1)) - 1) : (bit(d) - 1) & TODOS;
    case 'igual': return bit(d);
  }
}

const TODOS = 0x3fe; // bits 1..9
const bit = (d: number) => 1 << d;
const contar = (m: number) => {
  let n = 0;
  while (m) { m &= m - 1; n++; }
  return n;
};
const menorDigito = (m: number) => 31 - Math.clz32(m & -m);

/** Vizinhos que não podem repetir o dígito (linha, coluna, caixa e regras globais). */
function montarVizinhos(regras: Regra[]): number[][] {
  const viz: Set<number>[] = Array.from({ length: 81 }, () => new Set<number>());
  const liga = (a: number, b: number) => { if (a !== b) { viz[a].add(b); viz[b].add(a); } };
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    for (let k = 0; k < 9; k++) {
      liga(i, r * 9 + k);
      liga(i, k * 9 + c);
      const br = Math.floor(r / 3) * 3 + Math.floor(k / 3), bc = Math.floor(c / 3) * 3 + (k % 3);
      liga(i, br * 9 + bc);
    }
    const saltos: [number, number][] = [];
    if (regras.includes('anti-rei')) saltos.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    if (regras.includes('anti-cavalo')) saltos.push([1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]);
    for (const [dr, dc] of saltos) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 9 && nc >= 0 && nc < 9) liga(i, nr * 9 + nc);
    }
  }
  if (regras.includes('diagonais')) {
    for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) {
      liga(a * 10, b * 10);
      liga(a * 8 + 8, b * 8 + 8);
    }
  }
  return viz.map((s) => [...s]);
}

/** Casas ortogonalmente vizinhas (para o não consecutivo). */
function ortogonais(i: number): number[] {
  const r = Math.floor(i / 9), c = i % 9;
  const res: number[] = [];
  if (r > 0) res.push(i - 9);
  if (r < 8) res.push(i + 9);
  if (c > 0) res.push(i - 1);
  if (c < 8) res.push(i + 1);
  return res;
}

interface Modelo {
  vizinhos: number[][];
  naoConsecutivo: boolean;
  gaiolas: Gaiola[];
  gaiolaDe: Int16Array;
  pares: Par[];
  /** Máscara inicial de cada casa (par ou ímpar). */
  inicial: Int32Array;
}

const IMPARES = bit(1) | bit(3) | bit(5) | bit(7) | bit(9);
const PARES = bit(2) | bit(4) | bit(6) | bit(8);

function modelo(regras: Regra[], pistasOuGaiolas: Pistas | Gaiola[] = []): Modelo {
  const pistas = normalizar(pistasOuGaiolas);
  const gaiolas = pistas.gaiolas ?? [];
  const pares: Par[] = [...(pistas.pontos ?? [])];
  for (const t of pistas.termometros ?? []) for (let k = 0; k + 1 < t.length; k++) pares.push({ a: t[k], b: t[k + 1], tipo: 'menor' });
  for (const l of pistas.palindromos ?? []) for (let k = 0; k < Math.floor(l.length / 2); k++) pares.push({ a: l[k], b: l[l.length - 1 - k], tipo: 'igual' });
  const inicial = new Int32Array(81).fill(TODOS);
  for (const [c, p] of pistas.paridade ?? []) inicial[c] = p === 1 ? IMPARES : PARES;
  const gaiolaDe = new Int16Array(81).fill(-1);
  gaiolas.forEach((g, k) => g.casas.forEach((c) => (gaiolaDe[c] = k)));
  // No killer, os dígitos de uma gaiola não se repetem.
  const vizinhos = montarVizinhos(regras);
  for (const g of gaiolas) for (const a of g.casas) for (const b of g.casas) if (a !== b && !vizinhos[a].includes(b)) vizinhos[a].push(b);
  return { vizinhos, naoConsecutivo: regras.includes('nao-consecutivo'), gaiolas, gaiolaDe, pares, inicial };
}

/** Somas possíveis de k dígitos distintos dentro de uma máscara. */
function cabeSoma(mascara: number, k: number, soma: number): number {
  // Devolve a máscara dos dígitos que aparecem em alguma combinação válida.
  let res = 0;
  const rec = (d: number, faltam: number, resto: number, usados: number) => {
    if (faltam === 0) { if (resto === 0) res |= usados; return; }
    for (let x = d; x <= 9; x++) {
      if (x > resto) break;
      if (mascara & bit(x)) rec(x + 1, faltam - 1, resto - x, usados | bit(x));
    }
  };
  rec(1, k, soma, 0);
  return res;
}

/** Onde uma propagação chegou a algo impossível (para explicar a contradição). */
export type Falha =
  | { tipo: 'vazia'; casa: number }
  | { tipo: 'repetido'; casas: [number, number]; digito: number }
  | { tipo: 'consecutivo'; casas: [number, number] }
  | { tipo: 'par'; casas: [number, number]; par: Par['tipo'] }
  | { tipo: 'gaiola'; casas: number[]; soma: number }
  | { tipo: 'semLugar'; casas: number[]; digito: number };

class Solucionador {
  cand = new Int32Array(81);
  valor = new Int8Array(81);
  /** Só na dica: as casas colocadas pela propagação, em ordem, e onde ela falhou. */
  rastro: [number, number][] | null = null;
  falha: Falha | null = null;

  constructor(private m: Modelo) {}

  carregar(dadas: number[]): boolean {
    this.cand.set(this.m.inicial);
    this.valor.fill(0);
    for (let i = 0; i < 81; i++) if (dadas[i] && !this.colocar(i, dadas[i])) return false;
    return this.propagar();
  }

  private falhou(f: Falha): false {
    if (this.rastro) this.falha = f;
    return false;
  }

  colocar(i: number, d: number): boolean {
    if (!(this.cand[i] & bit(d))) return this.falhou({ tipo: 'vazia', casa: i });
    this.valor[i] = d;
    this.cand[i] = bit(d);
    this.rastro?.push([i, d]);
    for (const v of this.m.vizinhos[i]) {
      if (this.cand[v] & bit(d)) {
        if (this.valor[v]) return this.falhou({ tipo: 'repetido', casas: [v, i], digito: d });
        this.cand[v] &= ~bit(d);
        if (!this.cand[v]) return this.falhou({ tipo: 'vazia', casa: v });
      }
    }
    if (this.m.naoConsecutivo) {
      for (const v of ortogonais(i)) {
        const tira = (d > 1 ? bit(d - 1) : 0) | (d < 9 ? bit(d + 1) : 0);
        if (this.valor[v] && (bit(this.valor[v]) & tira)) return this.falhou({ tipo: 'consecutivo', casas: [v, i] });
        this.cand[v] &= ~tira;
        if (!this.cand[v]) return this.falhou({ tipo: 'vazia', casa: v });
      }
    }
    return true;
  }

  /** Singles nus e restrições de soma das gaiolas. `permitidas`: só essas casas podem ser colocadas (para enxugar a cadeia da dica). */
  propagar(permitidas?: Set<number>): boolean {
    let mudou = true;
    while (mudou) {
      mudou = false;
      for (let i = 0; i < 81; i++) {
        if (!this.valor[i]) {
          const c = this.cand[i];
          if (!c) return this.falhou({ tipo: 'vazia', casa: i });
          if (contar(c) === 1 && (!permitidas || permitidas.has(i))) {
            if (!this.colocar(i, menorDigito(c))) return false;
            mudou = true;
          }
        }
      }
      for (const p of this.m.pares) {
        const ca = this.cand[p.a], cb = this.cand[p.b];
        let podeB = 0, podeA = 0;
        for (let d = 1; d <= 9; d++) {
          if (ca & bit(d)) podeB |= compativeis(p.tipo, d, true);
          if (cb & bit(d)) podeA |= compativeis(p.tipo, d, false);
        }
        const na = ca & podeA, nb = cb & podeB;
        if (!na || !nb) return this.falhou({ tipo: 'par', casas: [p.a, p.b], par: p.tipo });
        if (na !== ca) {
          if (this.valor[p.a]) return this.falhou({ tipo: 'par', casas: [p.a, p.b], par: p.tipo });
          this.cand[p.a] = na; mudou = true;
        }
        if (nb !== cb) {
          if (this.valor[p.b]) return this.falhou({ tipo: 'par', casas: [p.a, p.b], par: p.tipo });
          this.cand[p.b] = nb; mudou = true;
        }
      }
      for (const g of this.m.gaiolas) {
        let resto = g.soma;
        let livres = 0;
        let mascara = 0;
        for (const c of g.casas) {
          if (this.valor[c]) resto -= this.valor[c];
          else { livres++; mascara |= this.cand[c]; }
        }
        if (livres === 0) { if (resto !== 0) return this.falhou({ tipo: 'gaiola', casas: g.casas, soma: g.soma }); continue; }
        const pode = cabeSoma(mascara, livres, resto);
        if (!pode) return this.falhou({ tipo: 'gaiola', casas: g.casas, soma: g.soma });
        for (const c of g.casas) {
          if (!this.valor[c] && (this.cand[c] & ~pode)) {
            this.cand[c] &= pode;
            if (!this.cand[c]) return this.falhou({ tipo: 'gaiola', casas: g.casas, soma: g.soma });
            mudou = true;
          }
        }
      }
    }
    return true;
  }

  /**
   * Propagação "humana": singles nus, regras extras e único lugar em cada unidade, até nada mudar.
   * É o que a contradição da dica segue depois de supor um número.
   */
  propagarHumano(unidades: number[][], permitidas?: Set<number>): boolean {
    for (;;) {
      if (!this.propagar(permitidas)) return false;
      let mudou = false;
      for (const u of unidades) {
        for (let d = 1; d <= 9; d++) {
          let onde = -1, n = 0, ja = false;
          for (const c of u) {
            if (this.valor[c] === d) { ja = true; break; }
            if (this.cand[c] & bit(d)) { n++; onde = c; }
          }
          if (ja) continue;
          if (n === 0) return this.falhou({ tipo: 'semLugar', casas: u, digito: d });
          if (n === 1 && (!permitidas || permitidas.has(onde))) {
            if (!this.colocar(onde, d)) return false;
            mudou = true;
          }
        }
      }
      if (!mudou) return true;
    }
  }

  copiar(): [Int32Array, Int8Array] {
    return [this.cand.slice(), this.valor.slice()];
  }

  restaurar([c, v]: [Int32Array, Int8Array]): void {
    this.cand.set(c);
    this.valor.set(v);
  }

  /**
   * Conta soluções até `limite`. Com `aleatorio`, testa os dígitos em ordem sorteada. Com `unidades`, a
   * propagação também coloca o único lugar de cada dígito: o resultado é o mesmo, com muito menos ramos
   * (o Não consecutivo levava segundos na conferência de solução única).
   */
  contar(limite: number, aleatorio?: Aleatorio, saida?: number[], prazo = Infinity, unidades?: number[][]): number {
    let total = 0;
    const propagar = unidades ? () => this.propagarHumano(unidades) : () => this.propagar();
    const rec = (): boolean => {
      if (Date.now() > prazo) throw new Error('prazo');
      let melhor = -1, menor = 10;
      for (let i = 0; i < 81; i++) {
        if (!this.valor[i]) {
          const n = contar(this.cand[i]);
          if (n < menor) { menor = n; melhor = i; if (n === 2) break; }
        }
      }
      if (melhor < 0) {
        total++;
        if (saida && total === 1) for (let i = 0; i < 81; i++) saida[i] = this.valor[i];
        return total >= limite;
      }
      const digitos: number[] = [];
      for (let d = 1; d <= 9; d++) if (this.cand[melhor] & bit(d)) digitos.push(d);
      if (aleatorio) aleatorio.embaralhar(digitos);
      for (const d of digitos) {
        const salvo = this.copiar();
        if (this.colocar(melhor, d) && propagar() && rec()) return true;
        this.restaurar(salvo);
      }
      return false;
    };
    rec();
    return total;
  }
}

/**
 * Para cada casa, as casas que não podem ter o mesmo dígito que ela: linha,
 * coluna, caixa e as regras extras (diagonais, anti-rei, anti-cavalo, gaiolas
 * do killer, termômetros e pontos do Kropki). Serve para destacar na interface.
 */
export function casasProibidas(regras: Regra[], pistasOuGaiolas: Pistas | Gaiola[] = []): number[][] {
  const m = modelo(regras, pistasOuGaiolas);
  const viz = m.vizinhos.map((v) => new Set(v));
  const liga = (a: number, b: number) => { if (a !== b) { viz[a].add(b); viz[b].add(a); } };
  const pistas = normalizar(pistasOuGaiolas);
  for (const t of pistas.termometros ?? []) for (const a of t) for (const b of t) liga(a, b);
  for (const p of pistas.pontos ?? []) if (p.tipo === 'branco' || p.tipo === 'preto') liga(p.a, p.b);
  return viz.map((v) => [...v]);
}

export function contarSolucoes(regras: Regra[], dadas: number[], gaiolas: Pistas | Gaiola[] = [], limite = 2): number {
  const s = new Solucionador(modelo(regras, gaiolas));
  if (!s.carregar(dadas)) return 0;
  return s.contar(limite);
}

export function resolver(regras: Regra[], dadas: number[], gaiolas: Pistas | Gaiola[] = []): number[] | null {
  const s = new Solucionador(modelo(regras, gaiolas));
  if (!s.carregar(dadas)) return null;
  const saida = new Array<number>(81).fill(0);
  return s.contar(1, undefined, saida) ? saida : null;
}

/**
 * Nota de dificuldade por técnicas humanas: só singles (fácil), singles e
 * pares/bloqueios (médio), ou mais que isso (difícil).
 */
export function notaDificuldade(regras: Regra[], dadas: number[], gaiolas: Pistas | Gaiola[] = []): Dificuldade {
  const m = modelo(regras, gaiolas);
  const unidades: number[][] = [];
  for (let k = 0; k < 9; k++) {
    unidades.push(Array.from({ length: 9 }, (_, j) => k * 9 + j));
    unidades.push(Array.from({ length: 9 }, (_, j) => j * 9 + k));
    const r0 = Math.floor(k / 3) * 3, c0 = (k % 3) * 3;
    unidades.push(Array.from({ length: 9 }, (_, j) => (r0 + Math.floor(j / 3)) * 9 + c0 + (j % 3)));
  }
  if (regras.includes('diagonais')) {
    unidades.push(Array.from({ length: 9 }, (_, j) => j * 10));
    unidades.push(Array.from({ length: 9 }, (_, j) => j * 8 + 8));
  }
  const s = new Solucionador(m);
  if (!s.carregar(dadas)) return 'dificil';
  const singlesOcultos = (): boolean => {
    let fez = false;
    for (const u of unidades) {
      for (let d = 1; d <= 9; d++) {
        let onde = -1, n = 0;
        for (const c of u) if (s.cand[c] & bit(d)) { n++; onde = c; }
        if (n === 1 && !s.valor[onde]) { if (!s.colocar(onde, d) || !s.propagar()) return false; fez = true; }
      }
    }
    return fez;
  };
  const pares = (): boolean => {
    let fez = false;
    for (const u of unidades) {
      const livres = u.filter((c) => !s.valor[c]);
      for (let a = 0; a < livres.length; a++) for (let b = a + 1; b < livres.length; b++) {
        const ca = s.cand[livres[a]];
        if (contar(ca) === 2 && ca === s.cand[livres[b]]) {
          for (const c of livres) if (c !== livres[a] && c !== livres[b] && (s.cand[c] & ca)) { s.cand[c] &= ~ca; fez = true; }
        }
      }
    }
    if (fez && !s.propagar()) return false;
    return fez;
  };
  const resolvido = () => s.valor.every((v) => v > 0);
  let usouPares = false;
  for (let passos = 0; passos < 200 && !resolvido(); passos++) {
    if (singlesOcultos()) continue;
    if (pares()) { usouPares = true; continue; }
    break;
  }
  if (!resolvido()) return 'dificil';
  return usouPares ? 'medio' : 'facil';
}

function gerarGaiolas(solucao: number[], a: Aleatorio): Gaiola[] {
  const dono = new Int16Array(81).fill(-1);
  const gaiolas: number[][] = [];
  const ordem = a.embaralhar(Array.from({ length: 81 }, (_, i) => i));
  for (const ini of ordem) {
    if (dono[ini] >= 0) continue;
    const alvo = 2 + a.inteiro(4);
    const casas = [ini];
    const usados = new Set([solucao[ini]]);
    dono[ini] = gaiolas.length;
    while (casas.length < alvo) {
      const borda = casas.flatMap(ortogonais).filter((c) => dono[c] < 0 && !usados.has(solucao[c]));
      if (!borda.length) break;
      const c = borda[a.inteiro(borda.length)];
      dono[c] = gaiolas.length;
      casas.push(c);
      usados.add(solucao[c]);
    }
    gaiolas.push(casas);
  }
  // Gaiolas de uma casa só se juntam a uma vizinha que não tenha o mesmo dígito.
  for (let k = 0; k < gaiolas.length; k++) {
    if (gaiolas[k].length !== 1) continue;
    const c = gaiolas[k][0];
    const opcoes = ortogonais(c)
      .map((v) => dono[v])
      .filter((g) => g !== k && gaiolas[g].length < 6 && !gaiolas[g].some((x) => solucao[x] === solucao[c]));
    if (!opcoes.length) continue;
    const alvo = opcoes[a.inteiro(opcoes.length)];
    gaiolas[alvo].push(c);
    dono[c] = alvo;
    gaiolas[k] = [];
  }
  return gaiolas.filter((g) => g.length).map((casas) => ({ casas, soma: casas.reduce((s, c) => s + solucao[c], 0) }));
}

/** Pontos Kropki ou XV coerentes com a solução, entre casas vizinhas. */
function gerarPontos(solucao: number[], regras: Regra[], a: Aleatorio): Ponto[] {
  const res: Ponto[] = [];
  for (let i = 0; i < 81; i++) {
    for (const j of [i + 1, i + 9]) {
      if (j >= 81 || (j === i + 1 && i % 9 === 8)) continue;
      const x = solucao[i], y = solucao[j];
      const opcoes: Ponto['tipo'][] = [];
      if (regras.includes('kropki')) {
        if (Math.abs(x - y) === 1) opcoes.push('branco');
        if (x === 2 * y || y === 2 * x) opcoes.push('preto');
      }
      if (regras.includes('xv')) {
        if (x + y === 10) opcoes.push('x');
        if (x + y === 5) opcoes.push('v');
      }
      if (opcoes.length && a.inteiro(100) < 70) res.push({ a: i, b: j, tipo: opcoes[a.inteiro(opcoes.length)] });
    }
  }
  return res;
}

/** Termômetros: caminhos de casas vizinhas (até na diagonal) com dígitos crescentes. */
function gerarTermometros(solucao: number[], a: Aleatorio): number[][] {
  const usado = new Uint8Array(81);
  const res: number[][] = [];
  const viz = (i: number) => {
    const r = Math.floor(i / 9), c = i % 9, v: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if ((dr || dc) && nr >= 0 && nr < 9 && nc >= 0 && nc < 9) v.push(nr * 9 + nc);
    }
    return v;
  };
  for (let tent = 0; tent < 200 && res.length < 5; tent++) {
    let atual = a.inteiro(81);
    if (usado[atual] || solucao[atual] > 4) continue;
    const t = [atual];
    while (t.length < 7) {
      const prox = viz(atual).filter((v) => !usado[v] && !t.includes(v) && solucao[v] > solucao[atual] && solucao[v] - solucao[atual] <= 3);
      if (!prox.length) break;
      atual = prox[a.inteiro(prox.length)];
      t.push(atual);
    }
    if (t.length >= 3) { t.forEach((c) => (usado[c] = 1)); res.push(t); }
  }
  return res;
}

/**
 * Palíndromos: linhas de casas vizinhas (até na diagonal) que se leem igual nos dois sentidos. Crescem a
 * partir da casa do meio, uma casa em cada ponta por vez, sempre com o mesmo dígito nas duas pontas.
 */
function gerarPalindromos(solucao: number[], a: Aleatorio, ocupadas: Set<number>): number[][] {
  const usado = new Uint8Array(81);
  for (const c of ocupadas) usado[c] = 1;
  const viz = (i: number) => {
    const r = Math.floor(i / 9), c = i % 9, v: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if ((dr || dc) && nr >= 0 && nr < 9 && nc >= 0 && nc < 9) v.push(nr * 9 + nc);
    }
    return v;
  };
  const res: number[][] = [];
  for (let tent = 0; tent < 400 && res.length < 4; tent++) {
    const meio = a.inteiro(81);
    if (usado[meio]) continue;
    let linha = [meio];
    const alvo = 2 + a.inteiro(3); // 2 a 4 pares: 5 a 9 casas
    for (let k = 0; k < alvo; k++) {
      const ini = linha[0], fim = linha[linha.length - 1];
      const opcoes: [number, number][] = [];
      for (const x of viz(ini)) {
        if (usado[x] || linha.includes(x)) continue;
        for (const y of viz(fim)) if (y !== x && !usado[y] && !linha.includes(y) && solucao[x] === solucao[y]) opcoes.push([x, y]);
      }
      if (!opcoes.length) break;
      const [x, y] = opcoes[a.inteiro(opcoes.length)];
      linha = [x, ...linha, y];
    }
    if (linha.length >= 5) { linha.forEach((c) => (usado[c] = 1)); res.push(linha); }
  }
  return res;
}

export interface PedidoSudoku {
  regras: Regra[];
  dificuldade: Dificuldade;
  semente: string;
  /** Tempo máximo em ms. */
  prazo?: number;
}

export const ERRO_IMPOSSIVEL = 'Não foi possível montar um puzzle com essas regras. Tire uma ou mais e tente de novo.';

/**
 * Combinações de regras globais sem nenhuma solução (conferido em 14/12/2026 com busca completa, sem prazo,
 * pelo contarSolucoes): qualquer partida que inclua uma delas é impossível.
 */
export const COMBINACOES_IMPOSSIVEIS: Regra[][] = [
  ['diagonais', 'anti-rei', 'anti-cavalo'],
  ['diagonais', 'anti-cavalo', 'nao-consecutivo'],
  ['diagonais', 'anti-rei', 'nao-consecutivo'],
];
/** A primeira combinação impossível contida nas regras, ou null. */
export const combinacaoImpossivel = (regras: readonly string[]): Regra[] | null =>
  COMBINACOES_IMPOSSIVEIS.find((c) => c.every((r) => regras.includes(r))) ?? null;

/**
 * Gera um Sudoku com solução única. A dificuldade pedida é perseguida pela
 * medida (`medirSudoku`, faixas em `FAIXAS_SUDOKU`): cada tentativa monta uma
 * grade nova e é medida; fica a primeira dentro da faixa ou, no fim do prazo,
 * a mais perto dela.
 */
export function gerarSudoku(p: PedidoSudoku): Quebra {
  const a = criarAleatorio(p.semente);
  const fim = Date.now() + (p.prazo ?? 4000);
  const killer = p.regras.includes('killer');
  const comPistas = p.regras.some((r) => REGRAS_PISTA.includes(r));
  const globais = p.regras.filter((r) => !REGRAS_PISTA.includes(r));
  if (combinacaoImpossivel(p.regras)) throw new Error(ERRO_IMPOSSIVEL);

  const faixa = FAIXAS_SUDOKU[p.dificuldade];
  /** Quanto a medida está longe da faixa pedida (0 = dentro). */
  const distancia = (m: Medida) =>
    (m.pontos < faixa.min ? faixa.min - m.pontos : m.pontos > faixa.max ? m.pontos - faixa.max : 0)
    + 4 * Math.max(0, faixa.supMin - m.suposicoes, m.suposicoes - faixa.supMax);
  /** Fecha o puzzle e devolve. */
  const finalizar = ([dadas, solucao, pistas, m]: [number[], number[], Pistas, Medida]): Quebra =>
    ({ regras: p.regras, dadas, solucao, dificuldade: nivelDaMedida(m), ...pistas, gaiolas: pistas.gaiolas ?? [] });
  let melhor: [number[], number[], Pistas, Medida] | null = null;
  let distMelhor = Infinity;
  let duracao = 0;
  for (;;) {
    // Sem tempo para outra tentativa inteira (pela duração da anterior): fica com a mais perto da faixa
    // (nunca devolve a grade cheia).
    if (melhor && Date.now() + Math.max(300, duracao) > fim) return finalizar(melhor);
    const inicio = Date.now();
    // 1. Solução completa que respeita as regras globais.
    // A busca com ordem sorteada às vezes cai num caminho muito longo (regras fortes como o não
    // consecutivo): recomeça com outra ordem em vez de desistir.
    const vazio = new Array<number>(81).fill(0);
    const solucao = new Array<number>(81).fill(0);
    let achou = false;
    for (let recomeco = 0; recomeco < 4 && !achou; recomeco++) {
      const s = new Solucionador(modelo(globais));
      if (!s.carregar(vazio)) throw new Error(ERRO_IMPOSSIVEL);
      try {
        if (!s.contar(1, a, solucao, Date.now() + 1200)) throw new Error(ERRO_IMPOSSIVEL);
        achou = true;
      } catch (e) {
        if ((e as Error).message !== 'prazo') throw e;
      }
    }
    if (!achou) throw new Error(ERRO_IMPOSSIVEL);

    // 2. Pistas desenhadas, coerentes com a solução.
    const pistas: Pistas = {
      gaiolas: killer ? gerarGaiolas(solucao, a) : [],
      pontos: p.regras.includes('kropki') || p.regras.includes('xv') ? gerarPontos(solucao, p.regras, a) : [],
      termometros: p.regras.includes('termometro') ? gerarTermometros(solucao, a) : [],
      palindromos: [],
      paridade: p.regras.includes('par-impar')
        ? a.embaralhar(Array.from({ length: 81 }, (_, i) => i)).slice(0, 14).map((c) => [c, solucao[c] % 2 ? 1 : 2] as [number, 1 | 2])
        : [],
    };
    if (p.regras.includes('palindromo')) pistas.palindromos = gerarPalindromos(solucao, a, new Set((pistas.termometros ?? []).flat()));
    const m = modelo(p.regras, pistas);
    const unidades = unidadesDaRegra(p.regras).map((u) => u.casas);
    const unica = (dadas: number[]) => {
      const sol = new Solucionador(m);
      if (!sol.carregar(dadas)) return false;
      try {
        // Teto por conferência: uma prova de unicidade longa demais (comum no Não consecutivo) gastava o
        // prazo inteiro da geração; estourou, o número fica na grade e a remoção segue com as outras casas.
        return sol.contar(2, undefined, undefined, Math.min(fim + 2000, Date.now() + 400), unidades) === 1;
      } catch {
        return false;
      }
    };
    const medir = (dadas: number[]) => medirSudoku(p.regras, dadas, pistas, solucao);
    const facil = p.dificuldade === 'facil';

    // 3. Tira dígitos (em pares simétricos) enquanto a solução continuar única. No Fácil, para antes de
    // passar do teto da faixa e de um piso de números dados; nos outros vai até não dar para tirar mais.
    const dadas = solucao.slice();
    const piso = facil ? (comPistas ? 8 : 28) : 0;
    const ordem = a.embaralhar(Array.from({ length: 41 }, (_, i) => i));
    let restam = 81;
    for (const i of ordem) {
      if (Date.now() > fim) break;
      if (restam <= piso) break;
      const j = 80 - i;
      const vi = dadas[i], vj = dadas[j];
      dadas[i] = 0; dadas[j] = 0;
      let fica = unica(dadas);
      if (fica && facil) {
        const m = medir(dadas);
        fica = !m.travou && m.suposicoes <= faixa.supMax && m.pontos <= faixa.max;
      }
      if (fica) restam -= i === j ? 1 : 2;
      else { dadas[i] = vi; dadas[j] = vj; }
    }
    // Cada número só saiu depois de a solução continuar única (se a conferência estoura o prazo, ele volta),
    // então a grade aqui é sempre de solução única: não precisa conferir de novo.
    // 4. Toda dica tem de ter explicação: onde a dedução trava, volta um número da solução.
    garantirLogica(p.regras, pistas, dadas, solucao, Date.now() + 2000);
    const med = medir(dadas);
    const dist = distancia(med);
    const conta = (d: number[]) => d.filter(Boolean).length;
    if (dist < distMelhor || (dist === distMelhor && melhor && conta(dadas) < conta(melhor[0]))) {
      melhor = [dadas, solucao, pistas, med];
      distMelhor = dist;
    }
    if (dist === 0 || Date.now() > fim) return finalizar(melhor!);
    duracao = Date.now() - inicio;
  }
}

/** Casas em conflito com alguma regra (para marcar erro), dada a grade atual. */
export function conflitos(regras: Regra[], grade: number[], pistasOuGaiolas: Pistas | Gaiola[] = []): Set<number> {
  const pistas = normalizar(pistasOuGaiolas);
  const m = modelo(regras, pistas);
  const erro = new Set<number>();
  for (let i = 0; i < 81; i++) {
    const d = grade[i];
    if (!d) continue;
    if (!(m.inicial[i] & bit(d))) erro.add(i);
    for (const v of m.vizinhos[i]) if (grade[v] === d) { erro.add(i); erro.add(v); }
    if (m.naoConsecutivo) for (const v of ortogonais(i)) if (grade[v] && Math.abs(grade[v] - d) === 1) { erro.add(i); erro.add(v); }
  }
  for (const p of m.pares) {
    const x = grade[p.a], y = grade[p.b];
    if (x && y && !(compativeis(p.tipo, x, true) & bit(y))) { erro.add(p.a); erro.add(p.b); }
  }
  for (const g of m.gaiolas) {
    const vals = g.casas.map((c) => grade[c]);
    const soma = vals.reduce((s, v) => s + v, 0);
    if (soma > g.soma || (vals.every((v) => v) && soma !== g.soma)) g.casas.forEach((c) => grade[c] && erro.add(c));
  }
  return erro;
}

/**
 * Candidatos (bits 1..9) de cada casa vazia, pelo que já está na grade e pelas regras extras:
 * cada par (termômetro, Kropki, XV) e cada gaiola do killer corta os dígitos que não têm parceiro
 * possível, repetindo até nada mudar. Num termômetro de N casas, a k-ésima fica entre k e 9 − N + k.
 * Não coloca dígito nem usa técnicas de Sudoku (isso é com o jogador).
 */
export function candidatos(regras: Regra[], grade: number[], pistasOuGaiolas: Pistas | Gaiola[] = []): number[] {
  const pistas = normalizar(pistasOuGaiolas);
  const m = modelo(regras, pistas);
  const mask = new Int32Array(81);
  for (let i = 0; i < 81; i++) {
    if (grade[i]) { mask[i] = bit(grade[i]); continue; }
    let k = m.inicial[i];
    for (const v of m.vizinhos[i]) if (grade[v]) k &= ~bit(grade[v]);
    if (m.naoConsecutivo) for (const v of ortogonais(i)) if (grade[v]) k &= ~(bit(grade[v] - 1) | bit(grade[v] + 1));
    mask[i] = k & TODOS;
  }
  const corta = (i: number, nova: number): boolean => {
    if (grade[i] || nova === mask[i]) return false;
    mask[i] = nova;
    return true;
  };
  for (let volta = 0, mudou = true; mudou && volta < 50; volta++) {
    mudou = false;
    for (const p of m.pares) {
      let podeA = 0, podeB = 0;
      for (let d = 1; d <= 9; d++) {
        if (mask[p.a] & bit(d) && compativeis(p.tipo, d, true) & mask[p.b]) podeA |= bit(d);
        if (mask[p.b] & bit(d) && compativeis(p.tipo, d, false) & mask[p.a]) podeB |= bit(d);
      }
      if (corta(p.a, mask[p.a] & podeA)) mudou = true;
      if (corta(p.b, mask[p.b] & podeB)) mudou = true;
    }
    for (const g of m.gaiolas) {
      // Para cada casa e dígito: existe um jeito de completar a gaiola sem repetir, somando certo?
      const casas = g.casas;
      const pode = new Int32Array(casas.length);
      const rec = (k: number, soma: number, usados: number, escolha: number[]) => {
        if (soma > g.soma) return;
        if (k === casas.length) {
          if (soma === g.soma) escolha.forEach((d, j) => (pode[j] |= bit(d)));
          return;
        }
        const mk = mask[casas[k]] & ~usados;
        for (let d = 1; d <= 9; d++) if (mk & bit(d)) { escolha.push(d); rec(k + 1, soma + d, usados | bit(d), escolha); escolha.pop(); }
      };
      rec(0, 0, 0, []);
      casas.forEach((c, j) => { if (corta(c, mask[c] & pode[j])) mudou = true; });
    }
  }
  const res = new Array<number>(81).fill(0);
  for (let i = 0; i < 81; i++) if (!grade[i]) res[i] = mask[i];
  return res;
}

export const NOMES_REGRAS: Record<Regra, { nome: string; descricao: string }> = {
  diagonais: { nome: 'Diagonais', descricao: 'As duas diagonais principais também não repetem dígitos.' },
  'anti-rei': { nome: 'Anti-rei', descricao: 'Casas que se tocam, até na diagonal, não têm o mesmo dígito.' },
  'anti-cavalo': { nome: 'Anti-cavalo', descricao: 'Casas a um salto de cavalo do xadrez não têm o mesmo dígito.' },
  'nao-consecutivo': { nome: 'Não consecutivo', descricao: 'Casas lado a lado nunca têm dígitos seguidos (como 4 e 5).' },
  killer: { nome: 'Killer', descricao: 'As gaiolas tracejadas somam o número do canto, sem repetir dígitos.' },
  kropki: { nome: 'Kropki', descricao: 'Bolinha branca: as duas casas têm dígitos seguidos. Bolinha preta: um é o dobro do outro.' },
  xv: { nome: 'XV', descricao: 'X entre duas casas: elas somam 10. V: somam 5.' },
  'par-impar': { nome: 'Par e ímpar', descricao: 'Casa com círculo tem dígito ímpar; com quadrado, par.' },
  termometro: { nome: 'Termômetro', descricao: 'Os dígitos sobem do bulbo (bola) até a ponta do termômetro.' },
  palindromo: { nome: 'Palíndromo', descricao: 'A linha roxa se lê igual nos dois sentidos: casas à mesma distância das pontas têm o mesmo dígito.' },
};

// --- Dica inteligente: a próxima jogada em passos curtos e visuais, sempre com a técnica explicada ---

/** Um passo da dica: o que olhar no tabuleiro e quais candidatos saem (ou, no último, o número a colocar). */
export interface PassoDica {
  /** Nome curto da técnica ("Único lugar", "Par", "X-wing", "Contradição"...). */
  tecnica: string;
  /** Como a técnica funciona, em poucas palavras (o mesmo texto em todo uso dela). */
  resumo: string;
  /** Uma ou duas frases curtas, ditas olhando para o tabuleiro ("nesta linha", "estas casas"). */
  frase: string;
  /** Áreas em destaque (linha, coluna, caixa, diagonal ou gaiola): fundo suave. */
  unidades: number[][];
  /** Casas do raciocínio (o par, o retângulo do X-wing, a cadeia): anel. */
  chave: number[];
  /** Candidatos que sustentam o raciocínio: [casa, dígito], em verde. */
  marcados: [number, number][];
  /** Candidatos que o passo elimina: [casa, dígito], em vermelho e riscados. */
  eliminadas: [number, number][];
  /** Candidatos de cada casa vazia antes do passo (bit d = dígito d). */
  candidatos: number[];
  /** Último passo: o número que a dedução coloca. */
  colocar?: { casa: number; digito: number };
}

export interface DicaSudoku {
  casa: number;
  digito: number;
  /** Técnica do último passo. */
  tecnica: string;
  passos: PassoDica[];
  /** As frases dos passos juntas (para leitores de tela e testes). */
  explicacao: string;
  /** Todas as casas-chave dos passos. */
  destaque: number[];
  /** Candidatos de cada casa vazia antes do primeiro passo. */
  candidatos: number[];
  /** Todas as notas eliminadas pelos passos. */
  eliminadas: [number, number][];
}

/** Como funciona cada técnica, em poucas palavras. */
export const RESUMOS: Record<string, string> = {
  'Único lugar': 'Cada número aparece uma vez em cada linha, coluna e caixa. Quando só sobra uma casa para ele numa delas, é ali.',
  'Último candidato': 'Quando todos os outros números já foram descartados numa casa, sobra um só.',
  Apontamento: 'Se, dentro de uma caixa, um número só cabe numa linha (ou coluna), ele vai estar nela. Então não pode estar no resto dessa linha.',
  'Redução caixa-linha': 'Se, numa linha (ou coluna), um número só cabe dentro de uma caixa, ele vai estar ali. Então não pode estar nas outras casas da caixa.',
  Par: 'Duas casas da mesma área que só aceitam os mesmos dois números ficam com eles, um em cada. Nenhuma outra casa da área pode ter esses números.',
  Trio: 'Três casas da mesma área que, juntas, só aceitam três números ficam com eles. Nenhuma outra casa da área pode ter esses números.',
  Quadra: 'Quatro casas da mesma área que, juntas, só aceitam quatro números ficam com eles. Nenhuma outra casa da área pode ter esses números.',
  'Par escondido': 'Se dois números, numa área, só cabem nas mesmas duas casas, essas casas são deles. Os outros candidatos dessas casas saem.',
  'Trio escondido': 'Se três números, numa área, só cabem nas mesmas três casas, essas casas são deles. Os outros candidatos dessas casas saem.',
  'X-wing': 'Se, em duas linhas, um número só cabe nas mesmas duas colunas, ele fica em cantos opostos desse retângulo. Seja qual for o par de cantos, as duas colunas já têm o número; então ele sai do resto delas.',
  Swordfish: 'É o X-wing com três linhas e três colunas: o número, nessas linhas, só cabe nessas colunas. As três colunas ficam com ele; então sai do resto delas.',
  Jellyfish: 'É o X-wing com quatro linhas e quatro colunas: o número, nessas linhas, só cabe nessas colunas. Então sai do resto delas.',
  'XY-wing': 'Três casas de dois candidatos: o pivô (X ou Y) vê duas pontas (X ou Z, e Y ou Z). Seja qual for o pivô, uma das pontas vira Z. Então quem vê as duas pontas não pode ter Z.',
  'XYZ-wing': 'Como o XY-wing, mas o pivô também aceita Z (X, Y ou Z). Seja como for, o Z fica no pivô ou numa ponta; então sai de quem vê as três casas.',
  'Cadeia X': 'Segue um número só, alternando dois tipos de elo: "se não está aqui, está ali" (as duas únicas casas dele numa área) e "se está aqui, não está ali". Uma das pontas da cadeia sempre tem o número; quem vê as duas pontas não pode ter.',
  'Cadeia XY': 'Uma fila de casas de dois candidatos, cada uma vendo a seguinte. Se a primeira não for Z, cada casa força a próxima até a última virar Z. Uma das pontas sempre é Z; quem vê as duas não pode ser Z.',
  Termômetro: 'Os números sobem do bulbo até a ponta. Um candidato que não tem como ser maior que a casa anterior (ou menor que a seguinte) sai.',
  Kropki: 'Bolinha branca: números seguidos. Bolinha preta: um é o dobro do outro. Um candidato sem parceiro possível na outra casa sai.',
  XV: 'X: as duas casas somam 10. V: somam 5. Um candidato sem parceiro possível na outra casa sai.',
  Palíndromo: 'A linha roxa se lê igual nos dois sentidos: as casas espelhadas têm o mesmo número. Um candidato que a casa espelhada não pode ter sai.',
  Killer: 'A gaiola soma o número do canto, sem repetir. Um candidato que não entra em nenhuma conta que feche a soma sai.',
  'Não consecutivo': 'Casas lado a lado nunca têm números seguidos. Se toda opção da vizinha proíbe um número, ele sai.',
  Contradição: 'Supõe um número numa casa e segue só as consequências obrigatórias, em que um número puxa o outro. Se isso termina em algo impossível, aquele número não pode estar ali.',
  Tentativa: 'Testa a opção até o fim: seguindo todas as possibilidades a partir dela, nenhuma fecha a grade. É o último recurso, quando nenhuma técnica mais curta resolve.',
};

type TipoUnidade = 'linha' | 'coluna' | 'caixa' | 'diagonal';
interface Unidade { tipo: TipoUnidade; casas: number[] }
const UNIDADES: Unidade[] = [
  ...Array.from({ length: 9 }, (_, l) => ({ tipo: 'linha' as const, casas: Array.from({ length: 9 }, (_, c) => l * 9 + c) })),
  ...Array.from({ length: 9 }, (_, c) => ({ tipo: 'coluna' as const, casas: Array.from({ length: 9 }, (_, l) => l * 9 + c) })),
  ...Array.from({ length: 9 }, (_, b) => ({
    tipo: 'caixa' as const,
    casas: Array.from({ length: 9 }, (_, k) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3)),
  })),
];
const LINHAS = UNIDADES.slice(0, 9), COLUNAS = UNIDADES.slice(9, 18), CAIXAS = UNIDADES.slice(18);
const DIAGONAIS: Unidade[] = [
  { tipo: 'diagonal', casas: Array.from({ length: 9 }, (_, k) => k * 10) },
  { tipo: 'diagonal', casas: Array.from({ length: 9 }, (_, k) => k * 8 + 8) },
];
const digitosDe = (m: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => m & bit(d));
const nesta = (t: TipoUnidade) => (t === 'linha' ? 'nesta linha' : t === 'coluna' ? 'nesta coluna' : t === 'caixa' ? 'nesta caixa' : 'nesta diagonal');
const da = (t: TipoUnidade) => (t === 'linha' ? 'da linha' : t === 'coluna' ? 'da coluna' : t === 'caixa' ? 'da caixa' : 'da diagonal');
const lista = (ds: number[]) => (ds.length === 1 ? `${ds[0]}` : `${ds.slice(0, -1).join(', ')} e ${ds[ds.length - 1]}`);
const listaOu = (ds: number[]) => (ds.length === 1 ? `${ds[0]}` : `${ds.slice(0, -1).join(', ')} ou ${ds[ds.length - 1]}`);
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
const unidadesDaRegra = (regras: Regra[]) => (regras.includes('diagonais') ? [...UNIDADES, ...DIAGONAIS] : UNIDADES);

/** Passo interno: `t` é o índice da técnica; `intro` vira um passo à parte antes dele (a suposição da contradição). */
type Passo = Omit<PassoDica, 'candidatos' | 'resumo'> & { t: number; intro?: Omit<Passo, 't' | 'intro'> };

/** Solucionador já carregado com a grade e os candidatos `m`. */
function carregarCandidatos(M: Modelo, grade: number[], m: number[]): Solucionador {
  const s = new Solucionador(M);
  for (let i = 0; i < 81; i++) {
    s.valor[i] = grade[i];
    s.cand[i] = grade[i] ? bit(grade[i]) : m[i];
  }
  return s;
}

/**
 * Supõe `d` na casa `c` e segue a propagação humana. Devolve a cadeia de casas colocadas e onde falhou,
 * ou null se não houve contradição. `permitidas` restringe as casas que a propagação pode colocar.
 */
function suporDigito(M: Modelo, unidades: number[][], grade: number[], m: number[], c: number, d: number, permitidas?: Set<number>) {
  const s = carregarCandidatos(M, grade, m);
  s.rastro = [];
  const ok = s.colocar(c, d) && s.propagarHumano(unidades, permitidas);
  return ok ? null : { cadeia: s.rastro.slice(1), falha: s.falha };
}

/**
 * Suposições "diretas": casas de dois candidatos (o falso) e dígitos com só dois lugares numa unidade (o
 * lugar falso). Se a suposição falsa leva ao impossível, o número sai na hora (último candidato ou único lugar).
 */
function suposicoesDiretas(cand: ArrayLike<number>, valor: ArrayLike<number>, unidades: number[][], solucao: number[]): [number, number][] {
  const res: [number, number][] = [];
  const visto = new Set<number>();
  const por = (c: number, d: number) => { if (!visto.has(c * 10 + d)) { visto.add(c * 10 + d); res.push([c, d]); } };
  for (let i = 0; i < 81; i++) {
    if (valor[i] || contar(cand[i]) !== 2) continue;
    for (let d = 1; d <= 9; d++) if (cand[i] & bit(d) && d !== solucao[i]) por(i, d);
  }
  for (const u of unidades) {
    for (let d = 1; d <= 9; d++) {
      let n = 0, ja = false;
      const onde: number[] = [];
      for (const c of u) { if (valor[c] === d) { ja = true; break; } if (cand[c] & bit(d)) { n++; onde.push(c); } }
      if (ja || n !== 2) continue;
      for (const c of onde) if (solucao[c] !== d) por(c, d);
    }
  }
  return res;
}

/**
 * Confere se a grade sai só com dedução curta, a mesma que a dica usa quando as técnicas clássicas não
 * bastam: singles, regras extras e, onde trava, uma suposição direta que leva ao impossível. Devolve -1,
 * a casa vazia com menos candidatos onde a dedução travou, ou -2 se estourou o prazo. O gerador usa isso
 * para que toda dica tenha explicação lógica curta.
 */
function travaLogica(M: Modelo, unidades: number[][], dadas: number[], solucao: number[], prazo: number): number {
  const s = new Solucionador(M);
  if (!s.carregar(dadas)) return -1;
  for (;;) {
    if (!s.propagarHumano(unidades)) return -1;
    if (s.valor.every((v) => v > 0)) return -1;
    if (eliminarIntermediarias(s, unidades)) continue;
    let vazia = -1;
    for (let i = 0; i < 81; i++) if (!s.valor[i] && (vazia < 0 || contar(s.cand[i]) < contar(s.cand[vazia]))) vazia = i;
    if (vazia < 0) return -1;
    if (Date.now() > prazo) return -2;
    let achou = false;
    for (const [i, d] of suposicoesDiretas(s.cand, s.valor, unidades, solucao)) {
      const salvo = s.copiar();
      const ok = s.colocar(i, d) && s.propagarHumano(unidades);
      s.restaurar(salvo);
      if (!ok) { s.cand[i] &= ~bit(d); achou = true; break; }
    }
    if (!achou) return vazia;
  }
}

/**
 * Medida de dificuldade (22/12/2026). Resolve como uma pessoa, sempre com a técnica mais simples que
 * ainda anda, e conta o esforço:
 * - singles (último candidato, único lugar) e as regras extras aplicadas direto: grátis;
 * - `tecnicas`: voltas que precisaram de apontamento, redução caixa-linha, par ou par escondido;
 * - `suposicoes`: voltas em que nada disso bastou e foi preciso supor um número (casa de dois candidatos ou
 *   dígito com dois lugares) e seguir até o impossível, que é o que a dica chama de contradição.
 * `pontos` = tecnicas + 4 × suposicoes. `travou`: nem a suposição direta anda (o gerador devolve números).
 */
export interface Medida { tecnicas: number; suposicoes: number; pontos: number; travou: boolean }

function eliminarIntermediarias(s: Solucionador, unidades: number[][]): boolean {
  let fez = false;
  const tira = (c: number, m: number) => { if (!s.valor[c] && s.cand[c] & m) { s.cand[c] &= ~m; fez = true; } };
  // Apontamento e redução caixa-linha.
  for (const cx of CAIXAS) for (const u of [...LINHAS, ...COLUNAS]) {
    const dentro = cx.casas.filter((c) => u.casas.includes(c));
    if (dentro.length !== 3) continue;
    for (let d = 1; d <= 9; d++) {
      const b = bit(d);
      const naCaixa = cx.casas.filter((c) => !s.valor[c] && s.cand[c] & b);
      const naLinha = u.casas.filter((c) => !s.valor[c] && s.cand[c] & b);
      if (naCaixa.length >= 2 && naCaixa.every((c) => dentro.includes(c))) for (const c of u.casas) if (!dentro.includes(c)) tira(c, b);
      if (naLinha.length >= 2 && naLinha.every((c) => dentro.includes(c))) for (const c of cx.casas) if (!dentro.includes(c)) tira(c, b);
    }
  }
  // Par nu e par escondido.
  for (const u of unidades) {
    const livres = u.filter((c) => !s.valor[c]);
    for (let a = 0; a < livres.length; a++) for (let b = a + 1; b < livres.length; b++) {
      const ca = s.cand[livres[a]];
      if (contar(ca) === 2 && ca === s.cand[livres[b]]) for (const c of livres) if (c !== livres[a] && c !== livres[b]) tira(c, ca);
    }
    const lugares = new Array<number[]>(10);
    for (let d = 1; d <= 9; d++) lugares[d] = livres.filter((c) => s.cand[c] & bit(d));
    for (let d = 1; d <= 9; d++) for (let e = d + 1; e <= 9; e++) {
      const ld = lugares[d], le = lugares[e];
      if (ld.length === 2 && le.length === 2 && ld[0] === le[0] && ld[1] === le[1]) {
        const so = bit(d) | bit(e);
        for (const c of ld) if (s.cand[c] & ~so) { s.cand[c] &= so; fez = true; }
      }
    }
  }
  return fez;
}

export function medirSudoku(regras: Regra[], dadas: number[], pistas: Pistas | Gaiola[], solucao: number[]): Medida {
  const M = modelo(regras, normalizar(pistas));
  const unidades = unidadesDaRegra(regras).map((u) => u.casas);
  const s = new Solucionador(M);
  const r: Medida = { tecnicas: 0, suposicoes: 0, pontos: 0, travou: false };
  const fechar = () => { r.pontos = r.tecnicas + 4 * r.suposicoes; return r; };
  if (!s.carregar(dadas)) return fechar();
  for (let volta = 0; volta < 300; volta++) {
    if (!s.propagarHumano(unidades)) return fechar();
    if (s.valor.every((v) => v > 0)) return fechar();
    if (eliminarIntermediarias(s, unidades)) { r.tecnicas++; continue; }
    let achou = false;
    for (const [i, d] of suposicoesDiretas(s.cand, s.valor, unidades, solucao)) {
      const salvo = s.copiar();
      const ok = s.colocar(i, d) && s.propagarHumano(unidades);
      s.restaurar(salvo);
      if (!ok) { s.cand[i] &= ~bit(d); achou = true; break; }
    }
    if (!achou) { r.travou = true; return fechar(); }
    r.suposicoes++;
  }
  return fechar();
}

/**
 * Faixas de cada nível pela medida (22/12/2026, pedido do André: tudo mais difícil). O Fácil fica onde
 * estava o Médio (precisa de apontamento ou par, sem suposição); o Médio pede de 1 a 3 suposições curtas;
 * o Difícil, 18 pontos ou mais com pelo menos 3 suposições.
 */
export const FAIXAS_SUDOKU: Record<Dificuldade, { min: number; max: number; supMin: number; supMax: number }> = {
  facil: { min: 1, max: 4, supMin: 0, supMax: 0 },
  medio: { min: 8, max: 15, supMin: 1, supMax: 3 },
  dificil: { min: 18, max: Infinity, supMin: 3, supMax: Infinity },
};
/** Nível em que a medida cai (o mais alto cuja faixa ela alcança). */
export function nivelDaMedida(m: Medida): Dificuldade {
  if (m.pontos >= FAIXAS_SUDOKU.dificil.min && m.suposicoes >= FAIXAS_SUDOKU.dificil.supMin) return 'dificil';
  if (m.suposicoes > 0 || m.pontos > FAIXAS_SUDOKU.facil.max) return 'medio';
  return 'facil';
}

/** Deixa a grade explicável por dedução: põe de volta números da solução onde a dedução trava. */
function garantirLogica(regras: Regra[], pistas: Pistas, dadas: number[], solucao: number[], prazo: number): void {
  const M = modelo(regras, pistas);
  const unidades = unidadesDaRegra(regras).map((u) => u.casas);
  for (let volta = 0; volta < 81; volta++) {
    const c = travaLogica(M, unidades, dadas, solucao, prazo);
    if (c < 0) return;
    dadas[c] = solucao[c];
  }
}

/**
 * Dica inteligente: parte dos candidatos de cada casa (pelos números da grade e pelas regras extras),
 * procura uma dedução válida e a devolve em passos. Cada passo de eliminação usa uma técnica, da mais
 * simples à mais longa: apontamento, caixa-linha, regras extras, par, par escondido, trio, trio escondido,
 * quadra, X-wing, XY-wing, XYZ-wing, Swordfish, Jellyfish, cadeia X, cadeia XY e contradição. A cada
 * volta escolhe a mais simples que já destrava um número (sem pular para as cadeias), senão a mais simples
 * de todas. O último passo coloca o número (único lugar numa unidade ou último candidato). O gerador
 * garante que todo puzzle sai só com essas técnicas; a "Tentativa" só aparece em partidas antigas.
 * A grade não pode ter número errado.
 */
export function dicaSudoku(regras: Regra[], grade: number[], pistas: Pistas | Gaiola[], solucao: number[]): DicaSudoku | null {
  if (grade.every((v) => v)) return null;
  const fim = Date.now() + 2500;
  const P = normalizar(pistas);
  const M = modelo(regras, P);
  const inicial = candidatos(regras, grade, P);
  const classico = candidatos(regras.includes('diagonais') ? ['diagonais'] : [], grade);
  const unidades = unidadesDaRegra(regras);
  const casasUnid = unidades.map((u) => u.casas);
  const vazia = (c: number) => !grade[c];
  // Casas que se veem pelas regras básicas (linha, coluna, caixa e diagonais): bastam para as asas e cadeias.
  const unidadesDe: Unidade[][] = Array.from({ length: 81 }, (_, i) => unidades.filter((u) => u.casas.includes(i)));
  const veemSet: Set<number>[] = Array.from({ length: 81 }, (_, i) => new Set(unidadesDe[i].flatMap((u) => u.casas).filter((c) => c !== i)));
  const veem = (a: number, b: number) => veemSet[a].has(b);
  const extras = regras.length > 0;

  /** Número que dá para colocar com os candidatos `m`, ou null. Ordem: único lugar na caixa, na linha ou coluna, último candidato. */
  function colocacao(m: number[], depois: boolean): Passo | null {
    const ordem = [...CAIXAS, ...LINHAS, ...COLUNAS, ...(regras.includes('diagonais') ? DIAGONAIS : [])];
    for (const u of ordem) {
      for (let d = 1; d <= 9; d++) {
        if (u.casas.some((c) => grade[c] === d)) continue;
        const onde = u.casas.filter((c) => vazia(c) && m[c] & bit(d));
        if (onde.length !== 1 || solucao[onde[0]] !== d) continue;
        const c = onde[0];
        // As regras extras ajudam quando, só com linha, coluna e caixa, haveria outro lugar.
        const porRegra = !depois && extras && u.casas.filter((x) => vazia(x) && classico[x] & bit(d)).length > 1;
        return {
          t: -1, tecnica: 'Único lugar',
          frase: `${depois ? 'Agora, este' : 'Este'} é o único lugar possível para o ${d} ${nesta(u.tipo)}${porRegra ? ', contando as regras extras' : ''}.`,
          unidades: [u.casas], chave: [c], marcados: [[c, d]], eliminadas: [], colocar: { casa: c, digito: d },
        };
      }
    }
    for (let i = 0; i < 81; i++) {
      if (!vazia(i) || contar(m[i]) !== 1) continue;
      const d = menorDigito(m[i]);
      if (d !== solucao[i]) continue;
      const porRegra = !depois && extras && contar(classico[i]) > 1;
      return {
        t: -1, tecnica: 'Último candidato',
        frase: depois ? `Agora só o ${d} cabe nesta casa.`
          : `Só o ${d} cabe nesta casa: os outros números já estão na linha, na coluna ou na caixa${porRegra ? ', ou as regras extras proíbem' : ''}.`,
        unidades: unidadesDe[i].filter((u) => u.tipo !== 'diagonal').map((u) => u.casas), chave: [i], marcados: [[i, d]], eliminadas: [], colocar: { casa: i, digito: d },
      };
    }
    return null;
  }

  /** O mesmo número no mesmo lugar ainda sai com os candidatos `m`? (único lugar numa unidade da casa ou último candidato) */
  function colocacaoEm(m: number[], casa: number, d: number): Passo | null {
    const ordem = [...unidadesDe[casa]].sort((a, b) => ['caixa', 'linha', 'coluna', 'diagonal'].indexOf(a.tipo) - ['caixa', 'linha', 'coluna', 'diagonal'].indexOf(b.tipo));
    for (const u of ordem) {
      const onde = u.casas.filter((c) => vazia(c) && m[c] & bit(d));
      if (onde.length === 1 && onde[0] === casa) {
        return { t: -1, tecnica: 'Único lugar', frase: `Agora, este é o único lugar possível para o ${d} ${nesta(u.tipo)}.`, unidades: [u.casas], chave: [casa], marcados: [[casa, d]], eliminadas: [], colocar: { casa, digito: d } };
      }
    }
    if (m[casa] === bit(d)) {
      return { t: -1, tecnica: 'Último candidato', frase: `Agora só o ${d} cabe nesta casa.`, unidades: unidadesDe[casa].filter((u) => u.tipo !== 'diagonal').map((u) => u.casas), chave: [casa], marcados: [[casa, d]], eliminadas: [], colocar: { casa, digito: d } };
    }
    return null;
  }

  type SemT = Omit<Passo, 't'>;

  // --- Técnicas que só eliminam candidatos. Cada uma devolve todos os casos possíveis. ---
  function* apontamento(m: number[]): Generator<SemT> {
    for (const cx of CAIXAS) for (let d = 1; d <= 9; d++) {
      const onde = cx.casas.filter((c) => vazia(c) && m[c] & bit(d));
      if (onde.length < 2) continue;
      for (const u of [...LINHAS, ...COLUNAS]) {
        if (!onde.every((c) => u.casas.includes(c))) continue;
        const fora = u.casas.filter((c) => vazia(c) && !cx.casas.includes(c) && m[c] & bit(d));
        if (!fora.length) continue;
        yield {
          tecnica: 'Apontamento',
          frase: `Nesta caixa, o ${d} só cabe ${nesta(u.tipo)}. Então ele sai do resto ${da(u.tipo)}.`,
          unidades: [cx.casas, u.casas], chave: onde, marcados: onde.map((c) => [c, d]), eliminadas: fora.map((c) => [c, d]),
        };
      }
    }
  }
  function* caixaLinha(m: number[]): Generator<SemT> {
    for (const u of [...LINHAS, ...COLUNAS]) for (let d = 1; d <= 9; d++) {
      const onde = u.casas.filter((c) => vazia(c) && m[c] & bit(d));
      if (onde.length < 2) continue;
      const cx = CAIXAS.find((b) => onde.every((c) => b.casas.includes(c)));
      if (!cx) continue;
      const fora = cx.casas.filter((c) => vazia(c) && !u.casas.includes(c) && m[c] & bit(d));
      if (!fora.length) continue;
      yield {
        tecnica: 'Redução caixa-linha',
        frase: `${maiuscula(nesta(u.tipo))}, o ${d} só cabe dentro desta caixa. Então ele sai das outras casas da caixa.`,
        unidades: [u.casas, cx.casas], chave: onde, marcados: onde.map((c) => [c, d]), eliminadas: fora.map((c) => [c, d]),
      };
    }
  }
  /** Regras extras sobre os candidatos atuais: termômetro, Kropki, XV, gaiolas do killer e não consecutivo. */
  function* regraExtra(m: number[]): Generator<SemT> {
    const NOME: Record<Par['tipo'], string> = { menor: 'Termômetro', branco: 'Kropki', preto: 'Kropki', x: 'XV', v: 'XV', igual: 'Palíndromo' };
    const REL: Record<Par['tipo'], string> = {
      menor: 'os números sobem do bulbo até a ponta', branco: 'na bolinha branca, as duas casas têm números seguidos',
      preto: 'na bolinha preta, um número é o dobro do outro', x: 'no X, as duas casas somam 10', v: 'no V, as duas casas somam 5',
      igual: 'no palíndromo, as casas espelhadas têm o mesmo número',
    };
    const ladoDe = (m: number[], c: number) => (grade[c] ? bit(grade[c]) : m[c]);
    for (const p of M.pares) {
      for (const [x, y, ladoA] of [[p.a, p.b, true], [p.b, p.a, false]] as const) {
        if (!vazia(x)) continue;
        // Dígitos de x que têm parceiro em y.
        let pode = 0;
        for (let d = 1; d <= 9; d++) if (m[x] & bit(d) && compativeis(p.tipo, d, ladoA) & ladoDe(m, y)) pode |= bit(d);
        const sai = digitosDe(m[x] & ~pode);
        if (!sai.length) continue;
        const ds = digitosDe(ladoDe(m, y));
        let motivo: string;
        if (p.tipo === 'igual') {
          motivo = `a casa espelhada só pode ser ${listaOu(ds)}, então esta não pode ser ${lista(sai)}`;
        } else if (p.tipo === 'menor') {
          motivo = ladoA ? `a casa seguinte é no máximo ${Math.max(...ds)}, então esta não pode ser ${lista(sai)}`
            : `a casa anterior é no mínimo ${Math.min(...ds)}, então esta não pode ser ${lista(sai)}`;
        } else {
          motivo = `a outra casa só pode ser ${listaOu(ds)}, e com nenhum deles ${sai.length > 1 ? `${lista(sai)} cumprem` : `o ${sai[0]} cumpre`} a regra. Então ${sai.length > 1 ? 'saem' : 'sai'} daqui`;
        }
        yield {
          tecnica: NOME[p.tipo],
          frase: `${maiuscula(REL[p.tipo])}: ${motivo}.`,
          unidades: [], chave: [x, y], marcados: vazia(y) ? ds.map((d) => [y, d] as [number, number]) : [], eliminadas: sai.map((d) => [x, d]),
        };
      }
    }
    for (const g of M.gaiolas) {
      const casas = g.casas;
      const pode = new Int32Array(casas.length);
      const rec = (k: number, soma: number, usados: number, escolha: number[]) => {
        if (soma > g.soma) return;
        if (k === casas.length) {
          if (soma === g.soma) escolha.forEach((d, j) => (pode[j] |= bit(d)));
          return;
        }
        const mk = ladoDe(m, casas[k]) & ~usados;
        for (let d = 1; d <= 9; d++) if (mk & bit(d)) { escolha.push(d); rec(k + 1, soma + d, usados | bit(d), escolha); escolha.pop(); }
      };
      rec(0, 0, 0, []);
      const elim: [number, number][] = [];
      casas.forEach((c, j) => { if (vazia(c)) for (const d of digitosDe(m[c] & ~pode[j])) elim.push([c, d]); });
      if (!elim.length) continue;
      const ds = [...new Set(elim.map((e) => e[1]))].sort();
      yield {
        tecnica: 'Killer',
        frase: `Esta gaiola soma ${g.soma} sem repetir. Com os candidatos das casas dela, ${ds.length > 1 ? `${lista(ds)} não entram` : `o ${ds[0]} não entra`} em nenhuma conta que feche a soma nas casas marcadas.`,
        unidades: [casas], chave: [...new Set(elim.map((e) => e[0]))], marcados: [], eliminadas: elim,
      };
    }
    if (M.naoConsecutivo) {
      for (let b = 0; b < 81; b++) {
        if (!vazia(b)) continue;
        for (const a of ortogonais(b)) {
          if (!vazia(a)) continue;
          let proibe = TODOS;
          for (const y of digitosDe(m[a])) proibe &= (y > 1 ? bit(y - 1) : 0) | (y < 9 ? bit(y + 1) : 0);
          const sai = digitosDe(m[b] & proibe);
          if (!sai.length) continue;
          const ds = digitosDe(m[a]);
          yield {
            tecnica: 'Não consecutivo',
            frase: `Casas lado a lado não têm números seguidos. A vizinha só pode ser ${listaOu(ds)}, e ${ds.length > 1 ? 'qualquer um deles' : 'isso'} proíbe ${sai.length > 1 ? `${lista(sai)}` : `o ${sai[0]}`} nesta casa.`,
            unidades: [], chave: [b, a], marcados: ds.map((d) => [a, d] as [number, number]), eliminadas: sai.map((d) => [b, d]),
          };
        }
      }
    }
  }
  /** Par, trio ou quadra nus: N casas de uma unidade que, juntas, só aceitam N dígitos. */
  function* conjuntoNu(m: number[], n: 2 | 3 | 4): Generator<SemT> {
    const nomes = { 2: ['Par', 'Estas duas casas', 'esses dois números saem'], 3: ['Trio', 'Estas três casas', 'esses números saem'], 4: ['Quadra', 'Estas quatro casas', 'esses números saem'] } as const;
    for (const u of unidades) {
      const vazias = u.casas.filter((c) => vazia(c) && contar(m[c]) >= 2 && contar(m[c]) <= n);
      if (vazias.length < n) continue;
      const escolher = (ini: number, sel: number[]): number[][] => (sel.length === n ? [sel] : vazias.slice(ini).flatMap((c, k) => escolher(ini + k + 1, [...sel, c])));
      for (const sel of escolher(0, [])) {
        const uniao = sel.reduce((t, c) => t | m[c], 0);
        if (contar(uniao) !== n) continue;
        const ds = digitosDe(uniao);
        const elim: [number, number][] = [];
        for (const c of u.casas) if (vazia(c) && !sel.includes(c)) for (const d of ds) if (m[c] & bit(d)) elim.push([c, d]);
        if (!elim.length) continue;
        const [tec, quem, sai] = nomes[n];
        yield {
          tecnica: tec,
          frase: `${quem} só aceitam ${lista(ds)}. Então ${sai} do resto ${da(u.tipo)}.`,
          unidades: [u.casas], chave: sel, marcados: sel.flatMap((c) => digitosDe(m[c]).map((d) => [c, d] as [number, number])), eliminadas: elim,
        };
      }
    }
  }
  /** Par ou trio escondido: N dígitos que, numa unidade, só cabem nas mesmas N casas. */
  function* escondido(m: number[], n: 2 | 3): Generator<SemT> {
    for (const u of unidades) {
      const lugares = new Map<number, number>();
      for (let d = 1; d <= 9; d++) {
        if (u.casas.some((c) => grade[c] === d)) continue;
        let mask = 0, k = 0;
        u.casas.forEach((c, j) => { if (vazia(c) && m[c] & bit(d)) { mask |= 1 << j; k++; } });
        if (k >= 2 && k <= n) lugares.set(d, mask);
      }
      const ds = [...lugares.keys()];
      const escolher = (ini: number, sel: number[]): number[][] => (sel.length === n ? [sel] : ds.slice(ini).flatMap((d, k) => escolher(ini + k + 1, [...sel, d])));
      for (const sel of escolher(0, [])) {
        const mask = sel.reduce((t, d) => t | lugares.get(d)!, 0);
        if (contar(mask) !== n) continue;
        const casas = u.casas.filter((_, j) => mask & (1 << j));
        const conj = sel.reduce((t, d) => t | bit(d), 0);
        const elim: [number, number][] = [];
        for (const c of casas) for (const d of digitosDe(m[c] & ~conj)) elim.push([c, d]);
        if (!elim.length) continue;
        yield {
          tecnica: n === 2 ? 'Par escondido' : 'Trio escondido',
          frase: `${maiuscula(nesta(u.tipo))}, ${n === 2 ? `o ${sel[0]} e o ${sel[1]} só cabem nestas duas casas` : `${lista(sel)} só cabem nestas três casas`}. Então os outros candidatos saem delas.`,
          unidades: [u.casas], chave: casas, marcados: casas.flatMap((c) => sel.filter((d) => m[c] & bit(d)).map((d) => [c, d] as [number, number])), eliminadas: elim,
        };
      }
    }
  }
  /** X-wing (2), Swordfish (3) e Jellyfish (4): o dígito, em N linhas, só cabe nas mesmas N colunas (ou o contrário). */
  function* peixe(m: number[], n: 2 | 3 | 4): Generator<SemT> {
    const nome = n === 2 ? 'X-wing' : n === 3 ? 'Swordfish' : 'Jellyfish';
    const num = n === 2 ? 'duas' : n === 3 ? 'três' : 'quatro';
    for (const porLinha of [true, false]) for (let d = 1; d <= 9; d++) {
      const base = porLinha ? LINHAS : COLUNAS, cruz = porLinha ? COLUNAS : LINHAS;
      const pos = base.map((u) => u.casas.filter((c) => vazia(c) && m[c] & bit(d)).map((c) => (porLinha ? c % 9 : Math.floor(c / 9))));
      const aptas = pos.map((p, k) => (p.length >= 2 && p.length <= n ? k : -1)).filter((k) => k >= 0);
      if (aptas.length < n) continue;
      const escolher = (ini: number, sel: number[]): number[][] => (sel.length === n ? [sel] : aptas.slice(ini).flatMap((k, j) => escolher(ini + j + 1, [...sel, k])));
      for (const sel of escolher(0, [])) {
        const cols = [...new Set(sel.flatMap((k) => pos[k]))];
        if (cols.length !== n) continue;
        const elim: [number, number][] = [];
        for (const k of cols) for (const c of cruz[k].casas) {
          const b = porLinha ? Math.floor(c / 9) : c % 9;
          if (!sel.includes(b) && vazia(c) && m[c] & bit(d)) elim.push([c, d]);
        }
        if (!elim.length) continue;
        const chave = sel.flatMap((k) => base[k].casas.filter((c) => vazia(c) && m[c] & bit(d)));
        const t = porLinha ? 'linhas' : 'colunas', o = porLinha ? 'colunas' : 'linhas';
        yield {
          tecnica: nome,
          frase: `Nestas ${num} ${t}, o ${d} só cabe nas mesmas ${num} ${o}. Então ele sai do resto dessas ${o}.`,
          unidades: [...sel.map((k) => base[k].casas), ...cols.map((k) => cruz[k].casas)], chave, marcados: chave.map((c) => [c, d]), eliminadas: elim,
        };
      }
    }
  }
  /** XY-wing: o pivô (X ou Y) vê duas pontas (X ou Z, Y ou Z); de todo jeito uma ponta é Z. */
  function* xyWing(m: number[]): Generator<SemT> {
    const duplas = Array.from({ length: 81 }, (_, i) => i).filter((i) => vazia(i) && contar(m[i]) === 2);
    for (const p of duplas) {
      const [x, y] = digitosDe(m[p]);
      const vistas = duplas.filter((c) => veem(p, c));
      for (const a of vistas) for (const b of vistas) {
        if (a >= b) continue;
        const ma = m[a], mb = m[b];
        if (ma === m[p] || mb === m[p] || ma === mb) continue;
        const z = ma & mb & ~m[p];
        if (contar(z) !== 1) continue;
        if (!((ma & bit(x) && mb & bit(y)) || (ma & bit(y) && mb & bit(x)))) continue;
        if ((ma | mb | m[p]) !== (m[p] | z)) continue;
        const dz = menorDigito(z);
        const elim: [number, number][] = [];
        for (let c = 0; c < 81; c++) if (c !== a && c !== b && c !== p && vazia(c) && m[c] & z && veem(c, a) && veem(c, b)) elim.push([c, dz]);
        if (!elim.length) continue;
        yield {
          tecnica: 'XY-wing',
          frase: `A casa do meio é ${x} ou ${y}, e de um jeito ou de outro uma das pontas vira ${dz}. Então o ${dz} sai das casas que veem as duas pontas.`,
          unidades: [], chave: [p, a, b], marcados: [[a, dz], [b, dz], [p, x], [p, y]], eliminadas: elim,
        };
      }
    }
  }
  /** XYZ-wing: pivô com X, Y e Z; pontas X ou Z e Y ou Z, as duas vendo o pivô. */
  function* xyzWing(m: number[]): Generator<SemT> {
    const duplas = Array.from({ length: 81 }, (_, i) => i).filter((i) => vazia(i) && contar(m[i]) === 2);
    for (let p = 0; p < 81; p++) {
      if (!vazia(p) || contar(m[p]) !== 3) continue;
      const pontas = duplas.filter((c) => veem(p, c) && (m[c] & ~m[p]) === 0);
      for (const a of pontas) for (const b of pontas) {
        if (a >= b || m[a] === m[b]) continue;
        const z = m[a] & m[b];
        if (contar(z) !== 1) continue;
        const dz = menorDigito(z);
        const elim: [number, number][] = [];
        for (let c = 0; c < 81; c++) if (c !== a && c !== b && c !== p && vazia(c) && m[c] & z && veem(c, a) && veem(c, b) && veem(c, p)) elim.push([c, dz]);
        if (!elim.length) continue;
        yield {
          tecnica: 'XYZ-wing',
          frase: `A casa do meio pode ser ${listaOu(digitosDe(m[p]))}; as pontas, ${listaOu(digitosDe(m[a]))} e ${listaOu(digitosDe(m[b]))}. Seja como for, o ${dz} fica numa dessas três casas. Então ele sai de quem vê as três.`,
          unidades: [], chave: [p, a, b], marcados: [[p, dz], [a, dz], [b, dz]], eliminadas: elim,
        };
      }
    }
  }
  /** Cadeia X: um dígito só, elos fortes (os dois únicos lugares numa unidade) alternando com elos fracos. */
  function* cadeiaX(m: number[]): Generator<SemT> {
    for (let d = 1; d <= 9; d++) {
      const forte = new Map<number, Set<number>>();
      for (const u of unidades) {
        if (u.casas.some((c) => grade[c] === d)) continue;
        const onde = u.casas.filter((c) => vazia(c) && m[c] & bit(d));
        if (onde.length !== 2) continue;
        const [a, b] = onde;
        if (!forte.has(a)) forte.set(a, new Set());
        if (!forte.has(b)) forte.set(b, new Set());
        forte.get(a)!.add(b); forte.get(b)!.add(a);
      }
      const nos = [...forte.keys()];
      const achados: number[][] = [];
      let visitas = 0;
      const seguir = (cadeia: number[]) => {
        if (++visitas > 20000 || achados.length > 30) return;
        const ultimo = cadeia[cadeia.length - 1];
        if (cadeia.length % 2 === 0) {
          // Terminou num elo forte: se tiver 4 casas ou mais, as pontas têm o dígito.
          if (cadeia.length >= 4) achados.push(cadeia);
          if (cadeia.length >= 8) return;
          for (const prox of nos) if (!cadeia.includes(prox) && veem(ultimo, prox)) seguir([...cadeia, prox]);
        } else {
          for (const prox of forte.get(ultimo) ?? []) if (!cadeia.includes(prox)) seguir([...cadeia, prox]);
        }
      };
      for (const a of nos) seguir([a]);
      achados.sort((x, y) => x.length - y.length);
      const vistos = new Set<string>();
      for (const cadeia of achados) {
        const a = cadeia[0], b = cadeia[cadeia.length - 1];
        const elim: [number, number][] = [];
        for (let c = 0; c < 81; c++) if (!cadeia.includes(c) && vazia(c) && m[c] & bit(d) && veem(c, a) && veem(c, b)) elim.push([c, d]);
        if (!elim.length) continue;
        const k = elim.map((e) => e[0]).join(',');
        if (vistos.has(k)) continue;
        vistos.add(k);
        yield {
          tecnica: 'Cadeia X',
          frase: `Siga o ${d} pelas casas marcadas: se não está na primeira, está na segunda; se está na segunda, não está na terceira; e assim até a última. Uma das pontas tem o ${d}, então ele sai das casas que veem as duas.`,
          unidades: [], chave: cadeia, marcados: cadeia.map((c) => [c, d]), eliminadas: elim,
        };
      }
    }
  }
  /** Cadeia XY: casas de dois candidatos, cada uma vendo a seguinte; se a primeira não é Z, a última é. */
  function* cadeiaXY(m: number[]): Generator<SemT> {
    const duplas = Array.from({ length: 81 }, (_, i) => i).filter((i) => vazia(i) && contar(m[i]) === 2);
    const achados: { cadeia: number[]; z: number }[] = [];
    let visitas = 0;
    const seguir = (cadeia: number[], sai: number, z: number) => {
      if (++visitas > 30000 || achados.length > 40) return;
      const ultimo = cadeia[cadeia.length - 1];
      if (cadeia.length >= 4 && sai === z) { achados.push({ cadeia, z }); return; }
      if (cadeia.length >= 8) return;
      for (const prox of duplas) {
        if (cadeia.includes(prox) || !veem(ultimo, prox) || !(m[prox] & bit(sai))) continue;
        seguir([...cadeia, prox], menorDigito(m[prox] & ~bit(sai)), z);
      }
    };
    for (const a of duplas) for (const z of digitosDe(m[a])) seguir([a], menorDigito(m[a] & ~bit(z)), z);
    achados.sort((x, y) => x.cadeia.length - y.cadeia.length);
    const vistos = new Set<string>();
    for (const { cadeia, z } of achados) {
      const a = cadeia[0], b = cadeia[cadeia.length - 1];
      const elim: [number, number][] = [];
      for (let c = 0; c < 81; c++) if (!cadeia.includes(c) && vazia(c) && m[c] & bit(z) && veem(c, a) && veem(c, b)) elim.push([c, z]);
      if (!elim.length) continue;
      const k = `${z}|${elim.map((e) => e[0]).join(',')}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      yield {
        tecnica: 'Cadeia XY',
        frase: `Se a primeira casa marcada não for ${z}, ela força a seguinte, que força a outra, até a última virar ${z}. Uma das pontas é ${z}, então ele sai das casas que veem as duas.`,
        unidades: [], chave: cadeia, marcados: [[a, z], [b, z]], eliminadas: elim,
      };
    }
  }

  /** Frase e destaque do que deu errado na suposição. */
  function explicarFalha(f: Falha | null, m: number[]): { frase: string; casas: number[]; unidade?: number[] } {
    if (!f) return { frase: 'Mas aí a grade fica sem saída.', casas: [] };
    switch (f.tipo) {
      case 'vazia': {
        const ds = digitosDe(m[f.casa]);
        return { frase: `Mas aí a casa com fundo destacado${ds.length ? `, que só aceita ${lista(ds)},` : ''} ficaria sem nenhum número possível.`, casas: [f.casa], unidade: [f.casa] };
      }
      case 'repetido': return { frase: `Mas aí o ${f.digito} apareceria duas vezes em casas que se veem.`, casas: f.casas };
      case 'consecutivo': return { frase: 'Mas aí duas casas lado a lado teriam números seguidos.', casas: f.casas };
      case 'par': return { frase: `Mas aí estas duas casas não cumpririam ${f.par === 'igual' ? 'o palíndromo' : f.par === 'menor' ? 'o termômetro' : f.par === 'branco' || f.par === 'preto' ? 'a bolinha entre elas' : `o ${f.par.toUpperCase()} entre elas`}.`, casas: f.casas };
      case 'gaiola': return { frase: `Mas aí esta gaiola não fecharia a soma ${f.soma}.`, casas: [], unidade: f.casas };
      case 'semLugar': {
        const u = unidades.find((x) => x.casas === f.casas);
        return { frase: `Mas aí ${u ? nesta(u.tipo) : 'nesta área'} não sobraria lugar para o ${f.digito}.`, casas: [], unidade: f.casas };
      }
    }
  }

  /** Monta o passo da contradição para `d` na casa `c`, com a cadeia enxugada, ou null. */
  function contradicaoEm(m: number[], c: number, d: number): SemT | null {
    const r = suporDigito(M, casasUnid, grade, m, c, d);
    if (!r) return null;
    // Enxuga a cadeia: tira cada casa que não faz falta para chegar ao impossível.
    let permitidas = new Set(r.cadeia.map((x) => x[0]));
    let atual = r;
    for (const [casa] of [...r.cadeia].reverse()) {
      if (Date.now() > fim) break;
      const tenta = new Set(permitidas);
      tenta.delete(casa);
      const r2 = suporDigito(M, casasUnid, grade, m, c, d, tenta);
      if (r2) { permitidas = tenta; atual = r2; }
    }
    const f = explicarFalha(atual.falha, m);
    const cadeia = atual.cadeia;
    const chave = [c, ...cadeia.map((x) => x[0])];
    const marcados: [number, number][] = [[c, d], ...cadeia];
    const final: SemT = {
      tecnica: 'Contradição',
      frase: `Seguindo a cadeia, ${f.frase.replace(/^Mas aí /, '')} Então o ${d} não pode ficar onde foi suposto.`,
      unidades: f.unidade ? [f.unidade] : [], chave: [...new Set([...chave, ...f.casas])], marcados, eliminadas: [[c, d]],
    };
    if (!cadeia.length) {
      final.frase = `Se o ${d} ficasse na casa marcada em verde, ${f.frase.replace(/^Mas aí /, '')} Então ele não pode ficar ali.`;
      return final;
    }
    final.intro = {
      tecnica: 'Contradição',
      frase: `Suponha o ${d} nesta casa. Aí, um número puxa o outro: ${cadeia.length === 1 ? 'a casa marcada teria de ser' : 'as casas marcadas teriam de ser'} ${cadeia.length === 1 ? `${cadeia[0][1]}` : 'os números em verde'}.`,
      unidades: [], chave, marcados, eliminadas: [],
    };
    return final;
  }
  /** Contradição: suposições erradas que levam ao impossível, das cadeias mais curtas para as mais longas. */
  function* contradicao(m: number[]): Generator<SemT> {
    const achados: [number, number, number][] = [];
    for (let c = 0; c < 81; c++) {
      if (!vazia(c)) continue;
      for (const d of digitosDe(m[c])) {
        if (d === solucao[c]) continue;
        const r = suporDigito(M, casasUnid, grade, m, c, d);
        if (r) achados.push([r.cadeia.length, c, d]);
      }
      if (Date.now() > fim) break;
    }
    achados.sort((a, b) => a[0] - b[0]);
    for (const [, c, d] of achados.slice(0, 6)) {
      const p = contradicaoEm(m, c, d);
      if (p) yield p;
    }
  }

  const TECNICAS: ((m: number[]) => Generator<SemT>)[] = [
    apontamento, caixaLinha, regraExtra, (m) => conjuntoNu(m, 2), (m) => escondido(m, 2), (m) => conjuntoNu(m, 3), (m) => escondido(m, 3),
    (m) => conjuntoNu(m, 4), (m) => peixe(m, 2), xyWing, xyzWing, (m) => peixe(m, 3), (m) => peixe(m, 4), cadeiaX, cadeiaXY, contradicao,
  ];
  /** Até aqui (Jellyfish), a dica pode pular para uma técnica mais difícil se ela já destrava um número. */
  const ULTIMA_SALTAVEL = 12;
  const CONTRADICAO = TECNICAS.length - 1;
  const aplicar = (m: number[], p: SemT) => { const n = m.slice(); for (const [c, d] of p.eliminadas) n[c] &= ~bit(d); return n; };
  interface Busca { passos: Passo[]; estados: number[][]; m: number[]; final: Passo }

  /** Eliminações em sequência até destravar um número, com `ate` técnicas no máximo e depois a poda. */
  function buscar(ate: number, maxVoltas: number): Busca | null {
    let m = Array.from(inicial);
    let passos: Passo[] = [];
    let estados: number[][] = [];
    let final: Passo | null = null;
    for (let volta = 0; !final && volta < maxVoltas && Date.now() < fim; volta++) {
      // Entre as eliminações, a mais simples que já destrava um número; senão, a mais simples de todas.
      let escolhido: Passo | null = null, primeiro: Passo | null = null, vistos = 0, limite = ate;
      for (let t = 0; t <= limite && !escolhido && vistos <= 400; t++) {
        for (const p of TECNICAS[t](m)) {
          if (!primeiro) { primeiro = { ...p, t }; limite = Math.min(ate, Math.max(t, ULTIMA_SALTAVEL)); }
          if (++vistos > 400) break;
          if (colocacao(aplicar(m, p), true)) { escolhido = { ...p, t }; break; }
        }
      }
      const p = escolhido ?? primeiro;
      if (!p) break;
      passos.push(p);
      estados.push(m);
      m = aplicar(m, p);
      final = colocacao(m, true);
    }
    if (!final) return null;
    // Poda: tira cada passo que não faz falta. Os seguintes são refeitos sobre os candidatos sem ele
    // (o mesmo padrão tem de continuar valendo e eliminando algo), e o número final tem de continuar saindo.
    const chaveDe = (p: SemT) => (p.tecnica === 'Contradição' ? `C|${p.eliminadas[0].join(',')}`
      : `${p.tecnica}|${[...p.chave].sort((a, b) => a - b).join(',')}|${[...new Set(p.marcados.map((x) => x[1]))].sort().join(',')}`);
    const refazer = (lista: Passo[]): { passos: Passo[]; estados: number[][]; m: number[] } | null => {
      let mm = Array.from(inicial);
      const out: Passo[] = [], est: number[][] = [];
      for (const p of lista) {
        let achado: SemT | null = null;
        if (p.t === CONTRADICAO) achado = contradicaoEm(mm, p.eliminadas[0][0], p.eliminadas[0][1]);
        else {
          const k = chaveDe(p);
          for (const q2 of TECNICAS[p.t](mm)) if (chaveDe(q2) === k) { achado = q2; break; }
        }
        if (!achado) return null;
        out.push({ ...achado, t: p.t });
        est.push(mm);
        mm = aplicar(mm, achado);
      }
      return { passos: out, estados: est, m: mm };
    };
    const alvo = final.colocar!;
    for (let i = passos.length - 1; i >= 0 && passos.length > 1 && Date.now() < fim + 1000; i--) {
      const r = refazer(passos.filter((_, k) => k !== i));
      if (!r) continue;
      const f = colocacaoEm(r.m, alvo.casa, alvo.digito);
      if (!f) continue;
      passos = r.passos;
      estados = r.estados;
      m = r.m;
      final = f;
    }
    return { passos, estados, m, final };
  }

  /** Uma suposição direta (casa de dois candidatos ou dígito com dois lugares) que cai em contradição e já dá o número. */
  function direta(): Busca | null {
    const s = carregarCandidatos(M, grade, inicial);
    const achados: [number, number, number][] = [];
    for (const [c, d] of suposicoesDiretas(s.cand, s.valor, casasUnid, solucao)) {
      const r = suporDigito(M, casasUnid, grade, inicial, c, d);
      if (r) achados.push([r.cadeia.length, c, d]);
      if (Date.now() > fim) break;
    }
    achados.sort((a, b) => a[0] - b[0]);
    for (const [, c, d] of achados.slice(0, 4)) {
      const p = contradicaoEm(inicial, c, d);
      if (!p) continue;
      const m = aplicar(inicial, p);
      const final = colocacao(m, true);
      if (final) return { passos: [{ ...p, t: CONTRADICAO }], estados: [Array.from(inicial)], m, final };
    }
    return null;
  }

  // Ordem: número direto; técnicas clássicas em até 4 passos; uma suposição direta; técnicas clássicas mais
  // longas; e, por fim, a sequência completa com contradições (o gerador garante que não chega a tanto).
  let achado: Busca | null = null;
  const imediato = colocacao(inicial, false);
  if (imediato) achado = { passos: [], estados: [], m: Array.from(inicial), final: imediato };
  const classica = achado ? null : buscar(CONTRADICAO - 1, 12);
  if (!achado && classica && classica.passos.length <= 4) achado = classica;
  if (!achado) achado = direta();
  if (!achado && classica) achado = classica;
  if (!achado) achado = buscar(CONTRADICAO, 60);

  let passos: Passo[], estados: number[][], m: number[], final: Passo;
  if (achado) ({ passos, estados, m, final } = achado);
  else {
    // Último recurso (só em partidas antigas, de antes de o gerador garantir a dedução): tentativa.
    m = Array.from(inicial);
    let melhor = -1;
    for (let i = 0; i < 81; i++) if (vazia(i) && (melhor < 0 || contar(m[i]) < contar(m[melhor]))) melhor = i;
    const falsos = digitosDe(m[melhor]).filter((d) => d !== solucao[melhor]);
    passos = [{
      t: -1, tecnica: 'Tentativa',
      frase: `Teste cada opção desta casa: ${falsos.length > 1 ? `com ${lista(falsos)}` : `com o ${falsos[0]}`}, seguindo todas as possibilidades, a grade nunca fecha. Então ${falsos.length > 1 ? 'eles saem' : 'ele sai'}.`,
      unidades: [], chave: [melhor], marcados: [], eliminadas: falsos.map((d) => [melhor, d]),
    }];
    estados = [m];
    m = aplicar(m, passos[0]);
    final = colocacaoEm(m, melhor, solucao[melhor])!;
  }

  const saida: PassoDica[] = [];
  const limpar = (p: Omit<Passo, 't' | 'intro'>, candidatos: number[]): PassoDica => ({
    tecnica: p.tecnica, resumo: RESUMOS[p.tecnica] ?? '', frase: p.frase, unidades: p.unidades, chave: p.chave,
    marcados: p.marcados, eliminadas: p.eliminadas, candidatos, ...(p.colocar ? { colocar: p.colocar } : {}),
  });
  passos.forEach((p, k) => {
    if (p.intro) saida.push(limpar(p.intro, estados[k]));
    saida.push(limpar(p, estados[k]));
  });
  saida.push(limpar(final, m));
  const alvo = final.colocar!;
  return {
    casa: alvo.casa, digito: alvo.digito, tecnica: final.tecnica, passos: saida,
    explicacao: saida.map((p) => p.frase).join(' '),
    destaque: [...new Set(saida.flatMap((p) => p.chave))],
    candidatos: Array.from(inicial),
    eliminadas: saida.flatMap((p) => p.eliminadas),
  };
}
