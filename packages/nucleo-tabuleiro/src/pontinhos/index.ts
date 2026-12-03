/*
 * Pontinhos (caixinhas): numa grade de pontos, cada um traça um risco entre dois pontos vizinhos.
 * Quem fecha o quarto lado de uma caixa fica com ela e joga de novo. Vence quem tiver mais caixas.
 */
export interface EstadoPontinhos {
  /** Caixas por linha e por coluna. */
  largura: number;
  altura: number;
  /** Riscos: primeiro os deitados ((altura + 1) × largura), depois os em pé (altura × (largura + 1)). 0 livre, 1 ou 2 quem traçou. */
  riscos: number[];
  /** Dono de cada caixa (0 nenhum). */
  caixas: number[];
  vez: 1 | 2;
  pontos: [number, number];
  vencedor: 0 | 1 | 2 | 'empate';
  ultimo: number;
}

export function novosPontinhos(largura: number, altura = largura): EstadoPontinhos {
  return {
    largura, altura, riscos: new Array((altura + 1) * largura + altura * (largura + 1)).fill(0),
    caixas: new Array(largura * altura).fill(0), vez: 1, pontos: [0, 0], vencedor: 0, ultimo: -1,
  };
}

/** Os quatro riscos da caixa (cima, baixo, esquerda, direita). */
export function ladosDaCaixa(e: Pick<EstadoPontinhos, 'largura' | 'altura'>, b: number): [number, number, number, number] {
  const x = b % e.largura, y = Math.floor(b / e.largura), H = (e.altura + 1) * e.largura;
  return [y * e.largura + x, (y + 1) * e.largura + x, H + y * (e.largura + 1) + x, H + y * (e.largura + 1) + x + 1];
}

/** Caixas que têm o risco como lado (uma ou duas). */
export function caixasDoRisco(e: Pick<EstadoPontinhos, 'largura' | 'altura'>, r: number): number[] {
  const H = (e.altura + 1) * e.largura, L = e.largura;
  const res: number[] = [];
  if (r < H) {
    const y = Math.floor(r / L), x = r % L;
    if (y > 0) res.push((y - 1) * L + x);
    if (y < e.altura) res.push(y * L + x);
  } else {
    const k = r - H, y = Math.floor(k / (L + 1)), x = k % (L + 1);
    if (x > 0) res.push(y * L + x - 1);
    if (x < L) res.push(y * L + x);
  }
  return res;
}

export const ladosFeitos = (e: EstadoPontinhos, b: number) => ladosDaCaixa(e, b).filter((r) => e.riscos[r]).length;

export function lancesPontinhos(e: EstadoPontinhos): number[] {
  if (e.vencedor) return [];
  const r: number[] = [];
  for (let i = 0; i < e.riscos.length; i++) if (!e.riscos[i]) r.push(i);
  return r;
}

export function jogarPontinhos(e: EstadoPontinhos, r: number): EstadoPontinhos {
  if (e.vencedor || e.riscos[r] !== 0 || r < 0 || r >= e.riscos.length) return e;
  const riscos = e.riscos.slice();
  riscos[r] = e.vez;
  const caixas = e.caixas.slice();
  const pontos = [...e.pontos] as [number, number];
  let fechou = false;
  for (const b of caixasDoRisco(e, r)) {
    if (ladosDaCaixa(e, b).every((l) => riscos[l])) { caixas[b] = e.vez; pontos[e.vez - 1]++; fechou = true; }
  }
  const acabou = caixas.every((c) => c);
  const vencedor = !acabou ? 0 : pontos[0] === pontos[1] ? 'empate' : pontos[0] > pontos[1] ? 1 : 2;
  return { ...e, riscos, caixas, pontos, vez: fechou ? e.vez : e.vez === 1 ? 2 : 1, vencedor, ultimo: r };
}
