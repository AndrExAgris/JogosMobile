/*
 * Pôquer Fechado (5 Card Draw), decidido com o André em 03/12/2026: 2 a 6 jogadores, 1.000 fichas,
 * blinds de 10 e 20, sem limite. Cinco cartas fechadas para cada um, uma rodada de apostas, uma troca
 * (até 3 cartas, ou 4 quem mostra um Ás que fica na mão) e outra rodada de apostas. Vale a mão de 5.
 * Com dois jogadores, o botão paga o blind pequeno e fala primeiro na primeira rodada.
 * Se o monte acabar na troca, os descartes são embaralhados e viram o monte.
 */
import { criarAleatorio } from '@ja/contrato';
import { BLIND_GRANDE, BLIND_PEQUENO, FICHAS_INICIAIS, comparar, melhorMao, nomeMao, type CartaPoquer, type ResultadoMao } from '../poquer/index.ts';

export type FaseFechado = 'aposta1' | 'troca' | 'aposta2';

export interface EstadoFechado {
  semente: string;
  jogadores: number;
  fichas: number[];
  numero: number;
  botao: number;
  cartas: CartaPoquer[][];
  monte: CartaPoquer[];
  descartes: CartaPoquer[];
  fase: FaseFechado;
  apostas: number[];
  total: number[];
  largou: boolean[];
  fora: boolean[];
  agiu: boolean[];
  /** Quantas cartas cada um trocou nesta mão (-1: ainda não trocou). */
  trocou: number[];
  vez: number;
  minAumento: number;
  ultima: { assento: number; texto: string } | null;
  ultimaMao: ResultadoMao | null;
  vencedor: number | null;
}

export type AcaoFechado =
  | { tipo: 'largar' }
  | { tipo: 'passar' }
  | { tipo: 'pagar' }
  | { tipo: 'apostar'; ate: number }
  /** Índices (0 a 4) das cartas da mão que vão para o descarte. Vazio: fica com a mão. */
  | { tipo: 'trocar'; cartas: number[] };

export const maxTroca = (mao: CartaPoquer[], trocar: number[]) =>
  mao.some((c, i) => c.v === 14 && !trocar.includes(i)) ? 4 : 3;

const proximo = (e: EstadoFechado, de: number, ok: (i: number) => boolean) => {
  for (let k = 1; k <= e.jogadores; k++) { const i = (de + k) % e.jogadores; if (ok(i)) return i; }
  return -1;
};
const naMao = (e: EstadoFechado, i: number) => !e.fora[i] && !e.largou[i];
const podeAgir = (e: EstadoFechado, i: number) => naMao(e, i) && e.fichas[i] > 0;
export const maiorApostaF = (e: Pick<EstadoFechado, 'apostas'>) => Math.max(0, ...e.apostas);
export const poteF = (e: Pick<EstadoFechado, 'total'>) => e.total.reduce((a, b) => a + b, 0);

function baralho(semente: string, numero: number): CartaPoquer[] {
  const c: CartaPoquer[] = [];
  for (let n = 0; n < 4; n++) for (let v = 2; v <= 14; v++) c.push({ n, v });
  return criarAleatorio(`${semente}:fechado:${numero}`).embaralhar(c);
}

function por(e: EstadoFechado, i: number, valor: number) {
  const v = Math.min(valor, e.fichas[i]);
  e.fichas[i] -= v; e.apostas[i] += v; e.total[i] += v;
}

