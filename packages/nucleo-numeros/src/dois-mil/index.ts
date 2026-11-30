/*
 * 2048: deslize as peças; duas iguais que se encontram viram uma com a soma. A cada jogada nasce
 * uma peça nova (2, ou 4 com 10% de chance) numa casa vazia. Chegar a 2048 vence, mas dá para
 * continuar; sem jogada possível, acabou.
 *
 * Cada peça tem um id que se mantém ao deslizar (para a interface animar o movimento). A peça nova
 * sai de um sorteio com a semente da partida e o número da jogada: a mesma partida sempre gera as
 * mesmas peças, e desfazer e refazer dá no mesmo.
 */
import { criarAleatorio } from '@ja/contrato';

export type Direcao = 'cima' | 'baixo' | 'esquerda' | 'direita';
export interface Peca { id: number; v: number; i: number; /** Nasceu de uma junção nesta jogada. */ junta?: boolean; /** Nasceu agora. */ nova?: boolean }
export interface Estado2048 { n: number; pecas: Peca[]; pontos: number; jogadas: number; proximoId: number; semente: string; maior: number }

export const ALVO = 2048;

function nascer(e: Estado2048): Estado2048 {
  const ocupadas = new Set(e.pecas.map((p) => p.i));
  const livres: number[] = [];
  for (let i = 0; i < e.n * e.n; i++) if (!ocupadas.has(i)) livres.push(i);
  if (!livres.length) return e;
  const a = criarAleatorio(`${e.semente}:${e.jogadas}`);
  const i = livres[a.inteiro(livres.length)];
  const v = a.real() < 0.9 ? 2 : 4;
  return { ...e, pecas: [...e.pecas, { id: e.proximoId, v, i, nova: true }], proximoId: e.proximoId + 1 };
}

export function novo2048(n: number, semente: string): Estado2048 {
  let e: Estado2048 = { n, pecas: [], pontos: 0, jogadas: 0, proximoId: 1, semente, maior: 0 };
  e = nascer(e);
  e = nascer({ ...e, jogadas: -1 });
  return { ...e, jogadas: 0, maior: Math.max(...e.pecas.map((p) => p.v)) };
}

/** Linhas na ordem de empurrar: o primeiro índice de cada linha é o lado para onde as peças vão. */
function linhas(n: number, d: Direcao): number[][] {
  const r: number[][] = [];
  for (let k = 0; k < n; k++) {
    const l: number[] = [];
    for (let j = 0; j < n; j++) {
      if (d === 'esquerda') l.push(k * n + j);
      else if (d === 'direita') l.push(k * n + (n - 1 - j));
      else if (d === 'cima') l.push(j * n + k);
      else l.push((n - 1 - j) * n + k);
    }
    r.push(l);
  }
  return r;
}

/** Joga numa direção. Devolve null se nada se mexer. */
export function mover2048(e: Estado2048, d: Direcao): Estado2048 | null {
  const porCasa = new Map<number, Peca>(e.pecas.map((p) => [p.i, { id: p.id, v: p.v, i: p.i }]));
  const novas: Peca[] = [];
  let pontos = e.pontos, mexeu = false, proximoId = e.proximoId;
  for (const linha of linhas(e.n, d)) {
    const fila = linha.map((i) => porCasa.get(i)).filter((p): p is Peca => !!p);
    let destino = 0;
    for (let k = 0; k < fila.length; k++) {
      const p = fila[k]!, q = fila[k + 1];
      if (q && q.v === p.v) {
        // As duas deslizam até o destino; fica uma peça nova com a soma.
        novas.push({ id: proximoId++, v: p.v * 2, i: linha[destino], junta: true });
        pontos += p.v * 2;
        mexeu = true;
        k++;
      } else {
        if (p.i !== linha[destino]) mexeu = true;
        novas.push({ ...p, i: linha[destino] });
      }
      destino++;
    }
  }
  if (!mexeu) return null;
  const depois: Estado2048 = { ...e, pecas: novas, pontos, jogadas: e.jogadas + 1, proximoId };
  const comNova = nascer(depois);
  return { ...comNova, maior: Math.max(e.maior, ...comNova.pecas.map((p) => p.v)) };
}

export function podeJogar(e: Estado2048): boolean {
  return (['cima', 'baixo', 'esquerda', 'direita'] as Direcao[]).some((d) => mover2048({ ...e, semente: 'teste' }, d) !== null);
}
