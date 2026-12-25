/*
 * Computador dos jogos para dois: busca minimax com poda alfa-beta e uma
 * avaliação simples por jogo. Fácil: olha um lance à frente, com bastante
 * ruído; médio e difícil: olham mais fundo. Feito aqui, sem motor externo.
 */
import { COLUNAS, LINHAS, soltar, type EstadoQuatro } from '../quatro/index.ts';
import { jogarReversi, lancesReversi, type EstadoReversi } from '../reversi/index.ts';
import { jogarDamas, lancesDamas, type EstadoDamas, type Lance as LanceDamas } from '../damas/index.ts';
import { jogarXadrez, lancesXadrez, type EstadoXadrez, type Lance as LanceXadrez } from '../xadrez/index.ts';
import { MOINHOS, colocar, destinos, fase, moverTrilha, remover, removiveis, type EstadoTrilha } from '../trilha/index.ts';
import { FIM, ROSETAS, destinoUr, movimentosUr, type EstadoUr } from '../ur/index.ts';
import { jogarMancala, lancesMancala, type EstadoMancala } from '../mancala/index.ts';
import { LINHAS_VELHA, jogarVelha, lancesVelha, type EstadoVelha } from '../velha/index.ts';
import { grupo, jogarGo, passarGo, pontuacaoGo, vizinhos, type EstadoGo } from '../go/index.ts';
import { CHEGADA, SEGURAS, absoluta, destino, movimentosLudo, type EstadoLudo } from '../ludo/index.ts';
import { caixasDoRisco, jogarPontinhos, ladosFeitos, lancesPontinhos, type EstadoPontinhos } from '../pontinhos/index.ts';

export type NivelIA = 'facil' | 'medio' | 'dificil';

interface Regras<E, L> {
  lances(e: E): L[];
  jogar(e: E, l: L): E;
  vez(e: E): number;
  fim(e: E): boolean;
  /** Valor do estado para o jogador `p` (positivo é bom para ele). */
  avaliar(e: E, p: number): number;
  /** Ordena os lances para podar melhor (opcional). */
  ordenar?(e: E, l: L[]): L[];
}

const GANHA = 1_000_000;

function busca<E, L>(r: Regras<E, L>, e: E, prof: number, alfa: number, beta: number, p: number, limite: { nos: number }): number {
  if (r.fim(e) || prof === 0 || limite.nos <= 0) return r.avaliar(e, p) * (1 + prof * 0.001);
  limite.nos--;
  let lances = r.lances(e);
  if (!lances.length) return r.avaliar(e, p);
  if (r.ordenar) lances = r.ordenar(e, lances);
  const max = r.vez(e) === p;
  let melhor = max ? -Infinity : Infinity;
  for (const l of lances) {
    const v = busca(r, r.jogar(e, l), prof - 1, alfa, beta, p, limite);
    if (max) { if (v > melhor) melhor = v; if (melhor > alfa) alfa = melhor; }
    else { if (v < melhor) melhor = v; if (melhor < beta) beta = melhor; }
    if (beta <= alfa) break;
  }
  return melhor;
}

function escolher<E, L>(r: Regras<E, L>, e: E, nivel: NivelIA, prof: Record<NivelIA, number>, rnd: () => number, nos = 60_000): L {
  const lances = r.lances(e);
  if (lances.length === 1) return lances[0];
  const p = r.vez(e);
  // Ordem sorteada: entre lances iguais, varia de uma partida para outra.
  const ordem = lances.map((l) => ({ l, s: rnd() })).sort((a, b) => a.s - b.s).map((x) => x.l);
  const ruido = nivel === 'facil' ? 400 : nivel === 'medio' ? 25 : 2;
  const limite = { nos };
  let melhor = ordem[0], mv = -Infinity;
  for (const l of ordem) {
    // Lance que nem com o ruído a favor passa do melhor já achado: a busca pode parar cedo (a escolha é a mesma).
    const v = busca(r, r.jogar(e, l), prof[nivel] - 1, mv - ruido / 2, Infinity, p, limite) + (rnd() - 0.5) * ruido;
    if (v > mv) { mv = v; melhor = l; }
  }
  // Fácil às vezes joga qualquer coisa.
  if (nivel === 'facil' && rnd() < 0.25) return ordem[Math.floor(rnd() * ordem.length)];
  return melhor;
}

