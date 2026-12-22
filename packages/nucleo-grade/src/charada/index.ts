/*
 * Charada de Einstein (problema da zebra): N casas em fila, cada uma com um
 * valor de cada categoria (nome, cor, bicho...). As dicas ligam valores; só
 * uma distribuição satisfaz todas. O gerador sorteia a solução, cria muitas
 * dicas verdadeiras e tira as que sobram, mantendo a solução única.
 */
import { criarAleatorio, type Aleatorio } from '@ja/contrato';

/** Categoria com o predicado de cada valor ("bebe café"); o Nome é o sujeito das frases. */
export interface Categoria { nome: string; valores: string[]; pred: (v: string) => string }

export type Item = [number, number];
/** `inv`: a mesma dica escrita do outro lado ("b mora logo à direita de a"). */
export type Dica =
  | { tipo: 'igual'; a: Item; b: Item }
  | { tipo: 'diferente'; a: Item; b: Item }
  | { tipo: 'posicao'; a: Item; casa: number }
  | { tipo: 'esquerda'; a: Item; b: Item; inv?: boolean } // a logo à esquerda de b
  | { tipo: 'vizinho'; a: Item; b: Item }
  | { tipo: 'antes'; a: Item; b: Item; inv?: boolean } // a em algum lugar à esquerda de b
  | { tipo: 'ponta'; a: Item }; // a numa das pontas

export interface QuebraCharada {
  casas: number;
  categorias: { nome: string; valores: string[] }[];
  /** solucao[c][v] = casa do valor v da categoria c. */
  solucao: number[][];
  dicas: Dica[];
}

const FEMININO = new Set(['tartaruga', 'chácara', 'televisão']);
const um = (v: string) => (FEMININO.has(v) ? 'uma' : 'um');
const o = (v: string) => (FEMININO.has(v) ? 'a' : 'o');

/**
 * Nome e Cor da casa entram sempre (Nome na primeira linha, Cor na última); as do meio são sorteadas
 * e ficam em ordem alfabética. Nenhum valor se repete entre categorias (o texto da dica acha o símbolo
 * pelo nome do valor).
 */
