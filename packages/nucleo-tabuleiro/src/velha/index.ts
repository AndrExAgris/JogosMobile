/*
 * Jogo da Velha. Clássico: 3 × 3, três em linha. Supremo (3 × 3 tabuleiros): a casa em que
 * se joga num tabuleiro pequeno manda o adversário para o tabuleiro pequeno na mesma posição;
 * se esse já estiver fechado (ganho ou cheio), ele joga em qualquer tabuleiro aberto. Vence
 * quem ganhar três tabuleiros pequenos em linha; todos fechados sem linha é empate.
 */
export type ModoVelha = 'classico' | 'supremo';

export interface EstadoVelha {
  modo: ModoVelha;
  /** 0 vazia, 1 (X) ou 2 (O). No supremo, a casa `t * 9 + c` é a casa c do tabuleiro pequeno t. */
  casas: number[];
  /** Supremo: dono de cada tabuleiro pequeno (0 aberto, 1, 2, 3 = deu velha). */
  ganhos: number[];
  /** Supremo: tabuleiro pequeno onde a próxima jogada tem que ser (-1 = qualquer aberto). */
  proximo: number;
  vez: 1 | 2;
  vencedor: 0 | 1 | 2 | 'empate';
  /** Linha vencedora (casas no clássico, tabuleiros pequenos no supremo). */
  linha: number[];
  ultima: number;
}

export const LINHAS_VELHA = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export function novaVelha(modo: ModoVelha): EstadoVelha {
  return { modo, casas: new Array(modo === 'classico' ? 9 : 81).fill(0), ganhos: new Array(9).fill(0), proximo: -1, vez: 1, vencedor: 0, linha: [], ultima: -1 };
}

/** Linha de três do jogador `p` (ou de quem tiver) em 9 valores; [] se não houver. */
export function linhaDe(v: ArrayLike<number>, p?: number): number[] {
  for (const l of LINHAS_VELHA) {
    const a = v[l[0]];
    if (a && a !== 3 && (p === undefined || a === p) && v[l[1]] === a && v[l[2]] === a) return l;
  }
  return [];
}

export function lancesVelha(e: EstadoVelha): number[] {
  if (e.vencedor) return [];
  const r: number[] = [];
  if (e.modo === 'classico') { for (let i = 0; i < 9; i++) if (!e.casas[i]) r.push(i); return r; }
  for (let t = 0; t < 9; t++) {
    if (e.ganhos[t] || (e.proximo >= 0 && e.proximo !== t)) continue;
    for (let c = 0; c < 9; c++) if (!e.casas[t * 9 + c]) r.push(t * 9 + c);
  }
  return r;
}

export function jogarVelha(e: EstadoVelha, i: number): EstadoVelha {
  if (!lancesVelha(e).includes(i)) return e;
  const casas = e.casas.slice();
  casas[i] = e.vez;
  const outro = (e.vez === 1 ? 2 : 1) as 1 | 2;
  if (e.modo === 'classico') {
    const linha = linhaDe(casas, e.vez);
    const vencedor = linha.length ? e.vez : casas.every((c) => c) ? 'empate' : 0;
    return { ...e, casas, vez: outro, vencedor, linha, ultima: i };
  }
  const t = Math.floor(i / 9), c = i % 9;
  const ganhos = e.ganhos.slice();
  const peq = casas.slice(t * 9, t * 9 + 9);
  if (linhaDe(peq, e.vez).length) ganhos[t] = e.vez;
  else if (peq.every((v) => v)) ganhos[t] = 3;
  const linha = linhaDe(ganhos, e.vez);
  const vencedor = linha.length ? e.vez : ganhos.every((g) => g) ? 'empate' : 0;
  return { ...e, casas, ganhos, proximo: ganhos[c] ? -1 : c, vez: outro, vencedor, linha, ultima: i };
}