// --- Quatro em Linha ---
/** As 69 linhas de quatro casas, uma atrás da outra (calculadas uma vez: a avaliação roda milhares de vezes por lance). */
const QUARTETOS: number[] = [];
for (let y = 0; y < LINHAS; y++) for (let x = 0; x < COLUNAS; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const xs = x + dx * 3, ys = y + dy * 3;
  if (xs < 0 || xs >= COLUNAS || ys < 0 || ys >= LINHAS) continue;
  for (let k = 0; k < 4; k++) QUARTETOS.push((y + dy * k) * COLUNAS + x + dx * k);
}
function avaliarQuatro(e: EstadoQuatro, p: number): number {
  if (e.vencedor === p) return GANHA;
  if (e.vencedor === 'empate') return 0;
  if (e.vencedor) return -GANHA;
  const outro = p === 1 ? 2 : 1;
  let v = 0;
  const casas = e.casas;
  for (let i = 0; i < casas.length; i++) if (casas[i]) v += (casas[i] === p ? 1 : -1) * (3 - Math.abs(3 - (i % COLUNAS)));
  for (let k = 0; k < QUARTETOS.length; k += 4) {
    let meu = 0, dele = 0;
    for (let n = k; n < k + 4; n++) { const q = casas[QUARTETOS[n]]; if (q === p) meu++; else if (q === outro) dele++; }
    if (dele === 0) v += meu === 3 ? 50 : meu === 2 ? 8 : 0;
    if (meu === 0) v -= dele === 3 ? 60 : dele === 2 ? 8 : 0;
  }
  return v;
}
const regrasQuatro: Regras<EstadoQuatro, number> = {
  lances: (e) => (e.vencedor ? [] : [3, 2, 4, 1, 5, 0, 6].filter((c) => !e.casas[c])),
  jogar: soltar,
  vez: (e) => e.vez,
  fim: (e) => !!e.vencedor,
  avaliar: avaliarQuatro,
};
export const iaQuatro = (e: EstadoQuatro, n: NivelIA, rnd = Math.random) => escolher(regrasQuatro, e, n, { facil: 2, medio: 4, dificil: 7 }, rnd, 120_000);

// --- Reversi ---
const PESO_REVERSI = [
  100, -20, 10, 5, 5, 10, -20, 100, -20, -40, -2, -2, -2, -2, -40, -20, 10, -2, 2, 1, 1, 2, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 2, 1, 1, 2, -2, 10, -20, -40, -2, -2, -2, -2, -40, -20, 100, -20, 10, 5, 5, 10, -20, 100,
];
const regrasReversi: Regras<EstadoReversi, number> = {
  lances: (e) => (e.fim ? [] : lancesReversi(e)),
  jogar: jogarReversi,
  vez: (e) => e.vez,
  fim: (e) => e.fim,
  avaliar: (e, p) => {
    let meu = 0, dele = 0, v = 0;
    e.casas.forEach((c, i) => { if (c === p) { meu++; v += PESO_REVERSI[i]; } else if (c) { dele++; v -= PESO_REVERSI[i]; } });
    if (e.fim) return meu > dele ? GANHA : meu < dele ? -GANHA : 0;
    const mob = lancesReversi({ ...e, vez: p as 1 | 2 }).length - lancesReversi({ ...e, vez: (p === 1 ? 2 : 1) as 1 | 2 }).length;
    const vazias = 64 - meu - dele;
    return v + mob * 4 + (vazias < 12 ? (meu - dele) * 6 : 0);
  },
};
export const iaReversi = (e: EstadoReversi, n: NivelIA, rnd = Math.random) => escolher(regrasReversi, e, n, { facil: 1, medio: 3, dificil: 5 }, rnd, 80_000);