export const BANCO: Categoria[] = [
  { nome: 'Nome', valores: ['Ana', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio'], pred: (v) => `se chama ${v}` },
  { nome: 'Cor da casa', valores: ['azul', 'verde', 'amarela', 'vermelha', 'branca', 'roxa'], pred: (v) => `mora na casa ${v}` },
  { nome: 'Bicho', valores: ['gato', 'cachorro', 'peixe', 'papagaio', 'tartaruga', 'coelho'], pred: (v) => `tem ${um(v)} ${v}` },
  { nome: 'Bebida', valores: ['café', 'chá', 'suco', 'leite', 'água', 'refrigerante'], pred: (v) => `bebe ${v}` },
  { nome: 'Esporte', valores: ['futebol', 'vôlei', 'natação', 'xadrez', 'corrida', 'basquete'], pred: (v) => (v === 'natação' || v === 'corrida' ? `faz ${v}` : `joga ${v}`) },
  { nome: 'Fruta', valores: ['manga', 'banana', 'uva', 'abacaxi', 'maçã', 'morango'], pred: (v) => `gosta de ${v}` },
  { nome: 'Moradia', valores: ['apartamento', 'sobrado', 'chácara', 'chalé', 'trailer', 'castelo'], pred: (v) => `mora ${um(v) === 'uma' ? 'numa' : 'num'} ${v}` },
  { nome: 'Hobby', valores: ['leitura', 'pintura', 'jardinagem', 'fotografia', 'crochê', 'jogos de tabuleiro'], pred: (v) => `curte ${v}` },
  { nome: 'Comida favorita', valores: ['pizza', 'hambúrguer', 'sushi', 'macarrão', 'churrasco', 'batata frita'], pred: (v) => `adora ${v}` },
  { nome: 'Eletrônico', valores: ['celular', 'notebook', 'computador', 'videogame', 'televisão', 'rádio'], pred: (v) => `usa mais ${o(v)} ${v}` },
  { nome: 'Transporte', valores: ['carro', 'bicicleta', 'moto', 'ônibus', 'metrô', 'patinete'], pred: (v) => `anda de ${v}` },
  { nome: 'Instrumento', valores: ['guitarra', 'piano', 'bateria', 'saxofone', 'trompete', 'violino'], pred: (v) => `toca ${v}` },
];
const NOME = BANCO[0];
const COR = BANCO[1];
const alfabetica = (x: string, y: string) => x.localeCompare(y, 'pt-BR', { sensitivity: 'base' });

// --- Solucionador: casa de cada valor, com permutação por categoria ---

function confere(d: Dica, pos: (it: Item) => number): boolean | null {
  const pa = 'a' in d ? pos(d.a) : -1;
  const pb = 'b' in d ? pos(d.b) : -1;
  if (pa < 0 || ('b' in d && pb < 0)) return null; // ainda sem valor
  switch (d.tipo) {
    case 'igual': return pa === pb;
    case 'diferente': return pa !== pb;
    case 'posicao': return pa === d.casa;
    case 'esquerda': return pa === pb - 1;
    case 'vizinho': return Math.abs(pa - pb) === 1;
    case 'antes': return pa < pb;
    case 'ponta': return false; // tratado fora (precisa de n)
  }
}

/** Conta soluções até `limite` por força bruta (o solucionador antigo; fica para conferir o novo nos testes). */
export function contarSolucoesBruto(n: number, ncat: number, dicas: Dica[], limite = 2): number {
  const pos: number[][] = Array.from({ length: ncat }, () => new Array(n).fill(-1));
  const p = (it: Item) => pos[it[0]][it[1]];
  const ok = (d: Dica) => {
    if (d.tipo === 'ponta') { const v = p(d.a); return v < 0 ? null : v === 0 || v === n - 1; }
    return confere(d, p);
  };
  // Dicas por categoria em que podem ser checadas (quando a última categoria envolvida termina).
  const porCat: Dica[][] = Array.from({ length: ncat }, () => []);
  for (const d of dicas) {
    const cats = [d.a[0], ...('b' in d ? [d.b[0]] : [])];
    porCat[Math.max(...cats)].push(d);
  }
  let total = 0;
  const usado = Array.from({ length: ncat }, () => new Array(n).fill(false));
  const rec = (c: number, v: number): boolean => {
    if (c === ncat) { total++; return total >= limite; }
    if (v === n) {
      for (const d of porCat[c]) if (ok(d) === false) return false;
      return rec(c + 1, 0);
    }
    for (let casa = 0; casa < n; casa++) {
      if (usado[c][casa]) continue;
      pos[c][v] = casa;
      usado[c][casa] = true;
      // Poda cedo: dicas da mesma categoria ou de anteriores que já dá para checar.
      let falha = false;
      for (const d of porCat[c]) if (ok(d) === false) { falha = true; break; }
      if (!falha && rec(c, v + 1)) return true;
      usado[c][casa] = false;
      pos[c][v] = -1;
    }
    return false;
  };
  rec(0, 0);
  return total;
}

// --- Propagação por casas possíveis (bits): serve ao contador de soluções e à medida de dificuldade ---

const bitsEm = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const unico = (m: number) => m !== 0 && (m & (m - 1)) === 0;
const kItem = (n: number, it: Item) => it[0] * n + it[1];

/**
 * Corta casas com uma dica. `forte` usa a dica por inteiro (ex.: "logo à esquerda" tira a última casa de
 * quem está à esquerda, mesmo sem saber onde mora o outro); a fraca só tira o que a dica diz direto:
 * posição, ponta, "mora com" (as duas ficam com as mesmas casas possíveis) e as relações quando
 * um dos dois já tem casa certa. Devolve se mudou algo.
 */
function podarDica(d: Dica, D: number[], n: number, forte: boolean): boolean {
  const cheio = (1 << n) - 1;
  if (d.tipo === 'posicao') { const a = kItem(n, d.a), nv = D[a] & (1 << d.casa); if (nv !== D[a]) { D[a] = nv; return true; } return false; }
  if (d.tipo === 'ponta') { const a = kItem(n, d.a), nv = D[a] & (1 | (1 << (n - 1))); if (nv !== D[a]) { D[a] = nv; return true; } return false; }
  const a = kItem(n, d.a), b = kItem(n, d.b);
  // Dica de um item com ele mesmo (o gerador não faz, mas não pode travar): "igual" não diz nada; o resto é impossível.
  if (a === b) { if (d.tipo === 'igual' || !D[a]) return false; D[a] = 0; return true; }
  let na = D[a], nb = D[b];
  const fixoA = unico(na), fixoB = unico(nb);
  const menor = (m: number) => m & -m;
  const maiorBit = (m: number) => (m ? 1 << (31 - Math.clz32(m)) : 0);
  switch (d.tipo) {
    case 'igual': na = nb = na & nb; break;
    case 'diferente': if (fixoB) na &= ~nb; if (fixoA) nb &= ~na; break;
    case 'esquerda':
      if (forte || fixoB) na &= nb >> 1;
      if (forte || fixoA) nb &= (na << 1) & cheio;
      break;
    case 'vizinho':
      if (forte || fixoB) na &= ((nb << 1) | (nb >> 1)) & cheio;
      if (forte || fixoA) nb &= ((na << 1) | (na >> 1)) & cheio;
      break;
    case 'antes':
      if (forte || fixoB) na &= maiorBit(nb) - 1;
      if (forte || fixoA) nb &= cheio & ~((menor(na) << 1) - 1);
      break;
  }
  if (na !== D[a] || nb !== D[b]) { D[a] = na; D[b] = nb; return true; }
  return false;
}

/** Cada casa tem um valor de cada categoria: casa certa sai dos outros; casa que só um valor pode ter fica com ele. */
function unicos(D: number[], n: number, ncat: number): boolean | null {
  let mudou = false;
  for (let c = 0; c < ncat; c++) {
    for (let v = 0; v < n; v++) {
      const m = D[c * n + v];
      if (!m) return null;
      if (unico(m)) for (let w = 0; w < n; w++) if (w !== v && D[c * n + w] & m) { D[c * n + w] &= ~m; mudou = true; }
    }
    for (let casa = 0; casa < n; casa++) {
      const b = 1 << casa;
      let quem = -1, vezes = 0;
      for (let v = 0; v < n; v++) if (D[c * n + v] & b) { quem = v; vezes++; }
      if (vezes === 0) return null;
      if (vezes === 1 && D[c * n + quem] !== b) { D[c * n + quem] = b; mudou = true; }
    }
  }
  return mudou;
}

/** Propaga até parar; false se algum item ficou sem casa. */
function propagar(D: number[], n: number, ncat: number, dicas: Dica[], forte: boolean): boolean {
  for (let mudou = true; mudou;) {
    mudou = false;
    for (const d of dicas) if (podarDica(d, D, n, forte)) mudou = true;
    const u = unicos(D, n, ncat);
    if (u === null) return false;
    if (u) mudou = true;
  }
  return D.every((m) => m !== 0);
}

/**
 * Conta soluções até `limite`. Cada item (categoria, valor) guarda as casas possíveis num conjunto de
 * bits; as dicas e o "cada casa tem um valor de cada categoria" cortam casas até parar de mudar, e a
 * busca ramifica pelo item com menos casas. O de força bruta levava minutos no 6 × 6 (chegou a
 * 157 s no computador) e travava o worker de todos os jogos.
 */
export function contarSolucoes(n: number, ncat: number, dicas: Dica[], limite = 2): number {
  let total = 0;
  const busca = (D: number[]): boolean => {
    if (!propagar(D, n, ncat, dicas, true)) return false;
    let alvo = -1, menos = 99;
    for (let i = 0; i < D.length; i++) { const b = bitsEm(D[i]); if (b > 1 && b < menos) { menos = b; alvo = i; } }
    if (alvo < 0) {
      // Tudo fixado: confere as dicas ("diferente" só poda com casa fixada).
      const pos = (it: Item) => 31 - Math.clz32(D[kItem(n, it)]);
      for (const d of dicas) {
        const r = d.tipo === 'ponta' ? pos(d.a) === 0 || pos(d.a) === n - 1 : confere(d, pos);
        if (r === false) return false;
      }
      total++;
      return total >= limite;
    }
    for (let m = D[alvo]; m; m &= m - 1) {
      const filho = D.slice();
      filho[alvo] = m & -m;
      if (busca(filho)) return true;
    }
    return false;
  };
  busca(new Array(ncat * n).fill((1 << n) - 1));
  return total;
}

/** Quanto raciocínio a charada pede de uma pessoa. */
export interface Dificuldade {
  /** Resolve só com raciocínio (sem chute)? Se sim, a solução também é única. */
  resolve: boolean;
  /** Saltos lógicos: vezes em que seguir as dicas ao pé da letra não bastou e foi preciso usar uma dica inteira. */
  saltos: number;
  /** Vezes em que foi preciso supor um valor e ver que dava contradição. */
  hipoteses: number;
  /** saltos + 3 × hipóteses. */
  pontos: number;
}

/**
 * Resolve como uma pessoa: segue as dicas ao pé da letra (fraca) e, quando trava, dá um salto (uma dica
 * usada por inteiro, a que corta mais casas) e volta a seguir as dicas. Sem salto possível, tenta
 * uma hipótese (supor um valor e chegar a uma contradição). Sem nada disso, precisaria chutar.
 */
export function medirDificuldade(n: number, ncat: number, dicas: Dica[]): Dificuldade {
  const D = new Array(ncat * n).fill((1 << n) - 1);
  let saltos = 0, hipoteses = 0;
  const fim = (resolve: boolean): Dificuldade => ({ resolve, saltos, hipoteses, pontos: saltos + 3 * hipoteses });
  for (;;) {
    if (!propagar(D, n, ncat, dicas, false)) return fim(false);
    if (D.every(unico)) return fim(true);
    // O salto mais natural: a dica que, usada por inteiro, corta mais casas (não depende da ordem das dicas).
    let melhor: number[] | null = null, cortou = 0;
    for (const d of dicas) {
      const E = D.slice();
      if (!podarDica(d, E, n, true)) continue;
      let c = 0;
      for (let i = 0; i < E.length; i++) c += bitsEm(D[i]) - bitsEm(E[i]);
      if (c > cortou) { cortou = c; melhor = E; }
    }
    if (melhor) { for (let i = 0; i < D.length; i++) D[i] = melhor[i]; saltos++; continue; }
    let achou = false;
    for (let i = 0; i < D.length && !achou; i++) {
      if (unico(D[i])) continue;
      for (let m = D[i]; m; m &= m - 1) {
        const E = D.slice();
        E[i] = m & -m;
        if (!propagar(E, n, ncat, dicas, true)) { D[i] &= ~(m & -m); achou = true; break; }
      }
    }
    if (!achou) return fim(false);
    hipoteses++;
  }
}

/** Pontos de raciocínio (saltos + 3 × hipóteses) de cada nível: Fácil é só seguir as dicas. */
export const FAIXAS: Record<NivelCharada, [number, number]> = { facil: [0, 0], medio: [2, 6], dificil: [12, 30] };
export type NivelCharada = 'facil' | 'medio' | 'dificil';

/**
 * Peso de cada tipo de dica no sorteio. As de posição preferem "logo à esquerda/direita"; "ao lado" e
 * "em algum lugar à esquerda/direita" aparecem menos (pedido de 08/12/2026).
 */
const PESOS: [Dica['tipo'], number][] = [['igual', 34], ['esquerda', 9], ['diferente', 8], ['posicao', 8], ['ponta', 2], ['vizinho', 2], ['antes', 2]];
const SOMA_PESOS = PESOS.reduce((t, [, p]) => t + p, 0);

function dicaVerdadeira(a: Aleatorio, sol: number[][], n: number): Dica {
  const ncat = sol.length;
  const naCasa = (c: number, h: number): Item => [c, sol[c].indexOf(h)];
  const outraCat = (c: number) => (c + 1 + a.inteiro(ncat - 1)) % ncat;
  let r = a.inteiro(SOMA_PESOS);
  let tipo = PESOS[0][0];
  for (const [t, p] of PESOS) { if (r < p) { tipo = t; break; } r -= p; }
  const c1 = a.inteiro(ncat);
  switch (tipo) {
    case 'igual': { const h = a.inteiro(n); return { tipo, a: naCasa(c1, h), b: naCasa(outraCat(c1), h) }; }
    case 'esquerda': case 'vizinho': {
      const h = a.inteiro(n - 1);
      const x = naCasa(c1, h), y = naCasa(a.inteiro(ncat), h + 1);
      if (tipo === 'vizinho') return a.inteiro(2) ? { tipo, a: x, b: y } : { tipo, a: y, b: x };
      return { tipo, a: x, b: y, ...(a.inteiro(2) ? { inv: true } : {}) };
    }
    case 'antes': {
      const h1 = a.inteiro(n - 1), h2 = h1 + 1 + a.inteiro(n - 1 - h1);
      return { tipo, a: naCasa(c1, h1), b: naCasa(outraCat(c1), h2), ...(a.inteiro(2) ? { inv: true } : {}) };
    }
    case 'diferente': {
      const h1 = a.inteiro(n), h2 = (h1 + 1 + a.inteiro(n - 1)) % n;
      return { tipo, a: naCasa(c1, h1), b: naCasa(outraCat(c1), h2) };
    }
    case 'posicao': { const h = a.inteiro(n); return { tipo, a: naCasa(c1, h), casa: h }; }
    case 'ponta': return { tipo: 'ponta', a: naCasa(c1, a.inteiro(2) ? 0 : n - 1) };
  }
}

/** Mesma dica escrita de outro jeito dá a mesma chave (para não repetir dica na lista). */
function chaveDica(d: Dica): string {
  const it = (x: Item) => `${x[0]}.${x[1]}`;
  if (d.tipo === 'posicao') return `p${it(d.a)}@${d.casa}`;
  if (d.tipo === 'ponta') return `t${it(d.a)}`;
  const [x, y] = [it(d.a), it(d.b)];
  if (d.tipo === 'igual' || d.tipo === 'diferente' || d.tipo === 'vizinho') return `${d.tipo}${[x, y].sort().join('|')}`;
  return `${d.tipo}${x}|${y}`;
}

const ORDEM_POSICAO: Partial<Record<Dica['tipo'], number>> = { posicao: 0, ponta: 1, esquerda: 2, antes: 3, vizinho: 4 };

/**
 * Ordem da lista (pedido de 08/12/2026), para o jogador ter uma linha de raciocínio: primeiro as de
 * posição (casa N, pontas, logo ao lado, à esquerda ou à direita, ao lado); depois as que ligam duas
 * categorias, pelo par na ordem das linhas: Nome com a 2.ª, Nome com a 3.ª... 2.ª com a 3.ª... até a
 * penúltima com a última. Nas de duas categorias, a de cima vem primeiro na frase.
 */
export function ordenarDicas(dicas: Dica[]): Dica[] {
  const norm = dicas.map((d): Dica => ((d.tipo === 'igual' || d.tipo === 'diferente') && d.a[0] > d.b[0] ? { ...d, a: d.b, b: d.a } : d));
  const chave = (d: Dica): number[] => {
    const pos = ORDEM_POSICAO[d.tipo];
    if (pos !== undefined) return [0, pos, d.tipo === 'posicao' ? d.casa : 0, d.a[0], 'b' in d ? d.b[0] : 0];
    const b = (d as { b: Item }).b;
    return [1, d.a[0], b[0], d.tipo === 'igual' ? 0 : 1, d.a[1]];
  };
  return norm.map((d) => ({ d, k: chave(d) })).sort((x, y) => {
    for (let i = 0; i < x.k.length; i++) if (x.k[i] !== y.k[i]) return x.k[i] - y.k[i];
    return 0;
  }).map((x) => x.d);
}

/**
 * Gera a charada do nível. A solução é sorteada; depois entram dicas verdadeiras até dar para resolver
 * só raciocinando e com o raciocínio dentro do teto do nível; daí saem as dicas que sobram, sem passar
 * do teto. Se no fim ficou fácil demais para o nível, tenta de novo (outra solução e outras dicas) e
 * fica com a mais perto da faixa.
 */
export function gerarCharada(n: number, ncat: number, semente: string, nivel: NivelCharada = 'dificil'): QuebraCharada {
  const [minimo, maximo] = FAIXAS[nivel] ?? [0, Infinity];
  let melhor: { q: QuebraCharada; falta: number } | null = null;
  for (let tentativa = 0; tentativa < 12; tentativa++) {
    const q = tentarCharada(n, ncat, `${semente}#${tentativa}`, minimo, maximo);
    const pontos = medirDificuldade(n, ncat, q.dicas).pontos;
    const falta = Math.max(0, minimo - pontos);
    if (!falta) return q;
    if (!melhor || falta < melhor.falta) melhor = { q, falta };
  }
  return melhor!.q;
}

function tentarCharada(n: number, ncat: number, semente: string, minimo: number, maximo: number): QuebraCharada {
  const a = criarAleatorio(semente);
  // Nome em cima, Cor embaixo, as do meio sorteadas e em ordem alfabética; valores em ordem alfabética.
  const meio = a.embaralhar(BANCO.filter((c) => c !== NOME && c !== COR)).slice(0, Math.max(0, ncat - 2)).sort((x, y) => alfabetica(x.nome, y.nome));
  const escolhidas = ncat < 2 ? [NOME] : [NOME, ...meio, COR];
  const categorias = escolhidas.map((c) => ({ nome: c.nome, valores: a.embaralhar(c.valores.slice()).slice(0, n).sort(alfabetica) }));
  // Nomes em ordem nas casas ficam fáceis demais de ler: a primeira categoria também é embaralhada.
  const solucao = categorias.map(() => a.embaralhar(Array.from({ length: n }, (_, i) => i)));
  const serve = (lista: Dica[]) => { const m = medirDificuldade(n, ncat, lista); return m.resolve && m.pontos <= maximo; };
  let dicas: Dica[] = [];
  const vistas = new Set<string>();
  while (!serve(dicas) && dicas.length < n * ncat * 6) {
    // Mais n dicas novas por rodada (repetidas são descartadas).
    for (let novas = 0, k = 0; novas < n && k < n * 10; k++) {
      const d = dicaVerdadeira(a, solucao, n);
      const chave = chaveDica(d);
      if (!vistas.has(chave)) { vistas.add(chave); dicas.push(d); novas++; }
    }
  }
  // Tira dicas sobrando, sem passar do teto do nível (as de posição primeiro, que entregam demais).
  const ordem = a.embaralhar(dicas.map((_, i) => i)).sort((x, y) => Number(dicas[y].tipo === 'posicao') - Number(dicas[x].tipo === 'posicao'));
  const fica = new Set(dicas.map((_, i) => i));
  for (const i of ordem) {
    fica.delete(i);
    if (!serve(dicas.filter((_, k) => fica.has(k)))) fica.add(i);
  }
  // Mais dicas do que o mínimo (pedido de 07/12/2026): volta até 30% das que saíram, desde que o
  // raciocínio continue na faixa do nível. No fim a lista é posta na ordem de `ordenarDicas`.
  // O Fácil fica no mínimo (pedido de 08/12/2026: 4 × 4 com poucas dicas, para ter o que deduzir).
  const meta = minimo === 0 && maximo === 0 ? fica.size : Math.ceil(fica.size * 1.3);
  for (const i of a.embaralhar([...ordem].filter((k) => !fica.has(k)))) {
    if (fica.size >= meta) break;
    fica.add(i);
    const m = medirDificuldade(n, ncat, dicas.filter((_, k) => fica.has(k)));
    if (!m.resolve || m.pontos < minimo || m.pontos > maximo) fica.delete(i);
  }
  dicas = ordenarDicas(dicas.filter((_, k) => fica.has(k)));
  return { casas: n, categorias, solucao, dicas };
}

/** Texto da dica em português. */
export function textoDica(q: QuebraCharada, d: Dica): string {
  const ehNome = (it: Item) => q.categorias[it[0]].nome === 'Nome';
  const valor = (it: Item) => q.categorias[it[0]].valores[it[1]];
  const pred = (it: Item) => BANCO.find((c) => c.nome === q.categorias[it[0]].nome)!.pred(valor(it));
  /** Sujeito: o nome, ou "Quem bebe café". */
  const suj = (it: Item) => (ehNome(it) ? valor(it) : `Quem ${pred(it)}`);
  /** Objeto: o nome, ou "quem bebe café". */
  const obj = (it: Item) => (ehNome(it) ? valor(it) : `quem ${pred(it)}`);
  const ord = ['primeira', 'segunda', 'terceira', 'quarta', 'quinta', 'sexta'];
  switch (d.tipo) {
    case 'igual':
      if (ehNome(d.b)) return `${valor(d.b)} ${pred(d.a)}.`;
      if (ehNome(d.a)) return `${valor(d.a)} ${pred(d.b)}.`;
      return `${suj(d.a)} também ${pred(d.b)}.`;
    case 'diferente':
      if (ehNome(d.b)) return `${valor(d.b)} não ${pred(d.a)}.`;
      if (ehNome(d.a)) return `${valor(d.a)} não ${pred(d.b)}.`;
      return `${suj(d.a)} não ${pred(d.b)}.`;
    case 'posicao': return `${suj(d.a)} mora na ${ord[d.casa]} casa.`;
    case 'esquerda': return d.inv ? `${suj(d.b)} mora logo à direita de ${obj(d.a)}.` : `${suj(d.a)} mora logo à esquerda de ${obj(d.b)}.`;
    case 'vizinho': return `${suj(d.a)} mora ao lado de ${obj(d.b)}.`;
    case 'antes': return d.inv ? `${suj(d.b)} mora em algum lugar à direita de ${obj(d.a)}.` : `${suj(d.a)} mora em algum lugar à esquerda de ${obj(d.b)}.`;
    case 'ponta': return `${suj(d.a)} mora numa das pontas.`;
  }
}

/**
 * Situação da dica com o que o jogador já preencheu (atrib[c][casa] = valor ou -1):
 * true (cumprida), false (quebrada) ou null (ainda não dá para saber).
 */
export function avaliarDica(n: number, d: Dica, atrib: number[][]): boolean | null {
  const pos = (it: Item) => atrib[it[0]].indexOf(it[1]);
  if (d.tipo === 'ponta') { const v = pos(d.a); return v < 0 ? null : v === 0 || v === n - 1; }
  return confere(d, pos);
}

/*
 * Fila de dicas da tela (pedido de 22/12/2026). A dica à vista é guardada pelo número dela, e não pela
 * posição na fila, para as outras não andarem quando uma some. Se a dica à vista é cumprida, ela fica
 * na tela (com o ✓) e só sai da fila quando o jogador passa para outra; as cumpridas que não estão à
 * vista saem na hora.
 */

/** Dica que aparece: a guardada (cumprida ou não), ou a primeira que falta; -1 se não sobrou nenhuma. */
export function dicaVisivel(total: number, cumprida: (i: number) => boolean, atual: number): number {
  if (atual >= 0 && atual < total) return atual;
  for (let i = 0; i < total; i++) if (!cumprida(i)) return i;
  return -1;
}

/** Próxima (passo 1) ou anterior (passo -1) dica que falta, em volta, saindo da `atual`; -1 se não há outra. */
export function passarDicaFila(total: number, cumprida: (i: number) => boolean, atual: number, passo: 1 | -1): number {
  const ini = dicaVisivel(total, cumprida, atual);
  if (ini < 0) return -1;
  for (let k = 1; k < total; k++) {
    const i = (((ini + passo * k) % total) + total) % total;
    if (!cumprida(i)) return i;
  }
  return cumprida(ini) ? -1 : ini;
}

/** Quantas dicas a fila mostra: as que faltam mais a à vista, se ela já foi cumprida. */
export function tamanhoFila(total: number, cumprida: (i: number) => boolean, atual: number): number {
  const vis = dicaVisivel(total, cumprida, atual);
  let n = 0;
  for (let i = 0; i < total; i++) if (!cumprida(i) || i === vis) n++;
  return n;
}
