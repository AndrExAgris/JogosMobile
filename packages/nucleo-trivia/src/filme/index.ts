/*
 * Adivinhe o Filme: até seis pistas, reveladas aos poucos (ano, gênero, país,
 * direção, elenco principal e prêmios). Filmes famosos do Wikidata (CC0).
 */
import { criarAleatorio } from '@ja/contrato';
import dados from '../../../../data/conhecimento/filmes.json';

export interface Filme {
  titulo: string; ano: number; generos: string[]; paises: string[]; direcao: string[]; elenco: string[]; premios: string[];
  /** Artigos na Wikipédia (sitelinks). */
  fama: number;
  /** Bilheteria mundial em dólares, quando o Wikidata tem. */
  bilheteria?: number;
  animacao?: boolean;
}
/** Ordem do arquivo: maiores bilheterias primeiro, depois os famosos sem bilheteria. */
export const FILMES = dados as Filme[];

/** Listas do jogo (pedido de 03/12/2026): populares, todos, animação e por década, dos anos 70 em diante. */
export const LISTAS: { id: string; titulo: string; descricao: string }[] = [
  { id: 'populares', titulo: 'Populares', descricao: 'As 300 maiores bilheterias' },
  { id: 'todos', titulo: 'Todos', descricao: 'Bilheterias e clássicos' },
  { id: 'animacao', titulo: 'Animação', descricao: 'Desenhos e animações' },
  ...[1970, 1980, 1990, 2000, 2010, 2020].map((d) => ({ id: `d${d}`, titulo: d < 2000 ? `Anos ${String(d).slice(2)}` : `Anos ${d}`, descricao: `De ${d} a ${d + 9}` })),
];
export function filmesDaLista(lista: string): number[] {
  const todos = FILMES.map((_, i) => i);
  if (lista === 'populares') return todos.filter((i) => FILMES[i].bilheteria).slice(0, 300);
  if (lista === 'animacao') return todos.filter((i) => FILMES[i].animacao);
  const d = /^d(\d{4})$/.exec(lista);
  if (d) return todos.filter((i) => Math.floor(FILMES[i].ano / 10) * 10 === Number(d[1]));
  return todos;
}

export const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function sortearFilme(semente: string, lista = 'todos'): number {
  const l = filmesDaLista(lista);
  return l[criarAleatorio(semente).inteiro(l.length)];
}

export function pistas(f: Filme): { rotulo: string; valor: string }[] {
  return [
    { rotulo: 'Ano', valor: String(f.ano) },
    { rotulo: 'Gênero', valor: f.generos.join(', ') },
    { rotulo: 'País', valor: f.paises.join(', ') || 'sem informação' },
    { rotulo: 'Direção', valor: f.direcao.join(', ') },
    { rotulo: f.animacao ? 'Vozes' : 'Elenco', valor: f.elenco.join(', ') || (f.animacao ? 'animação, sem vozes registradas' : 'sem informação') },
    { rotulo: 'Prêmios', valor: f.premios.join(', ') || 'nenhum grande prêmio registrado' },
  ];
}

export function sugerirFilmes(texto: string, limite = 6): number[] {
  const t = semAcento(texto);
  if (t.length < 2) return [];
  const r: number[] = [];
  FILMES.forEach((f, i) => { if (semAcento(f.titulo).includes(t)) r.push(i); });
  return r.sort((a, b) => Number(!semAcento(FILMES[a].titulo).startsWith(t)) - Number(!semAcento(FILMES[b].titulo).startsWith(t))).slice(0, limite);
}
