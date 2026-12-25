/*
 * Grade de Países: 3 × 3, com uma pista em cada linha e em cada coluna. Cada casa pede um país que sirva
 * nas duas, e nenhum país se repete. O gerador só entrega grades com solução completa (nove países
 * diferentes) e guarda uma, para mostrar a quem desistir.
 */
import type { Aleatorio } from '@ja/contrato';
import { PAISES, normalizar, pais, type Pais } from '../paises/index.ts';

export type Pista =
  | { tipo: 'continente'; valor: string }
  | { tipo: 'litoral'; valor: boolean }
  | { tipo: 'vizinho'; valor: string }
  /** Quantidade exata, ou `min` para "tantos ou mais". */
  | { tipo: 'vizinhos'; valor: number; min?: boolean }
  /** `mais`: acima do valor; senão, abaixo. */
  | { tipo: 'populacao' | 'area'; valor: number; mais: boolean }
  | { tipo: 'letra'; valor: string };

export interface GradePaises {
  linhas: Pista[];
  colunas: Pista[];
  /** Uma solução, por casa (linha × 3 + coluna). */
  solucao: string[];
}
export type NivelGrade = 'facil' | 'medio' | 'dificil';

const CONTINENTES: Record<string, string> = { Africa: 'na África', Americas: 'nas Américas', Asia: 'na Ásia', Europe: 'na Europa', Oceania: 'na Oceania' };
/** Fronteira por terra que as duas bases confirmam (Sri Lanka e Índia, ligados só por um lado, não contam). */
const VIZINHOS = new Map(PAISES.map((p) => [p.id, p.vizinhos.filter((v) => pais(v)?.vizinhos.includes(p.id))]));
const inicial = (p: Pais) => normalizar(p.nome)[0].toUpperCase();

export function serve(q: Pista, p: Pais): boolean {
  switch (q.tipo) {
    case 'continente': return p.regiao === q.valor;
    case 'litoral': return p.semLitoral !== q.valor;
    case 'vizinho': return VIZINHOS.get(p.id)!.includes(q.valor);
    case 'vizinhos': return q.min ? VIZINHOS.get(p.id)!.length >= q.valor : VIZINHOS.get(p.id)!.length === q.valor;
    // População 0 é falta de dado (Kosovo): não serve em nenhuma pista de população.
    case 'populacao': return p.populacao > 0 && (q.mais ? p.populacao > q.valor : p.populacao < q.valor);
    case 'area': return q.mais ? p.area > q.valor : p.area < q.valor;
    case 'letra': return inicial(p) === q.valor;
  }
}

const milhar = (n: number) => n.toLocaleString('pt-BR');
const quantia = (n: number) => (n >= 1e6 ? `${milhar(n / 1e6)} ${n === 1e6 ? 'milhão' : 'milhões'}` : n >= 1000 ? `${milhar(n / 1000)} mil` : milhar(n));
const plural = (n: number) => (n === 1 ? '1 vizinho' : `${n} vizinhos`);

export function textoPista(q: Pista): string {
  switch (q.tipo) {
    case 'continente': return `Fica ${CONTINENTES[q.valor]}`;
    case 'litoral': return q.valor ? 'Tem litoral' : 'Sem litoral';
    case 'vizinho': return `Faz fronteira com ${pais(q.valor).nome}`;
    case 'vizinhos': return q.valor === 0 ? 'Sem vizinhos por terra' : q.min ? `${q.valor} vizinhos ou mais` : `Só ${plural(q.valor)}`;
    case 'populacao': return `${q.mais ? 'Mais' : 'Menos'} de ${quantia(q.valor)} de habitantes`.replace(' mil de ', ' mil ');
    case 'area': return `${q.mais ? 'Mais' : 'Menos'} de ${quantia(q.valor)}${q.valor >= 1e6 ? ' de' : ''} km²`;
    case 'letra': return `Começa com ${q.valor}`;
  }
}