// --- Damas ---
type LD = LanceDamas & { de: number };
const regrasDamas: Regras<EstadoDamas, LD> = {
  lances: (e) => (e.vencedor ? [] : lancesDamas(e)),
  jogar: jogarDamas,
  vez: (e) => e.vez,
  fim: (e) => !!e.vencedor,
  avaliar: (e, p) => {
    if (e.vencedor) return e.vencedor === p ? GANHA : -GANHA;
    let v = 0;
    e.casas.forEach((c, i) => {
      if (!c) return;
      const dono = c === 1 || c === 3 ? 1 : 2, dama = c > 2, y = Math.floor(i / 8), x = i % 8;
      // Peça vale 100, dama 300; avançar e ficar no centro ajudam um pouco.
      let s = dama ? 300 : 100 + (dono === 1 ? 7 - y : y) * 4;
      if (x > 1 && x < 6 && y > 1 && y < 6) s += 4;
      v += dono === p ? s : -s;
    });
    return v;
  },
  ordenar: (_e, l) => l.slice().sort((a, b) => b.capturadas.length - a.capturadas.length),
};
export const iaDamas = (e: EstadoDamas, n: NivelIA, rnd = Math.random) => escolher(regrasDamas, e, n, { facil: 1, medio: 4, dificil: 6 }, rnd, 60_000);

// --- Xadrez ---
const VALOR: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const CENTRO = (i: number) => { const x = i % 8, y = Math.floor(i / 8); return 6 - (Math.abs(3.5 - x) + Math.abs(3.5 - y)); };
const regrasXadrez: Regras<EstadoXadrez, LanceXadrez> = {
  lances: lancesXadrez,
  jogar: jogarXadrez,
  vez: (e) => (e.vez === 'b' ? 1 : 2),
  fim: (e) => !!e.fim,
  avaliar: (e, p) => {
    const cor = p === 1 ? 'b' : 'p';
    if (e.fim) return e.fim.vencedor === null ? 0 : e.fim.vencedor === cor ? GANHA : -GANHA;
    let v = 0;
    e.casas.forEach((c, i) => {
      if (!c) return;
      const t = c.toLowerCase(), meu = (c === c.toUpperCase()) === (cor === 'b');
      let s = VALOR[t];
      if (t === 'n' || t === 'b') s += CENTRO(i) * 4;
      if (t === 'p') { const y = Math.floor(i / 8); s += (c === 'P' ? 6 - y : y - 1) * 6 + CENTRO(i) * 2; }
      if (t === 'q') s += CENTRO(i);
      v += meu ? s : -s;
    });
    return v;
  },
  // Capturas primeiro (as de peça mais valiosa com a menos valiosa).
  ordenar: (e, l) => l.map((x) => ({ x, s: e.casas[x.para] ? VALOR[e.casas[x.para].toLowerCase()] * 10 - VALOR[e.casas[x.de].toLowerCase()] : x.promocao ? 800 : 0 }))
    .sort((a, b) => b.s - a.s).map((y) => y.x),
};
export const iaXadrez = (e: EstadoXadrez, n: NivelIA, rnd = Math.random) => escolher(regrasXadrez, e, n, { facil: 1, medio: 2, dificil: 3 }, rnd, 25_000);

// --- Trilha ---
type LanceTrilha = { tipo: 'colocar'; i: number } | { tipo: 'mover'; de: number; para: number } | { tipo: 'remover'; i: number };
const regrasTrilha: Regras<EstadoTrilha, LanceTrilha> = {
  lances: (e) => {
    if (e.vencedor) return [];
    if (e.removendo) return removiveis(e).map((i) => ({ tipo: 'remover', i }) as LanceTrilha);
    if (fase(e) === 'colocar') return e.casas.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0).map((i) => ({ tipo: 'colocar', i }) as LanceTrilha);
    const r: LanceTrilha[] = [];
    e.casas.forEach((c, de) => { if (c === e.vez) for (const para of destinos(e, de)) r.push({ tipo: 'mover', de, para }); });
    return r;
  },
  jogar: (e, l) => (l.tipo === 'colocar' ? colocar(e, l.i) : l.tipo === 'remover' ? remover(e, l.i) : moverTrilha(e, l.de, l.para)),
  vez: (e) => e.vez,
  fim: (e) => !!e.vencedor,
  avaliar: (e, p) => {
    if (e.vencedor) return e.vencedor === p ? GANHA : -GANHA;
    const o = p === 1 ? 2 : 1;
    const pecas = (j: number) => e.casas.filter((c) => c === j).length + e.mao[j - 1];
    let v = (pecas(p) - pecas(o)) * 100;
    for (const m of MOINHOS) {
      const meu = m.filter((k) => e.casas[k] === p).length, dele = m.filter((k) => e.casas[k] === o).length;
      if (dele === 0) v += meu === 3 ? 30 : meu === 2 ? 12 : 0;
      if (meu === 0) v -= dele === 3 ? 30 : dele === 2 ? 14 : 0;
    }
    if (e.removendo) v += e.vez === p ? 90 : -90;
    return v;
  },
};
export const iaTrilha = (e: EstadoTrilha, n: NivelIA, rnd = Math.random) => escolher(regrasTrilha, e, n, { facil: 1, medio: 3, dificil: 4 }, rnd, 40_000);

