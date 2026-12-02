/*
 * Pôquer Texas Hold'em sem limite (decidido com o André em 02/12/2026): 2 a 8 jogadores,
 * 1.000 fichas cada, blinds fixos de 10 e 20, até alguém ficar com todas as fichas.
 * Duas cartas para cada um e cinco na mesa (3 no flop, 1 no turn, 1 no river); vale a
 * melhor combinação de 5 entre as 7. Com dois jogadores, o botão paga o blind pequeno e
 * fala primeiro antes do flop. Potes paralelos para quem fica sem fichas no meio da mão.
 */
import { criarAleatorio } from '@ja/contrato';

/** Carta do baralho francês: naipe 0 ♠, 1 ♥, 2 ♦, 3 ♣; valor 2 a 14 (Ás = 14). */
export interface CartaPoquer { n: number; v: number }

export const FICHAS_INICIAIS = 1000;
export const BLIND_PEQUENO = 10;
export const BLIND_GRANDE = 20;
export const NOMES_MAO = ['Carta alta', 'Um par', 'Dois pares', 'Trinca', 'Sequência', 'Flush', 'Full house', 'Quadra', 'Straight flush', 'Royal flush'];

export type Fase = 'preflop' | 'flop' | 'turn' | 'river';

export interface ResultadoMao {
  /** Fichas ganhas por assento nesta mão (só quem ganhou algo). */
  ganhos: { assento: number; fichas: number }[];
  /** Cartas mostradas no fim (vazio quando todos largaram). */
  mostradas: { assento: number; cartas: CartaPoquer[]; nome: string }[];
  mesa: CartaPoquer[];
  pote: number;
}

export interface EstadoPoquer {
  semente: string;
  jogadores: number;
  fichas: number[];
  numero: number;
  botao: number;
  cartas: CartaPoquer[][];
  /** As cinco cartas da mesa (as fechadas ficam escondidas na visão). */
  monte: CartaPoquer[];
  abertas: number;
  fase: Fase;
  /** Aposta de cada um nesta rodada de apostas. */
  apostas: number[];
  /** Quanto cada um pôs no pote nesta mão. */
  total: number[];
  largou: boolean[];
  /** Fora da partida (sem fichas ou saiu da sala). */
  fora: boolean[];
  agiu: boolean[];
  vez: number;
  /** Tamanho do último aumento (o próximo tem que ser pelo menos igual). */
  minAumento: number;
  ultima: { assento: number; texto: string } | null;
  ultimaMao: ResultadoMao | null;
  vencedor: number | null;
}

export type AcaoPoquer =
  | { tipo: 'largar' }
  | { tipo: 'passar' }
  | { tipo: 'pagar' }
  /** Aposta ou aumento: `ate` é o total que fica apostado nesta rodada. */
  | { tipo: 'apostar'; ate: number };

const proximo = (e: EstadoPoquer, de: number, ok: (i: number) => boolean) => {
  for (let k = 1; k <= e.jogadores; k++) { const i = (de + k) % e.jogadores; if (ok(i)) return i; }
  return -1;
};
const naMao = (e: EstadoPoquer, i: number) => !e.fora[i] && !e.largou[i];
const podeAgir = (e: EstadoPoquer, i: number) => naMao(e, i) && e.fichas[i] > 0;
export const maiorAposta = (e: Pick<EstadoPoquer, 'apostas'>) => Math.max(0, ...e.apostas);
export const pote = (e: Pick<EstadoPoquer, 'total'>) => e.total.reduce((a, b) => a + b, 0);

function baralhoMao(semente: string, numero: number): CartaPoquer[] {
  const c: CartaPoquer[] = [];
  for (let n = 0; n < 4; n++) for (let v = 2; v <= 14; v++) c.push({ n, v });
  return criarAleatorio(`${semente}:poquer:${numero}`).embaralhar(c);
}

/** Põe o blind (ou o que tiver, se for menos). */
function por(e: EstadoPoquer, i: number, valor: number) {
  const v = Math.min(valor, e.fichas[i]);
  e.fichas[i] -= v; e.apostas[i] += v; e.total[i] += v;
}