/** Por que o país não serve na pista ("Peru fica nas Américas."). */
export function motivo(q: Pista, p: Pais): string {
  const n = VIZINHOS.get(p.id)!.length;
  switch (q.tipo) {
    case 'continente': return `${p.nome}: fica ${CONTINENTES[p.regiao]}.`;
    case 'litoral': return `${p.nome}: ${p.semLitoral ? 'não tem' : 'tem'} litoral.`;
    case 'vizinho': return `${p.nome}: não faz fronteira com ${pais(q.valor).nome}.`;
    case 'vizinhos': return `${p.nome}: ${n ? `tem ${plural(n)}` : 'não tem vizinhos por terra'}.`;
    case 'populacao': return p.populacao ? `${p.nome}: tem ${p.populacao >= 1e6 ? `${(p.populacao / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} milhões de` : milhar(p.populacao)} habitantes.` : `${p.nome}: a base não tem a população.`;
    case 'area': return `${p.nome}: tem ${p.area < 1 ? 'menos de 1' : milhar(p.area)} km².`;
    case 'letra': return `${p.nome}: começa com ${inicial(p)}.`;
  }
}

/** Acerto (null) ou o motivo de o país não servir na casa. */
export function conferirCasa(g: GradePaises, casa: number, p: Pais): string | null {
  for (const q of [g.linhas[Math.floor(casa / 3)], g.colunas[casa % 3]]) if (!serve(q, p)) return motivo(q, p);
  return null;
}

/** Países diferentes, um por casa, a partir das opções de cada uma (emparelhamento por caminhos de aumento), ou null. */
export function emparelhar(opcoes: string[][]): string[] | null {
  const casaDo = new Map<string, number>();
  const tentar = (c: number, vistos: Set<string>): boolean => {
    for (const id of opcoes[c]) {
      if (vistos.has(id)) continue;
      vistos.add(id);
      const ocupa = casaDo.get(id);
      if (ocupa === undefined || tentar(ocupa, vistos)) { casaDo.set(id, c); return true; }
    }
    return false;
  };
  for (let c = 0; c < opcoes.length; c++) if (!tentar(c, new Set())) return null;
  const r: string[] = Array(opcoes.length).fill('');
  for (const [id, c] of casaDo) r[c] = id;
  return r;
}

/** Países que servem em cada pista, calculados uma vez: o gerador testa milhares de grades. */
const servem = new Map<string, Set<string>>();
function paisesDa(q: Pista): Set<string> {
  const k = JSON.stringify(q);
  let r = servem.get(k);
  if (!r) servem.set(k, (r = new Set(PAISES.filter((p) => serve(q, p)).map((p) => p.id))));
  return r;
}
export function opcoesDaCasa(l: Pista, c: Pista): string[] {
  const daColuna = paisesDa(c);
  return [...paisesDa(l)].filter((id) => daColuna.has(id));
}

/** Países com fronteiras bastantes para dar uma pista de vizinho. */
const COM_VIZINHOS = PAISES.filter((p) => VIZINHOS.get(p.id)!.length >= 4);
/** Letras com países bastantes. */
const LETRAS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((l) => PAISES.filter((p) => inicial(p) === l).length >= 8);

function sortearPista(tipo: Pista['tipo'], rnd: Aleatorio): Pista {
  const um = <T>(l: readonly T[]) => l[rnd.inteiro(l.length)];
  switch (tipo) {
    case 'continente': return { tipo, valor: um(['Africa', 'Americas', 'Asia', 'Europe', 'Oceania']) };
    case 'litoral': return { tipo, valor: rnd.inteiro(3) === 0 };
    case 'vizinho': return { tipo, valor: um(COM_VIZINHOS).id };
    case 'vizinhos': return um([{ tipo, valor: 0 }, { tipo, valor: 1 }, { tipo, valor: 2 }, { tipo, valor: 3 }, { tipo, valor: 5, min: true }, { tipo, valor: 6, min: true }]);
    case 'populacao': return um([{ tipo, valor: 1e6, mais: false }, { tipo, valor: 5e6, mais: false }, { tipo, valor: 1e7, mais: true }, { tipo, valor: 3e7, mais: true }, { tipo, valor: 5e7, mais: true }]);
    case 'area': return um([{ tipo, valor: 1e4, mais: false }, { tipo, valor: 5e4, mais: false }, { tipo, valor: 3e5, mais: true }, { tipo, valor: 1e6, mais: true }]);
    case 'letra': return { tipo, valor: um(LETRAS) };
  }
}

/**
 * Tipos de pista de cada nível, o mínimo de países que servem em cada casa e a soma máxima da grade
 * inteira (o Difícil precisa ser apertado, não só ter outras pistas).
 */
const NIVEIS: Record<NivelGrade, { tipos: Pista['tipo'][]; minimo: number; soma: number }> = {
  facil: { tipos: ['continente', 'continente', 'litoral', 'populacao', 'area', 'letra'], minimo: 6, soma: Infinity },
  medio: { tipos: ['continente', 'continente', 'litoral', 'vizinho', 'vizinhos', 'populacao', 'area', 'letra'], minimo: 3, soma: 110 },
  dificil: { tipos: ['continente', 'vizinho', 'vizinho', 'vizinhos', 'populacao', 'area', 'letra'], minimo: 1, soma: 45 },
};

export function gerarGrade(nivel: NivelGrade, rnd: Aleatorio): GradePaises {
  const { tipos, minimo, soma } = NIVEIS[nivel];
  for (;;) {
    const pistas: Pista[] = [];
    while (pistas.length < 6) {
      const q = sortearPista(tipos[rnd.inteiro(tipos.length)], rnd);
      const lado = pistas.length < 3 ? pistas : pistas.slice(3);
      // Num lado, no máximo duas pistas do mesmo tipo; entre os lados, só "faz fronteira" pode cruzar com ela mesma.
      if (pistas.some((x) => JSON.stringify(x) === JSON.stringify(q)) || lado.filter((x) => x.tipo === q.tipo).length >= 2) continue;
      if (pistas.length >= 3 && q.tipo !== 'vizinho' && pistas.slice(0, 3).some((x) => x.tipo === q.tipo)) break;
      pistas.push(q);
    }
    if (pistas.length < 6) continue;
    const linhas = pistas.slice(0, 3), colunas = pistas.slice(3);
    const opcoes: string[][] = [];
    for (let k = 0; k < 9; k++) {
      const o = opcoesDaCasa(linhas[Math.floor(k / 3)], colunas[k % 3]);
      if (o.length < minimo) break;
      opcoes.push(o);
    }
    if (opcoes.length < 9 || opcoes.reduce((t, o) => t + o.length, 0) > soma) continue;
    const solucao = emparelhar(opcoes.map((o) => rnd.embaralhar([...o])));
    if (solucao) return { linhas, colunas, solucao };
  }
}