function darMao(base: EstadoFechado): EstadoFechado {
  const j = base.jogadores;
  const e: EstadoFechado = {
    ...base, fichas: base.fichas.slice(), apostas: Array(j).fill(0), total: Array(j).fill(0), largou: Array(j).fill(false),
    agiu: Array(j).fill(false), trocou: Array(j).fill(-1), fase: 'aposta1', minAumento: BLIND_GRANDE, ultima: null, descartes: [],
  };
  const b = baralho(e.semente, e.numero);
  let k = 0;
  e.cartas = Array.from({ length: j }, (_, i) => (e.fora[i] ? [] : b.slice(5 * k, 5 * ++k)));
  e.monte = b.slice(5 * k);
  const vivos = e.fichas.filter((_, i) => !e.fora[i]).length;
  const pequeno = vivos === 2 ? e.botao : proximo(e, e.botao, (i) => !e.fora[i]);
  const grande = proximo(e, pequeno, (i) => !e.fora[i]);
  por(e, pequeno, BLIND_PEQUENO);
  por(e, grande, BLIND_GRANDE);
  e.vez = proximo(e, grande, (i) => podeAgir(e, i));
  return talvezAvancar(e);
}

export function novoFechado(jogadores: number, semente: string): EstadoFechado {
  return darMao({
    semente, jogadores, fichas: Array(jogadores).fill(FICHAS_INICIAIS), numero: 0, botao: 0, cartas: [], monte: [], descartes: [], fase: 'aposta1',
    apostas: [], total: [], largou: [], fora: Array(jogadores).fill(false), agiu: [], trocou: [], vez: 0, minAumento: BLIND_GRANDE,
    ultima: null, ultimaMao: null, vencedor: null,
  });
}

function mostrarEDividir(e: EstadoFechado): EstadoFechado {
  const fichas = e.fichas.slice();
  const vivos = e.cartas.map((_, i) => i).filter((i) => naMao(e, i));
  const valores = new Map(vivos.map((i) => [i, melhorMao(e.cartas[i])]));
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
    quem.sort((a, b) => ((a - e.botao - 1 + e.jogadores) % e.jogadores) - ((b - e.botao - 1 + e.jogadores) % e.jogadores));
    const cada = Math.floor(parte / quem.length);
    quem.forEach((i, k) => ganhos.set(i, (ganhos.get(i) ?? 0) + cada + (k < parte - cada * quem.length ? 1 : 0)));
  }
  for (const [i, g] of ganhos) fichas[i] += g;
  const mostradas = vivos.length > 1 ? vivos.map((i) => ({ assento: i, cartas: e.cartas[i], nome: nomeMao(valores.get(i)!) })) : [];
  return fecharMao(e, fichas, { ganhos: [...ganhos].map(([assento, f]) => ({ assento, fichas: f })), mostradas, mesa: [], pote: poteF(e) });
}

function fecharMao(e: EstadoFechado, fichas: number[], r: ResultadoMao): EstadoFechado {
  const fora = e.fora.map((f, i) => f || fichas[i] <= 0);
  const restam = fora.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
  const n: EstadoFechado = { ...e, fichas, fora, ultimaMao: r, apostas: Array(e.jogadores).fill(0), total: Array(e.jogadores).fill(0) };
  if (restam.length <= 1) return { ...n, vencedor: restam[0] ?? null, vez: -1 };
  return darMao({ ...n, numero: e.numero + 1, botao: proximo(n, e.botao, (i) => !fora[i]) });
}

