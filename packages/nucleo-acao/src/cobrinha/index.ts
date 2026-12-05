/*
 * Cobrinha: a cobra anda uma casa por passo; comer faz crescer uma casa e nasce outra comida num
 * lugar livre (sorteado pela semente e pelo número de comidas, então a mesma semente repete o jogo).
 * Bater no próprio corpo (ou na parede, sem a opção de atravessar) acaba a partida.
 */
import { criarAleatorio } from '@ja/contrato';

export type Dir = 'cima' | 'baixo' | 'esquerda' | 'direita';

export interface EstadoCobra {
  l: number;
  a: number;
  /** Casas do corpo (índice y * l + x), a cabeça primeiro. */
  corpo: number[];
  dir: Dir;
  /** Viradas pedidas e ainda não feitas (até 2, para curvas rápidas não se perderem). */
  fila: Dir[];
  comida: number;
  comidas: number;
  atravessa: boolean;
  semente: string;
  morta: boolean;
}

const OPOSTA: Record<Dir, Dir> = { cima: 'baixo', baixo: 'cima', esquerda: 'direita', direita: 'esquerda' };
const DELTA: Record<Dir, [number, number]> = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };

function sortearComida(l: number, a: number, corpo: number[], semente: string, n: number): number {
  const livres: number[] = [];
  const ocupado = new Set(corpo);
  for (let i = 0; i < l * a; i++) if (!ocupado.has(i)) livres.push(i);
  if (!livres.length) return -1;
  return livres[criarAleatorio(`${semente}:${n}`).inteiro(livres.length)];
}

export function novaCobra(l: number, a: number, atravessa: boolean, semente: string): EstadoCobra {
  const y = Math.floor(a / 2), x = Math.floor(l / 2) - 1;
  const corpo = [y * l + x, y * l + x - 1, y * l + x - 2];
  return { l, a, corpo, dir: 'direita', fila: [], comida: sortearComida(l, a, corpo, semente, 0), comidas: 0, atravessa, semente, morta: false };
}

/** Pede uma virada. Ignora a volta para trás e a repetição da direção atual. */
export function virar(e: EstadoCobra, d: Dir): EstadoCobra {
  const ultima = e.fila.at(-1) ?? e.dir;
  if (d === ultima || d === OPOSTA[ultima] || e.fila.length >= 2) return e;
  return { ...e, fila: [...e.fila, d] };
}

/** Um passo da cobra. */
export function passo(e: EstadoCobra): EstadoCobra {
  if (e.morta) return e;
  const [d, ...fila] = e.fila.length ? e.fila : [e.dir];
  const [dx, dy] = DELTA[d];
  const cab = e.corpo[0];
  let x = (cab % e.l) + dx, y = Math.floor(cab / e.l) + dy;
  if (x < 0 || y < 0 || x >= e.l || y >= e.a) {
    if (!e.atravessa) return { ...e, dir: d, fila, morta: true };
    x = (x + e.l) % e.l;
    y = (y + e.a) % e.a;
  }
  const nova = y * e.l + x;
  const come = nova === e.comida;
  // A cauda sai no mesmo passo (se não comeu), então andar para onde ela estava é permitido.
  const resto = come ? e.corpo : e.corpo.slice(0, -1);
  if (resto.includes(nova)) return { ...e, dir: d, fila, morta: true };
  const corpo = [nova, ...resto];
  if (!come) return { ...e, corpo, dir: d, fila };
  const comidas = e.comidas + 1;
  return { ...e, corpo, dir: d, fila, comidas, comida: sortearComida(e.l, e.a, corpo, e.semente, comidas) };
}

/** Encheu a grade: não sobra lugar para comida. */
export const cheia = (e: EstadoCobra) => e.comida < 0;