function darMao(base: EstadoPoquer): EstadoPoquer {
  const e: EstadoPoquer = {
    ...base, fichas: base.fichas.slice(), apostas: Array(base.jogadores).fill(0), total: Array(base.jogadores).fill(0),
    largou: Array(base.jogadores).fill(false), agiu: Array(base.jogadores).fill(false), fase: 'preflop', abertas: 0, minAumento: BLIND_GRANDE, ultima: null,
  };
  const b = baralhoMao(e.semente, e.numero);
  e.cartas = Array.from({ length: e.jogadores }, (_, i) => (e.fora[i] ? [] : [b[i * 2], b[i * 2 + 1]]));
  e.monte = b.slice(e.jogadores * 2, e.jogadores * 2 + 5);
  const vivos = e.fichas.filter((_, i) => !e.fora[i]).length;
  // Dois jogadores: o botão é o blind pequeno.
  const pequeno = vivos === 2 ? e.botao : proximo(e, e.botao, (i) => !e.fora[i]);
  const grande = proximo(e, pequeno, (i) => !e.fora[i]);
  por(e, pequeno, BLIND_PEQUENO);
  por(e, grande, BLIND_GRANDE);
  e.vez = proximo(e, grande, (i) => podeAgir(e, i));
  return talvezAvancar(e);
}

export function novoPoquer(jogadores: number, semente: string): EstadoPoquer {
  return darMao({
    semente, jogadores, fichas: Array(jogadores).fill(FICHAS_INICIAIS), numero: 0, botao: 0, cartas: [], monte: [], abertas: 0, fase: 'preflop',
    apostas: [], total: [], largou: [], fora: Array(jogadores).fill(false), agiu: [], vez: 0, minAumento: BLIND_GRANDE, ultima: null, ultimaMao: null, vencedor: null,
  });
}

// --- Avaliação das mãos ---

/** Valor comparável de 5 cartas: [categoria, desempates...]. */
function valor5(c: CartaPoquer[]): number[] {
  const vs = c.map((x) => x.v).sort((a, b) => b - a);
  const flush = c.every((x) => x.n === c[0].n);
  const unicos = [...new Set(vs)];
  let seq = 0;
  if (unicos.length === 5) {
    if (vs[0] - vs[4] === 4) seq = vs[0];
    else if (vs[0] === 14 && vs[1] === 5) seq = 5; // A-2-3-4-5
  }
  const cont = new Map<number, number>();
  for (const v of vs) cont.set(v, (cont.get(v) ?? 0) + 1);
  const grupos = [...cont].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const forma = grupos.map((g) => g[1]).join('');
  const ordem = grupos.map((g) => g[0]);
  if (seq && flush) return [seq === 14 ? 9 : 8, seq];
  if (forma === '41') return [7, ...ordem];
  if (forma === '32') return [6, ...ordem];
  if (flush) return [5, ...vs];
  if (seq) return [4, seq];
  if (forma === '311') return [3, ...ordem];
  if (forma === '221') return [2, ...ordem];
  if (forma === '2111') return [1, ...ordem];
  return [0, ...vs];
}

export function comparar(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0);
  return 0;
}

/** Melhor valor entre todas as combinações de 5 das cartas dadas (5 a 7). */
export function melhorMao(cartas: CartaPoquer[]): number[] {
  let melhor: number[] = [-1];
  const n = cartas.length;
  const escolha: CartaPoquer[] = [];
  const ir = (de: number) => {
    if (escolha.length === 5) { const v = valor5(escolha); if (comparar(v, melhor) > 0) melhor = v; return; }
    for (let i = de; i <= n - (5 - escolha.length); i++) { escolha.push(cartas[i]); ir(i + 1); escolha.pop(); }
  };
  ir(0);
  return melhor;
}
export const nomeMao = (v: number[]) => NOMES_MAO[v[0]] ?? '';

// --- Andamento da mão ---