// --- Jogo Real de Ur (com dado: escolha gulosa com noção de perigo) ---
export function iaUr(e: EstadoUr, n: NivelIA, rnd = Math.random): number {
  const opcoes = movimentosUr(e);
  if (opcoes.length <= 1 || n === 'facil') return opcoes[Math.floor(rnd() * opcoes.length)];
  const meio = (c: number) => c >= 5 && c <= 12;
  const outro = 1 - e.vez;
  const perigo = (c: number) => meio(c) && c !== 8 && e.pecas[outro].some((q) => q > 0 && q < c && c - q <= 4 && meio(c) || (q === 0 && c <= 4));
  let melhor = opcoes[0], mv = -Infinity;
  for (const k of opcoes) {
    const de = e.pecas[e.vez][k], para = destinoUr(e, k)!;
    let v = para - de;
    if (meio(para) && e.pecas[outro].includes(para)) v += 12; // captura
    if (ROSETAS.includes(para)) v += 9;
    if (para === FIM) v += 7;
    if (n === 'dificil') { if (perigo(para)) v -= 8; if (perigo(de) && !perigo(para)) v += 6; if (de === 8) v -= 5; }
    v += rnd() * 0.5;
    if (v > mv) { mv = v; melhor = k; }
  }
  return melhor;
}

// --- Jogo da Velha (clássico: busca completa; supremo: tabuleiros pequenos e linhas abertas) ---
function valorLinhas(v: ArrayLike<number>, p: number, pesos: number[]): number {
  let total = 0;
  for (const l of LINHAS_VELHA) {
    let meus = 0, deles = 0;
    for (const i of l) { if (v[i] === p) meus++; else if (v[i] && v[i] !== 3) deles++; else if (v[i] === 3) deles += 9; }
    if (!deles && meus) total += pesos[meus];
    else if (!meus && deles && deles < 9) total -= pesos[deles];
  }
  return total;
}
const regrasVelha: Regras<EstadoVelha, number> = {
  lances: lancesVelha,
  jogar: jogarVelha,
  vez: (e) => e.vez,
  fim: (e) => !!e.vencedor,
  avaliar(e, p) {
    if (e.vencedor === 'empate') return 0;
    if (e.vencedor) return e.vencedor === p ? GANHA : -GANHA;
    if (e.modo === 'classico') return 0;
    let v = valorLinhas(e.ganhos, p, [0, 60, 400]);
    for (let t = 0; t < 9; t++) {
      const g = e.ganhos[t];
      const peso = t === 4 ? 1.5 : t % 2 === 0 ? 1.2 : 1;
      if (g === p) v += 100 * peso;
      else if (g && g !== 3) v -= 100 * peso;
      else if (!g) v += valorLinhas(e.casas.slice(t * 9, t * 9 + 9), p, [0, 2, 9]) * peso;
    }
    // Mandar o outro escolher qualquer tabuleiro é ruim para quem manda.
    if (e.proximo < 0) v += e.vez === p ? 15 : -15;
    return v;
  },
};
export const iaVelha = (e: EstadoVelha, n: NivelIA, rnd = Math.random) =>
  e.modo === 'classico'
    ? escolher(regrasVelha, e, n, { facil: 1, medio: 2, dificil: 9 }, rnd)
    : escolher(regrasVelha, e, n, { facil: 1, medio: 3, dificil: 5 }, rnd, 80_000);