function talvezAvancar(e: EstadoFechado): EstadoFechado {
  const vivos = e.cartas.map((_, i) => i).filter((i) => naMao(e, i));
  if (vivos.length === 1) {
    const fichas = e.fichas.slice();
    fichas[vivos[0]] += poteF(e);
    return fecharMao(e, fichas, { ganhos: [{ assento: vivos[0], fichas: poteF(e) }], mostradas: [], mesa: [], pote: poteF(e) });
  }
  if (e.fase === 'troca') {
    // Todos na mão trocam, inclusive quem está sem fichas (all-in).
    const falta = vivos.filter((i) => e.trocou[i] < 0);
    if (falta.length) return falta.includes(e.vez) ? e : { ...e, vez: proximo(e, e.vez, (i) => falta.includes(i)) };
    const n: EstadoFechado = { ...e, fase: 'aposta2', apostas: Array(e.jogadores).fill(0), agiu: Array(e.jogadores).fill(false), minAumento: BLIND_GRANDE };
    n.vez = proximo(n, e.botao, (i) => podeAgir(n, i));
    return talvezAvancar(n);
  }
  const max = maiorApostaF(e);
  const ativos = vivos.filter((i) => e.fichas[i] > 0);
  const pendentes = ativos.filter((i) => !e.agiu[i] || e.apostas[i] < max);
  const sozinho = ativos.length <= 1 && ativos.every((i) => e.apostas[i] >= max);
  if (pendentes.length && !sozinho) {
    if (!pendentes.includes(e.vez)) return { ...e, vez: proximo(e, e.vez, (i) => pendentes.includes(i)) };
    return e;
  }
  if (e.fase === 'aposta2') return mostrarEDividir(e);
  // Fim da primeira rodada: troca, a começar à esquerda do botão.
  const n: EstadoFechado = { ...e, fase: 'troca', apostas: Array(e.jogadores).fill(0) };
  n.vez = proximo(n, e.botao, (i) => naMao(n, i));
  return talvezAvancar(n);
}

export function aplicarFechado(e: EstadoFechado, assento: number, a: AcaoFechado): EstadoFechado | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (assento !== e.vez) return 'Não é a sua vez.';
  if (e.fase === 'troca') {
    if (a.tipo !== 'trocar') return 'Agora é a hora de trocar.';
    const idx = [...new Set(a.cartas)].filter((i) => Number.isInteger(i) && i >= 0 && i < 5);
    const mao = e.cartas[assento];
    if (idx.length > maxTroca(mao, idx)) return `Dá para trocar até ${maxTroca(mao, idx)} cartas.`;
    const monte = e.monte.slice();
    let descartes = [...e.descartes, ...idx.map((i) => mao[i])];
    const nova = mao.slice();
    for (const i of idx) {
      if (!monte.length) {
        monte.push(...criarAleatorio(`${e.semente}:fechado:${e.numero}:re:${descartes.length}`).embaralhar(descartes));
        descartes = [];
      }
      nova[i] = monte.shift()!;
    }
    const n: EstadoFechado = {
      ...e, monte, descartes, cartas: e.cartas.map((c, i) => (i === assento ? nova : c)), trocou: e.trocou.map((t, i) => (i === assento ? idx.length : t)),
      ultima: { assento, texto: idx.length ? `Trocou ${idx.length}` : 'Ficou com a mão' },
    };
    n.vez = proximo(n, assento, (i) => naMao(n, i) && n.trocou[i] < 0);
    return talvezAvancar(n);
  }
  const max = maiorApostaF(e);
  const minha = e.apostas[assento];
  const n: EstadoFechado = { ...e, fichas: e.fichas.slice(), apostas: e.apostas.slice(), total: e.total.slice(), largou: e.largou.slice(), agiu: e.agiu.slice() };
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
      n.agiu = n.agiu.map((_, i) => i === assento);
      n.ultima = { assento, texto: n.fichas[assento] === 0 ? 'Tudo (all-in)' : max === 0 ? `Apostou ${ate}` : `Aumentou para ${ate}` };
      break;
    }
    default:
      return 'Jogada inválida.';
  }
  n.vez = proximo(n, assento, (i) => podeAgir(n, i));
  return talvezAvancar(n);
}

export function limitesF(e: Pick<EstadoFechado, 'apostas' | 'fichas' | 'minAumento'>, assento: number) {
  const max = maiorApostaF(e);
  const minha = e.apostas[assento];
  const teto = minha + e.fichas[assento];
  return { pagar: Math.min(max - minha, e.fichas[assento]), minimo: Math.min(teto, max + e.minAumento), maximo: teto, max };
}