/** Divide o pote (com os paralelos) entre os melhores de cada nível. */
function mostrarEDividir(e: EstadoPoquer): EstadoPoquer {
  const fichas = e.fichas.slice();
  const vivos = e.cartas.map((_, i) => i).filter((i) => naMao(e, i));
  const valores = new Map(vivos.map((i) => [i, melhorMao([...e.cartas[i], ...e.monte])]));
  const ganhos = new Map<number, number>();
  const niveis = [...new Set(e.total.filter((t) => t > 0))].sort((a, b) => a - b);
  let anterior = 0;
  for (const nivel of niveis) {
    const parte = e.total.reduce((s, t) => s + Math.max(0, Math.min(t, nivel) - anterior), 0);
    const aptos = vivos.filter((i) => e.total[i] >= nivel);
    anterior = nivel;
    if (!aptos.length || !parte) continue;
    let melhor: number[] = [-1];
    let quem: number[] = [];
    for (const i of aptos) {
      const c = comparar(valores.get(i)!, melhor);
      if (c > 0) { melhor = valores.get(i)!; quem = [i]; } else if (c === 0) quem.push(i);
    }
    // Sobra da divisão vai para o primeiro depois do botão.
    quem.sort((a, b) => ((a - e.botao - 1 + e.jogadores) % e.jogadores) - ((b - e.botao - 1 + e.jogadores) % e.jogadores));
    const cada = Math.floor(parte / quem.length);
    quem.forEach((i, k) => ganhos.set(i, (ganhos.get(i) ?? 0) + cada + (k < parte - cada * quem.length ? 1 : 0)));
  }
  for (const [i, g] of ganhos) fichas[i] += g;
  const mostradas = vivos.length > 1 ? vivos.map((i) => ({ assento: i, cartas: e.cartas[i], nome: nomeMao(valores.get(i)!) })) : [];
  return fecharMao(e, fichas, { ganhos: [...ganhos].map(([assento, f]) => ({ assento, fichas: f })), mostradas, mesa: vivos.length > 1 ? e.monte : e.monte.slice(0, e.abertas), pote: pote(e) });
}

function fecharMao(e: EstadoPoquer, fichas: number[], r: ResultadoMao): EstadoPoquer {
  const fora = e.fora.map((f, i) => f || fichas[i] <= 0);
  const restam = fora.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
  const n: EstadoPoquer = { ...e, fichas, fora, ultimaMao: r, apostas: Array(e.jogadores).fill(0), total: Array(e.jogadores).fill(0), abertas: Math.max(e.abertas, r.mesa.length) };
  if (restam.length <= 1) return { ...n, vencedor: restam[0] ?? null, vez: -1 };
  return darMao({ ...n, numero: e.numero + 1, botao: proximo(n, e.botao, (i) => !fora[i]) });
}

/** Rodada de apostas acabou? Abre a próxima carta, vai ao fim ou segue. */
function talvezAvancar(e: EstadoPoquer): EstadoPoquer {
  const vivos = e.cartas.map((_, i) => i).filter((i) => naMao(e, i));
  if (vivos.length === 1) {
    const fichas = e.fichas.slice();
    fichas[vivos[0]] += pote(e);
    return fecharMao(e, fichas, { ganhos: [{ assento: vivos[0], fichas: pote(e) }], mostradas: [], mesa: e.monte.slice(0, e.abertas), pote: pote(e) });
  }
  const max = maiorAposta(e);
  const ativos = vivos.filter((i) => e.fichas[i] > 0);
  const pendentes = ativos.filter((i) => !e.agiu[i] || e.apostas[i] < max);
  // Um só com fichas e já cobriu a aposta: ninguém mais decide nada.
  const sozinho = ativos.length <= 1 && ativos.every((i) => e.apostas[i] >= max);
  if (pendentes.length && !sozinho) {
    if (!pendentes.includes(e.vez)) return { ...e, vez: proximo(e, e.vez, (i) => pendentes.includes(i)) };
    return e;
  }
  if (e.fase === 'river' || sozinho) {
    return mostrarEDividir({ ...e, abertas: 5, fase: 'river' });
  }
  const fase: Fase = e.fase === 'preflop' ? 'flop' : e.fase === 'flop' ? 'turn' : 'river';
  const n: EstadoPoquer = {
    ...e, fase, abertas: fase === 'flop' ? 3 : fase === 'turn' ? 4 : 5, apostas: Array(e.jogadores).fill(0),
    agiu: Array(e.jogadores).fill(false), minAumento: BLIND_GRANDE,
  };
  n.vez = proximo(n, e.botao, (i) => podeAgir(n, i));
  return talvezAvancar(n);
}

