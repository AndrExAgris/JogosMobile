/*
 * Escada de palavras: de uma palavra a outra do mesmo tamanho trocando uma letra por vez, e cada
 * degrau tem que ser uma palavra. O mínimo é calculado só com palavras comuns (o caminho que
 * qualquer pessoa consegue achar); o jogador pode usar qualquer palavra válida do dicionário.
 */
import type { Aleatorio } from '@ja/contrato';

export type Grafo = Map<string, string[]>;

/** Liga as palavras que diferem em uma letra (por moldes como "c_sa"). */
export function montarGrafo(palavras: Iterable<string>): Grafo {
  const g: Grafo = new Map();
  const moldes = new Map<string, string[]>();
  for (const p of palavras) {
    if (g.has(p)) continue;
    g.set(p, []);
    for (let i = 0; i < p.length; i++) {
      const m = `${p.slice(0, i)}_${p.slice(i + 1)}`;
      const l = moldes.get(m);
      if (l) l.push(p); else moldes.set(m, [p]);
    }
  }
  for (const l of moldes.values()) for (const a of l) for (const b of l) if (a !== b) g.get(a)!.push(b);
  return g;
}

/** Caminho mais curto de a até b (inclusive), ou null. */
export function caminho(g: Grafo, a: string, b: string): string[] | null {
  if (!g.has(a) || !g.has(b)) return null;
  const pai = new Map<string, string | null>([[a, null]]);
  const fila = [a];
  for (let k = 0; k < fila.length; k++) {
    const x = fila[k];
    if (x === b) break;
    for (const y of g.get(x)!) if (!pai.has(y)) { pai.set(y, x); fila.push(y); }
  }
  if (!pai.has(b)) return null;
  const c: string[] = [];
  for (let x: string | null = b; x !== null; x = pai.get(x)!) c.push(x);
  return c.reverse();
}

export const umaLetra = (a: string, b: string) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;

export interface EstadoEscada {
  inicio: string;
  fim: string;
  /** Degraus mínimos (trocas de letra) com palavras comuns. */
  minimo: number;
  /** Palavras depois da de início, na ordem (a última é a atual). */
  degraus: string[];
  dicas: number;
}

export const atual = (e: EstadoEscada) => e.degraus.at(-1) ?? e.inicio;
export const chegou = (e: EstadoEscada) => atual(e) === e.fim;

export type ErroDegrau = 'tamanho' | 'uma-letra' | 'nao-existe' | 'repetida';
/** Confere o próximo degrau: só uma letra trocada, palavra existente e ainda não usada. */
export function conferir(e: EstadoEscada, p: string, validas: Set<string>): ErroDegrau | null {
  if (p.length !== e.inicio.length) return 'tamanho';
  if (!umaLetra(atual(e), p)) return 'uma-letra';
  if (p === e.inicio || e.degraus.includes(p)) return 'repetida';
  if (!validas.has(p) && p !== e.fim) return 'nao-existe';
  return null;
}

export function subir(e: EstadoEscada, p: string): EstadoEscada {
  return { ...e, degraus: [...e.degraus, p] };
}

/**
 * Sorteia início e fim entre as palavras de `pontas` (as mais comuns), com o mínimo dentro da faixa,
 * no grafo de palavras comuns.
 */
export function sortearEscada(g: Grafo, pontas: string[], faixa: [number, number], rnd: Aleatorio): EstadoEscada {
  const ok = pontas.filter((p) => g.get(p)?.length);
  for (let tentativa = 0; tentativa < 400; tentativa++) {
    const a = ok[rnd.inteiro(ok.length)];
    const dist = new Map<string, number>([[a, 0]]);
    const fila = [a];
    for (let k = 0; k < fila.length; k++) {
      const x = fila[k], d = dist.get(x)!;
      if (d >= faixa[1]) continue;
      for (const y of g.get(x)!) if (!dist.has(y)) { dist.set(y, d + 1); fila.push(y); }
    }
    const alvos = ok.filter((p) => { const d = dist.get(p); return d !== undefined && d >= faixa[0] && d <= faixa[1]; });
    if (!alvos.length) continue;
    const b = alvos[rnd.inteiro(alvos.length)];
    return { inicio: a, fim: b, minimo: dist.get(b)!, degraus: [], dicas: 0 };
  }
  throw new Error('Sem escada nessa faixa');
}

/** Próxima palavra de um caminho mais curto até o fim (dica). Tenta as comuns e depois todas. */
export function dica(e: EstadoEscada, comuns: Grafo, todas: Grafo): string | null {
  const c = caminho(comuns, atual(e), e.fim) ?? caminho(todas, atual(e), e.fim);
  return c && c.length > 1 ? c[1] : null;
}