export function jogadasFechado(e: EstadoFechado, assento: number): AcaoFechado[] {
  if (e.vencedor !== null || e.vez !== assento) return [];
  if (e.fase === 'troca') return [{ tipo: 'trocar', cartas: [] }, { tipo: 'trocar', cartas: descarteSugerido(e.cartas[assento]) }];
  const l = limitesF(e, assento);
  const r: AcaoFechado[] = [];
  if (l.pagar > 0) r.push({ tipo: 'largar' }, { tipo: 'pagar' }); else r.push({ tipo: 'passar' });
  if (l.maximo > l.max) r.push({ tipo: 'apostar', ate: l.minimo }, { tipo: 'apostar', ate: l.maximo });
  return r;
}

export function retirarFechado(e: EstadoFechado, assento: number): EstadoFechado {
  if (e.vencedor !== null || e.fora[assento]) return e;
  const n: EstadoFechado = { ...e, largou: e.largou.map((x, i) => x || i === assento), fora: e.fora.map((x, i) => x || i === assento) };
  const restam = n.fora.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
  if (restam.length === 1) {
    const fichas = n.fichas.slice();
    fichas[restam[0]] += poteF(n);
    return { ...n, fichas, vencedor: restam[0], vez: -1, total: Array(n.jogadores).fill(0), apostas: Array(n.jogadores).fill(0) };
  }
  if (n.vez === assento) n.vez = proximo(n, assento, (i) => (n.fase === 'troca' ? naMao(n, i) && n.trocou[i] < 0 : podeAgir(n, i)));
  return talvezAvancar(n);
}

export type VisaoFechado = Omit<EstadoFechado, 'cartas' | 'monte' | 'descartes'> & { cartas: (CartaPoquer[] | number)[]; monte: number };

export function visaoFechado(e: EstadoFechado, assento: number): VisaoFechado {
  const resto: Partial<EstadoFechado> = { ...e };
  delete resto.descartes;
  return { ...(resto as Omit<EstadoFechado, 'descartes'>), cartas: e.cartas.map((c, i) => (i === assento ? c : c.length)), monte: e.monte.length };
}

// --- Computador ---

/**
 * Descarte comum: fica com o que já forma jogo (par, dois pares, trinca, quadra, sequência, flush,
 * full); com quatro para flush ou sequência aberta, troca uma; senão fica com as duas maiores (ou o Ás
 * e troca quatro).
 */
export function descarteSugerido(mao: CartaPoquer[]): number[] {
  const v = melhorMao(mao);
  if (v[0] >= 4 && v[0] !== 7) return [];
  const cont = new Map<number, number>();
  for (const c of mao) cont.set(c.v, (cont.get(c.v) ?? 0) + 1);
  if (v[0] >= 1) {
    // Fica com os grupos (e, na quadra, com tudo).
    if (v[0] === 7) return [];
    return mao.map((c, i) => (cont.get(c.v)! >= 2 ? -1 : i)).filter((i) => i >= 0);
  }
  for (let n = 0; n < 4; n++) {
    const fora = mao.map((c, i) => (c.n !== n ? i : -1)).filter((i) => i >= 0);
    if (fora.length === 1) return fora;
  }
  // Quatro em sequência aberta.
  const ordem = mao.map((c, i) => [c.v, i]).sort((a, b) => a[0] - b[0]);
  for (const tirar of [0, 4]) {
    const r = ordem.filter((_, k) => k !== tirar);
    if (r[3][0] - r[0][0] === 3 && r[0][0] >= 2 && r[3][0] <= 13) return [ordem[tirar][1]];
  }
  const ias = mao.map((c, i) => [c.v, i]).sort((a, b) => b[0] - a[0]);
  if (ias[0][0] === 14) return ias.slice(1).map((x) => x[1]);
  return ias.slice(2).map((x) => x[1]);
}