export function aplicarPoquer(e: EstadoPoquer, assento: number, a: AcaoPoquer): EstadoPoquer | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (assento !== e.vez) return 'Não é a sua vez.';
  const max = maiorAposta(e);
  const minha = e.apostas[assento];
  const n: EstadoPoquer = { ...e, fichas: e.fichas.slice(), apostas: e.apostas.slice(), total: e.total.slice(), largou: e.largou.slice(), agiu: e.agiu.slice() };
  n.agiu[assento] = true;
  const pagar = (v: number) => { n.fichas[assento] -= v; n.apostas[assento] += v; n.total[assento] += v; };
  switch (a.tipo) {
    case 'largar':
      n.largou[assento] = true;
      n.ultima = { assento, texto: 'Largou' };
      break;
    case 'passar':
      if (minha < max) return 'Tem aposta para pagar.';
      n.ultima = { assento, texto: 'Passou' };
      break;
    case 'pagar': {
      if (minha >= max) return 'Não há aposta para pagar.';
      const v = Math.min(max - minha, e.fichas[assento]);
      pagar(v);
      n.ultima = { assento, texto: n.fichas[assento] === 0 ? 'Tudo (all-in)' : `Pagou ${v}` };
      break;
    }
    case 'apostar': {
      const teto = minha + e.fichas[assento];
      const ate = Math.min(Math.floor(a.ate), teto);
      const minimo = Math.min(teto, max + e.minAumento);
      if (!Number.isFinite(ate) || ate <= max || ate < minimo) return `A aposta mínima é ${minimo}.`;
      if (ate - max >= e.minAumento) n.minAumento = ate - max;
      pagar(ate - minha);
      // Aumento reabre a vez para os outros.
      n.agiu = n.agiu.map((x, i) => (i === assento ? true : false));
      n.ultima = { assento, texto: n.fichas[assento] === 0 ? 'Tudo (all-in)' : max === 0 ? `Apostou ${ate}` : `Aumentou para ${ate}` };
      break;
    }
    default:
      return 'Jogada inválida.';
  }
  n.vez = proximo(n, assento, (i) => podeAgir(n, i));
  return talvezAvancar(n);
}

/** Valores para a interface: quanto falta pagar e os limites da aposta. */
export function limites(e: Pick<EstadoPoquer, 'apostas' | 'fichas' | 'minAumento'>, assento: number) {
  const max = maiorAposta(e);
  const minha = e.apostas[assento];
  const teto = minha + e.fichas[assento];
  return { pagar: Math.min(max - minha, e.fichas[assento]), minimo: Math.min(teto, max + e.minAumento), maximo: teto, max };
}

export function jogadasPoquer(e: EstadoPoquer, assento: number): AcaoPoquer[] {
  if (e.vencedor !== null || e.vez !== assento) return [];
  const l = limites(e, assento);
  const r: AcaoPoquer[] = [];
  if (l.pagar > 0) r.push({ tipo: 'largar' }, { tipo: 'pagar' }); else r.push({ tipo: 'passar' });
  if (l.maximo > l.max) r.push({ tipo: 'apostar', ate: l.minimo }, { tipo: 'apostar', ate: l.maximo });
  return r;
}

/** Retira um jogador (saiu da sala): larga a mão e fica fora. */
export function retirarPoquer(e: EstadoPoquer, assento: number): EstadoPoquer {
  if (e.vencedor !== null || e.fora[assento]) return e;
  const n: EstadoPoquer = { ...e, largou: e.largou.map((x, i) => x || i === assento), fora: e.fora.map((x, i) => x || i === assento) };
  // O que ele já pôs fica no pote; as fichas dele somem da mesa.
  const restam = n.fora.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
  if (restam.length === 1) {
    const fichas = n.fichas.slice();
    fichas[restam[0]] += pote(n);
    return { ...n, fichas, vencedor: restam[0], vez: -1, total: Array(n.jogadores).fill(0), apostas: Array(n.jogadores).fill(0) };
  }
  if (n.vez === assento) n.vez = proximo(n, assento, (i) => podeAgir(n, i));
  return talvezAvancar(n);
}