// --- Pontinhos: fecha caixas, evita dar o terceiro lado; no fim, busca pelo placar ---
const fecha = (e: EstadoPontinhos, r: number) => caixasDoRisco(e, r).filter((b) => ladosFeitos(e, b) === 3).length;
/** O risco deixa alguma caixa com três lados (presente para o outro)? */
const entrega = (e: EstadoPontinhos, r: number) => caixasDoRisco(e, r).some((b) => ladosFeitos(e, b) === 2);
export function iaPontinhos(e: EstadoPontinhos, n: NivelIA, rnd = Math.random): number {
  const lances = lancesPontinhos(e);
  const sorteio = (l: number[]) => l[Math.floor(rnd() * l.length)];
  const fechar = lances.filter((r) => fecha(e, r) > 0);
  const seguros = lances.filter((r) => !fecha(e, r) && !entrega(e, r));
  if (n === 'facil') {
    if (fechar.length && rnd() < 0.8) return sorteio(fechar);
    return seguros.length && rnd() < 0.6 ? sorteio(seguros) : sorteio(lances);
  }
  if (seguros.length) return fechar.length ? sorteio(fechar) : sorteio(seguros);
  if (n === 'dificil' && lances.length <= 16) return exatoPontinhos(e, lances);
  if (fechar.length) return sorteio(fechar);
  // Sem lance seguro: entrega a menor sequência de caixas.
  let melhor = lances[0], menor = Infinity;
  for (const r of lances) {
    let x = jogarPontinhos(e, r);
    let dadas = 0;
    // O outro fecha tudo o que puder.
    for (let k = 0; k < 60 && !x.vencedor && x.vez !== e.vez; k++) {
      const f = lancesPontinhos(x).find((q) => fecha(x, q) > 0);
      if (f === undefined) break;
      x = jogarPontinhos(x, f);
      dadas++;
    }
    if (dadas < menor) { menor = dadas; melhor = r; }
  }
  return melhor;
}

/**
 * Fim dos Pontinhos, conta exata: o valor de uma posição (caixas a mais que quem joga ainda faz)
 * só depende dos riscos já traçados, então cabe numa memória indexada pela máscara dos livres.
 */
function exatoPontinhos(e: EstadoPontinhos, livres: number[]): number {
  const n = livres.length, cheio = (1 << n) - 1;
  const caixasDe = livres.map((r) => caixasDoRisco(e, r));
  const base = e.caixas.map((_, b) => ladosFeitos(e, b));
  const livresDaCaixa = e.caixas.map(() => 0);
  caixasDe.forEach((cx, k) => cx.forEach((b) => (livresDaCaixa[b] |= 1 << k)));
  const conta = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const memo = new Map<number, number>();
  const ganho = (m: number, k: number) => caixasDe[k].filter((b) => base[b] + conta(m & livresDaCaixa[b]) === 3).length;
  function f(m: number): number {
    if (m === cheio) return 0;
    const v = memo.get(m);
    if (v !== undefined) return v;
    let melhor = -Infinity;
    for (let k = 0; k < n; k++) {
      if (m & (1 << k)) continue;
      const g = ganho(m, k), x = f(m | (1 << k));
      const val = g ? g + x : -x;
      if (val > melhor) melhor = val;
    }
    memo.set(m, melhor);
    return melhor;
  }
  let melhor = livres[0], mv = -Infinity;
  for (let k = 0; k < n; k++) {
    const g = ganho(0, k), x = f(1 << k);
    const val = g ? g + x : -x;
    if (val > mv) { mv = val; melhor = livres[k]; }
  }
  return melhor;
}

