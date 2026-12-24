/*
 * Paciência (Klondike), virando 1 ou 3 cartas. Sete colunas; monte a fundação
 * de cada naipe do Ás ao Rei. Nas colunas, desça alternando cores; só Rei vai
 * para coluna vazia.
 */
import { abrir, baralho, ordemFundacoes, vermelha, type Carta } from '../baralho/index.ts';

export interface EstadoPaciencia {
  estoque: Carta[];
  descarte: Carta[];
  fundacoes: Carta[][];
  colunas: Carta[][];
  virar: 1 | 3;
  passadas: number;
}

export type Local = { tipo: 'descarte' } | { tipo: 'fundacao'; i: number } | { tipo: 'coluna'; i: number; k: number };

export function novaPaciencia(semente: string, virar: 1 | 3): EstadoPaciencia {
  const b = baralho(semente);
  const colunas: Carta[][] = [];
  for (let c = 0; c < 7; c++) {
    const col = b.splice(0, c + 1);
    col[col.length - 1] = abrir(col[col.length - 1]);
    colunas.push(col);
  }
  return { estoque: b, descarte: [], fundacoes: [[], [], [], []], colunas, virar, passadas: 0 };
}

const podeNaFundacao = (f: Carta[], c: Carta) => (f.length ? f[f.length - 1].n === c.n && f[f.length - 1].v === c.v - 1 : c.v === 1);
const podeNaColuna = (col: Carta[], c: Carta) => {
  if (!col.length) return c.v === 13;
  const t = col[col.length - 1];
  return t.aberta && t.v === c.v + 1 && vermelha(t) !== vermelha(c);
};

export function comprar(e: EstadoPaciencia): EstadoPaciencia {
  if (!e.estoque.length) {
    if (!e.descarte.length) return e;
    return { ...e, estoque: e.descarte.slice().reverse().map((c) => ({ ...c, aberta: false })), descarte: [], passadas: e.passadas + 1 };
  }
  const estoque = e.estoque.slice();
  const tiradas = estoque.splice(-Math.min(e.virar, estoque.length)).reverse().map(abrir);
  return { ...e, estoque, descarte: [...e.descarte, ...tiradas] };
}

/** Cartas que saem do local (uma, ou a sequência da coluna a partir de k). */
function pegar(e: EstadoPaciencia, de: Local): Carta[] {
  if (de.tipo === 'descarte') return e.descarte.slice(-1);
  if (de.tipo === 'fundacao') return e.fundacoes[de.i].slice(-1);
  const col = e.colunas[de.i];
  if (!col[de.k]?.aberta) return [];
  return col.slice(de.k);
}

export function mover(e: EstadoPaciencia, de: Local, para: { tipo: 'fundacao' | 'coluna'; i: number }): EstadoPaciencia | null {
  const cartas = pegar(e, de);
  if (!cartas.length) return null;
  if (para.tipo === 'fundacao') {
    if (cartas.length !== 1 || !podeNaFundacao(e.fundacoes[para.i], cartas[0])) return null;
  } else if (!podeNaColuna(e.colunas[para.i], cartas[0]) || (de.tipo === 'coluna' && de.i === para.i)) return null;
  const n: EstadoPaciencia = { ...e, descarte: e.descarte.slice(), fundacoes: e.fundacoes.map((f) => f.slice()), colunas: e.colunas.map((c) => c.slice()) };
  if (de.tipo === 'descarte') n.descarte.pop();
  else if (de.tipo === 'fundacao') n.fundacoes[de.i].pop();
  else {
    n.colunas[de.i].splice(de.k);
    const col = n.colunas[de.i];
    if (col.length && !col[col.length - 1].aberta) col[col.length - 1] = abrir(col[col.length - 1]);
  }
  if (para.tipo === 'fundacao') n.fundacoes[para.i].push(cartas[0]);
  else n.colunas[para.i].push(...cartas);
  return n;
}

/** Manda a carta para a fundação certa, se puder (toque duplo). */
function paraFundacao(e: EstadoPaciencia, de: Local): EstadoPaciencia | null {
  for (const i of ordemFundacoes(pegar(e, de)[0]?.n)) { const n = mover(e, de, { tipo: 'fundacao', i }); if (n) return n; }
  return null;
}

/** Melhor destino automático para um toque: fundação, depois a primeira coluna que aceitar. */
export function destinoAutomatico(e: EstadoPaciencia, de: Local): EstadoPaciencia | null {
  const unica = de.tipo !== 'coluna' || de.k === e.colunas[de.i].length - 1;
  if (unica && de.tipo !== 'fundacao') { const f = paraFundacao(e, de); if (f) return f; }
  for (let i = 0; i < 7; i++) {
    // O Rei que já é a base de uma coluna não ganha nada indo para outra vazia.
    if (de.tipo === 'coluna' && de.k === 0 && !e.colunas[i].length) continue;
    const n = mover(e, de, { tipo: 'coluna', i });
    if (n) return n;
  }
  return null;
}

export const venceu = (e: EstadoPaciencia) => e.fundacoes.every((f) => f.length === 13);
/**
 * Dá para terminar sozinho: nenhuma carta virada nas colunas. Virando 1, o monte pode ter cartas: a menor
 * carta que falta está sempre no fim de uma coluna ou no monte, onde qualquer carta é alcançável.
 */
export const podeTerminarSozinho = (e: EstadoPaciencia) =>
  !venceu(e) && (e.virar === 1 || (!e.estoque.length && !e.descarte.length)) && e.colunas.every((c) => c.every((x) => x.aberta));