// --- Visão ---

export type VisaoPoquer = Omit<EstadoPoquer, 'cartas' | 'monte'> & { cartas: (CartaPoquer[] | number)[]; monte: CartaPoquer[] };

export function visaoPoquer(e: EstadoPoquer, assento: number): VisaoPoquer {
  return { ...e, cartas: e.cartas.map((c, i) => (i === assento ? c : c.length)), monte: e.monte.slice(0, e.abertas) };
}

// --- Computador ---

export type NivelPoquer = 'facil' | 'medio' | 'dificil';

/** Chance de vencer (0 a 1) contra `oponentes` mãos ao acaso, por simulação. */
export function equidade(minhas: CartaPoquer[], mesa: CartaPoquer[], oponentes: number, rnd: () => number, simulacoes = 300): number {
  const usadas = new Set([...minhas, ...mesa].map((c) => c.n * 20 + c.v));
  const resto: CartaPoquer[] = [];
  for (let n = 0; n < 4; n++) for (let v = 2; v <= 14; v++) if (!usadas.has(n * 20 + v)) resto.push({ n, v });
  let pontos = 0;
  for (let s = 0; s < simulacoes; s++) {
    const b = resto.slice();
    const tirar = () => b.splice(Math.floor(rnd() * b.length), 1)[0];
    const m = [...mesa];
    while (m.length < 5) m.push(tirar());
    const eu = melhorMao([...minhas, ...m]);
    let ganho = 1;
    for (let o = 0; o < oponentes; o++) {
      const c = comparar(eu, melhorMao([tirar(), tirar(), ...m]));
      if (c < 0) { ganho = 0; break; }
      if (c === 0) ganho = Math.min(ganho, 0.5);
    }
    pontos += ganho;
  }
  return pontos / simulacoes;
}

export function jogadaPoquer(e: EstadoPoquer, assento: number, nivel: NivelPoquer, rnd: () => number): AcaoPoquer {
  const l = limites(e, assento);
  const oponentes = e.cartas.filter((_, i) => i !== assento && naMao(e, i)).length;
  const eq = equidade(e.cartas[assento], e.monte.slice(0, e.abertas), Math.max(1, oponentes), rnd, nivel === 'dificil' ? 250 : nivel === 'medio' ? 150 : 60);
  const p = pote(e);
  // Quanto da mão vale a pena colocar: chance de vencer contra o preço.
  const preco = l.pagar / Math.max(1, p + l.pagar);
  const ruido = nivel === 'facil' ? (rnd() - 0.5) * 0.3 : nivel === 'medio' ? (rnd() - 0.5) * 0.1 : 0;
  const forca = eq + ruido;
  const justo = 1 / (oponentes + 1);
  const blefe = nivel === 'dificil' ? 0.08 : nivel === 'medio' ? 0.04 : 0.02;
  const podeApostar = l.maximo > l.max;
  const tamanho = (fr: number) => ({ tipo: 'apostar' as const, ate: Math.max(l.minimo, Math.min(l.maximo, l.max + Math.round((p * fr) / 10) * 10)) });
  if (podeApostar && (forca > justo + 0.35 || (rnd() < blefe && e.fase !== 'preflop'))) {
    if (forca > 0.85 && rnd() < 0.3) return { tipo: 'apostar', ate: l.maximo };
    return tamanho(forca > justo + 0.5 ? 1 : 0.6);
  }
  if (l.pagar === 0) return podeApostar && forca > justo + 0.18 && rnd() < 0.5 ? tamanho(0.5) : { tipo: 'passar' };
  if (forca >= preco + (nivel === 'facil' ? 0 : 0.05) || (l.pagar <= BLIND_GRANDE && forca > justo * 0.7)) return { tipo: 'pagar' };
  return { tipo: 'largar' };
}