// --- Go: heurística tática (capturar, salvar, não se pôr em atari, não tapar o próprio olho) ---
/** Lance do Go: índice do cruzamento ou -1 para passar. */
function valorGo(e: EstadoGo, i: number, n: EstadoGo): number {
  const L = e.lado, eu = e.vez, outro = eu === 1 ? 2 : 1;
  const capt = n.capturas[eu - 1] - e.capturas[eu - 1];
  let v = capt * 12;
  const meu = grupo(L, n.casas, i);
  if (meu.liberdades === 1 && !capt) v -= 14 * meu.pedras.length;
  else if (meu.liberdades === 2) v -= 2;
  const vistos = new Set<number>();
  for (const w of vizinhos(L, i)) {
    // Grupo próprio que estava em atari e agora respira.
    if (e.casas[w] === eu && !vistos.has(w)) {
      const antes = grupo(L, e.casas, w);
      antes.pedras.forEach((p) => vistos.add(p));
      if (antes.liberdades === 1 && meu.liberdades >= 2) v += 9 * antes.pedras.length;
    }
    if (n.casas[w] === outro && !vistos.has(w)) {
      const g = grupo(L, n.casas, w);
      g.pedras.forEach((p) => vistos.add(p));
      if (g.liberdades === 1) v += 5 * g.pedras.length;
      else if (g.liberdades === 2) v += 1.5;
    }
  }
  const x = i % L, y = Math.floor(i / L), borda = Math.min(x, y, L - 1 - x, L - 1 - y);
  const pedras = e.casas.filter((c) => c).length;
  if (pedras < L * 1.5) v += borda === 0 ? -6 : borda === 1 ? -2 : borda <= 3 ? 3 : 1;
  else if (borda === 0) v -= 1.5;
  // Território: a influência (estimada) muda a meu favor?
  v += (influencia(n.casas, L, eu) - influencia(e.casas, L, eu)) * 0.8;
  return v;
}
/** Saldo de casas sob influência de `eu`: cada pedra puxa as casas a até 3 passos (mais forte de perto). */
function influencia(casas: number[], L: number, eu: number): number {
  const campo = new Float32Array(casas.length);
  for (let i = 0; i < casas.length; i++) {
    const c = casas[i];
    if (!c) continue;
    const sinal = c === eu ? 1 : -1, x = i % L, y = Math.floor(i / L);
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d > 3) continue;
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= L || yy >= L) continue;
      campo[yy * L + xx] += sinal * (4 - d);
    }
  }
  let saldo = 0;
  for (let i = 0; i < casas.length; i++) {
    if (casas[i]) saldo += casas[i] === eu ? 1 : -1;
    else if (campo[i] > 1) saldo++;
    else if (campo[i] < -1) saldo--;
  }
  return saldo;
}
function lancesGo(e: EstadoGo): { i: number; n: EstadoGo }[] {
  const r: { i: number; n: EstadoGo }[] = [];
  for (let i = 0; i < e.casas.length; i++) {
    if (e.casas[i]) continue;
    // Não tapa o próprio olho (todos os vizinhos são seus e nenhum em atari).
    const viz = vizinhos(e.lado, i);
    if (viz.every((w) => e.casas[w] === e.vez && grupo(e.lado, e.casas, w).liberdades > 1)) continue;
    const n = jogarGo(e, i);
    if (n) r.push({ i, n });
  }
  return r;
}
export function iaGo(e: EstadoGo, nivel: NivelIA, rnd = Math.random): number {
  const op = lancesGo(e);
  if (!op.length) return -1;
  const p = pontuacaoGo(e);
  const saldo = e.vez === 1 ? p.pretas - p.brancas : p.brancas - p.pretas;
  // O outro passou e eu estou ganhando: passa também.
  if (e.passes === 1 && saldo > 0) return -1;
  const ruido = nivel === 'facil' ? 14 : nivel === 'medio' ? 3 : 0.5;
  let notas = op.map((o) => ({ ...o, v: valorGo(e, o.i, o.n) + (rnd() - 0.5) * ruido }));
  notas.sort((a, b) => b.v - a.v);
  const melhorSemResposta = notas[0].v;
  if (nivel === 'dificil') {
    // Olha a melhor resposta do outro para os 6 melhores lances.
    notas = notas.slice(0, 6).map((o) => {
      const resp = lancesGo(o.n);
      let pior = 0;
      for (const r of resp) pior = Math.max(pior, valorGo(o.n, r.i, r.n));
      return { ...o, v: o.v - pior * 0.7 };
    }).sort((a, b) => b.v - a.v);
  }
  const melhor = notas[0];
  // Nada que valha a pena: passa (no fim da partida, quando o tabuleiro está decidido).
  const cheio = e.casas.filter((c) => c).length > e.casas.length * 0.45;
  if (cheio && melhorSemResposta <= 0.5) return -1;
  if (nivel === 'facil' && rnd() < 0.2) return notas[Math.floor(rnd() * Math.min(notas.length, 8))].i;
  return melhor.i;
}
export const jogarOuPassarGo = (e: EstadoGo, i: number) => (i < 0 ? passarGo(e) : jogarGo(e, i));