/** Uma carta a mais nas fundações (o final automático, um passo por vez), ou null. */
export function passoFinal(e: EstadoPaciencia): EstadoPaciencia | null {
  for (let i = 0; i < 7; i++) {
    const n = e.colunas[i].length ? paraFundacao(e, { tipo: 'coluna', i, k: e.colunas[i].length - 1 }) : null;
    if (n) return n;
  }
  const noDescarte = e.descarte.length ? paraFundacao(e, { tipo: 'descarte' }) : null;
  if (noDescarte) return noDescarte;
  for (const pilha of ['descarte', 'estoque'] as const) {
    for (let k = 0; k < e[pilha].length; k++) {
      const c = abrir(e[pilha][k]);
      const i = ordemFundacoes(c.n).find((x) => podeNaFundacao(e.fundacoes[x], c));
      if (i !== undefined) return { ...e, [pilha]: e[pilha].filter((_, x) => x !== k), fundacoes: e.fundacoes.map((f, x) => (x === i ? [...f, c] : f)) };
    }
  }
  return null;
}

/** Dica: de onde e para onde (ou virar o monte). Nunca sugere só trocar cartas de lugar sem ganho. */
export type DicaPaciencia = { de: Local; para: { tipo: 'fundacao' | 'coluna'; i: number } } | 'monte' | null;
export function dicaPaciencia(e: EstadoPaciencia): DicaPaciencia {
  const destino = (de: Local, tipo: 'fundacao' | 'coluna') => {
    for (const i of tipo === 'fundacao' ? ordemFundacoes(pegar(e, de)[0]?.n) : e.colunas.keys()) if (mover(e, de, { tipo, i })) return { de, para: { tipo, i } };
    return null;
  };
  // Ás e 2 sobem sempre; o resto sobe quando não segura nada nas colunas.
  const menor = Math.min(...e.fundacoes.map((f) => f.length));
  const topos: Local[] = e.colunas.flatMap((c, i): Local[] => (c.length ? [{ tipo: 'coluna', i, k: c.length - 1 }] : []));
  if (e.descarte.length) topos.push({ tipo: 'descarte' });
  const valor = (de: Local) => pegar(e, de)[0]?.v ?? 99;
  for (const de of topos) if (valor(de) <= menor + 2) { const d = destino(de, 'fundacao'); if (d) return d; }
  // Abrir uma carta virada, começando pela coluna com menos cartas viradas.
  const viradas = e.colunas.map((c, i) => ({ i, k: c.findIndex((x) => x.aberta) })).filter((x) => x.k > 0).sort((a, b) => a.k - b.k);
  for (const { i, k } of viradas) { const d = destino({ tipo: 'coluna', i, k }, 'coluna'); if (d) return d; }
  if (e.descarte.length) { const d = destino({ tipo: 'descarte' }, 'coluna'); if (d) return d; }
  for (const de of topos) { const d = destino(de, 'fundacao'); if (d) return d; }
  return e.estoque.length || e.descarte.length ? 'monte' : null;
}

/** Cartas que chegam ao topo do descarte virando o monte sem fazer outras jogadas. */
function acessiveisNoMonte(e: EstadoPaciencia): Carta[] {
  const vistas: Carta[] = [];
  let atual = e;
  if (atual.descarte.length) vistas.push(atual.descarte[atual.descarte.length - 1]);
  const total = e.estoque.length + e.descarte.length;
  // Duas voltas completas bastam: depois disso a sequência se repete.
  for (let k = 0; k < total * 2 + 4; k++) {
    atual = comprar(atual);
    if (atual.descarte.length) vistas.push(atual.descarte[atual.descarte.length - 1]);
  }
  const unicas = new Map<string, Carta>();
  for (const c of vistas) unicas.set(`${c.n}${c.v}`, c);
  return [...unicas.values()];
}

/**
 * Sem saída: nenhuma jogada que ajude (carta para a fundação, carta do monte
 * para uma coluna, ou mover cartas abrindo uma carta virada ou liberando algo).
 * É conservador: só diz "sem saída" quando não sobra nada útil.
 */
export function semSaida(e: EstadoPaciencia): boolean {
  if (venceu(e)) return false;
  const monte = acessiveisNoMonte(e);
  // 1. Monte para fundação ou coluna.
  for (const c of monte) {
    if (e.fundacoes.some((f) => podeNaFundacao(f, c))) return false;
    if (e.colunas.some((col) => podeNaColuna(col, c))) return false;
  }
  for (let i = 0; i < 7; i++) {
    const col = e.colunas[i];
    if (!col.length) continue;
    // 2. Topo da coluna para a fundação.
    if (e.fundacoes.some((f) => podeNaFundacao(f, col[col.length - 1]))) return false;
    for (let k = 0; k < col.length; k++) {
      if (!col[k].aberta) continue;
      for (let j = 0; j < 7; j++) {
        if (j === i || !podeNaColuna(e.colunas[j], col[k])) continue;
        // 3. Mover cartas: útil se abre uma virada, esvazia a coluna para um Rei, ou libera a de baixo.
        if (k === 0) { if (e.colunas[j].length) return false; continue; }
        const baixo = col[k - 1];
        if (!baixo.aberta) return false;
        if (e.fundacoes.some((f) => podeNaFundacao(f, baixo))) return false;
        if (monte.some((c) => podeNaColuna([baixo], c))) return false;
      }
    }
  }
  return true;
}