/** Chance de vencer contra `oponentes` mãos ao acaso (que também trocam), por simulação. */
export function equidadeFechado(mao: CartaPoquer[], vaiTrocar: boolean, oponentes: number, rnd: () => number, simulacoes = 200): number {
  const usadas = new Set(mao.map((c) => c.n * 20 + c.v));
  const resto: CartaPoquer[] = [];
  for (let n = 0; n < 4; n++) for (let v = 2; v <= 14; v++) if (!usadas.has(n * 20 + v)) resto.push({ n, v });
  let pontos = 0;
  for (let s = 0; s < simulacoes; s++) {
    const b = resto.slice();
    const tirar = () => b.splice(Math.floor(rnd() * b.length), 1)[0];
    const trocar = (m: CartaPoquer[]) => { const r = m.slice(); for (const i of descarteSugerido(m)) r[i] = tirar(); return r; };
    const eu = melhorMao(vaiTrocar ? trocar(mao) : mao);
    let ganho = 1;
    for (let o = 0; o < oponentes; o++) {
      const outra = [tirar(), tirar(), tirar(), tirar(), tirar()];
      const c = comparar(eu, melhorMao(vaiTrocar ? trocar(outra) : outra));
      if (c < 0) { ganho = 0; break; }
      if (c === 0) ganho = Math.min(ganho, 0.5);
    }
    pontos += ganho;
  }
  return pontos / simulacoes;
}

export function jogadaFechado(e: EstadoFechado, assento: number, nivel: 'facil' | 'medio' | 'dificil', rnd: () => number): AcaoFechado {
  const mao = e.cartas[assento];
  if (e.fase === 'troca') {
    // O fácil às vezes troca demais.
    const d = descarteSugerido(mao);
    if (nivel === 'facil' && rnd() < 0.3 && d.length < 3) {
      const extra = [0, 1, 2, 3, 4].filter((i) => !d.includes(i)).slice(0, 3 - d.length);
      return { tipo: 'trocar', cartas: [...d, ...extra].slice(0, maxTroca(mao, [...d, ...extra])) };
    }
    return { tipo: 'trocar', cartas: d };
  }
  const l = limitesF(e, assento);
  const oponentes = e.cartas.filter((_, i) => i !== assento && naMao(e, i)).length;
  const eq = equidadeFechado(mao, e.fase === 'aposta1', Math.max(1, oponentes), rnd, nivel === 'dificil' ? 200 : nivel === 'medio' ? 120 : 50);
  const p = poteF(e);
  const preco = l.pagar / Math.max(1, p + l.pagar);
  const ruido = nivel === 'facil' ? (rnd() - 0.5) * 0.3 : nivel === 'medio' ? (rnd() - 0.5) * 0.1 : 0;
  const forca = eq + ruido;
  const justo = 1 / (oponentes + 1);
  // Na segunda rodada, quem trocou pouco mostra força: o difícil leva isso em conta.
  const blefe = nivel === 'dificil' ? 0.08 : nivel === 'medio' ? 0.04 : 0.02;
  const podeApostar = l.maximo > l.max;
  const tamanho = (fr: number) => ({ tipo: 'apostar' as const, ate: Math.max(l.minimo, Math.min(l.maximo, l.max + Math.round((p * fr) / 10) * 10)) });
  if (podeApostar && (forca > justo + 0.3 || (rnd() < blefe && e.fase === 'aposta2' && e.trocou[assento] <= 1))) {
    if (forca > 0.85 && rnd() < 0.3) return { tipo: 'apostar', ate: l.maximo };
    return tamanho(forca > justo + 0.45 ? 1 : 0.6);
  }
  if (l.pagar === 0) return podeApostar && forca > justo + 0.15 && rnd() < 0.5 ? tamanho(0.5) : { tipo: 'passar' };
  if (forca >= preco + (nivel === 'facil' ? 0 : 0.05) || (l.pagar <= BLIND_GRANDE && forca > justo * 0.7)) return { tipo: 'pagar' };
  return { tipo: 'largar' };
}