// --- Ludo: escolha do peão depois do dado ---
export function iaLudo(e: EstadoLudo, nivel: NivelIA, rnd = Math.random): number {
  const op = movimentosLudo(e);
  if (op.length <= 1 || nivel === 'facil') return op[Math.floor(rnd() * op.length)];
  const cor = e.cores[e.vez];
  const outros = e.cores.filter((c) => c !== cor);
  /** Peões de outras cores que alcançam a casa absoluta `abs` com um dado (1 a 6). */
  const ameaca = (abs: number) => outros.reduce((s, c) => s + e.peoes[c].filter((q) => {
    const qa = absoluta(c, q);
    if (qa < 0) return q < 0 && abs === absoluta(c, 0) ;
    const dist = (abs - qa + 52) % 52;
    return dist >= 1 && dist <= 6 && q + dist <= 50;
  }).length, 0);
  let melhor = op[0], mv = -Infinity;
  for (const k of op) {
    const de = e.peoes[cor][k], para = destino(e, k)!;
    const abs = absoluta(cor, para), absDe = absoluta(cor, de);
    let v = para - Math.max(de, 0);
    if (de < 0) v += 14;
    if (para === CHEGADA) v += 16;
    else if (para > 50) v += 8;
    if (abs >= 0 && !SEGURAS.includes(abs) && outros.some((c) => e.peoes[c].filter((q) => absoluta(c, q) === abs).length === 1)) v += 22;
    if (abs >= 0 && SEGURAS.includes(abs)) v += 5;
    if (nivel === 'dificil') {
      if (abs >= 0 && !SEGURAS.includes(abs)) v -= 7 * ameaca(abs);
      if (absDe >= 0 && !SEGURAS.includes(absDe) && ameaca(absDe)) v += 6;
    }
    v += rnd() * 0.5;
    if (v > mv) { mv = v; melhor = k; }
  }
  return melhor;
}

/** Ponto único para o Web Worker: escolhe o lance do computador no jogo pedido. */
// --- Mancala ---
const regrasMancala: Regras<EstadoMancala, number> = {
  lances: lancesMancala,
  jogar: jogarMancala,
  vez: (e) => e.vez,
  fim: (e) => e.fim,
  avaliar(e, p) {
    const saldo = (e.casas[6] - e.casas[13]) * (p === 0 ? 1 : -1);
    // Passou da metade das 48 sementes: ganhou, mesmo sem acabar.
    if (e.casas[6] > 24 || e.casas[13] > 24) return Math.sign(saldo) * GANHA + saldo * 100;
    if (e.fim) return 0;
    // Sementes do próprio lado tendem a ser recolhidas no fim.
    let lado = 0;
    for (let i = 0; i < 6; i++) lado += e.casas[p * 7 + i] - e.casas[(1 - p) * 7 + i];
    return saldo * 100 + lado * 12;
  },
  // As que caem no próprio depósito primeiro: repetem a vez e costumam ser as melhores.
  ordenar: (e, l) => l.map((i) => ({ i, d: i + e.casas[i] === e.vez * 7 + 6 ? 1 : 0 })).sort((a, b) => b.d - a.d || b.i - a.i).map((x) => x.i),
};
export const iaMancala = (e: EstadoMancala, nivel: NivelIA, rnd = Math.random): number =>
  escolher(regrasMancala, e, nivel, { facil: 1, medio: 4, dificil: 11 }, rnd, 250_000);

export function jogarIA(jogo: string, estado: unknown, nivel: NivelIA): unknown {
  switch (jogo) {
    case 'quatro': return iaQuatro(estado as EstadoQuatro, nivel);
    case 'reversi': return iaReversi(estado as EstadoReversi, nivel);
    case 'damas': return iaDamas(estado as EstadoDamas, nivel);
    case 'xadrez': return iaXadrez(estado as EstadoXadrez, nivel);
    case 'trilha': return iaTrilha(estado as EstadoTrilha, nivel);
    case 'ur': return iaUr(estado as EstadoUr, nivel);
    case 'velha': return iaVelha(estado as EstadoVelha, nivel);
    case 'go': return iaGo(estado as EstadoGo, nivel);
    case 'ludo': return iaLudo(estado as EstadoLudo, nivel);
    case 'mancala': return iaMancala(estado as EstadoMancala, nivel);
    case 'pontinhos': return iaPontinhos(estado as EstadoPontinhos, nivel);
    default: throw new Error(`Sem computador para ${jogo}`);
  }
}
