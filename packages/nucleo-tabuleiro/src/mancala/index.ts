/*
 * Mancala, na regra mais conhecida (Kalah, 6 casas e 4 sementes): semear uma casa sua, uma semente por
 * casa, no sentido anti-horário, passando pelo próprio depósito e pulando o do outro. A última no próprio
 * depósito dá outra jogada; a última numa casa sua que estava vazia leva ela e as da casa em frente, se
 * houver. Quando um lado fica sem sementes, o outro recolhe as que sobraram; ganha quem tiver mais.
 *
 * Casas numa volta só: 0 a 5 do jogador 0, 6 o depósito dele, 7 a 12 do jogador 1, 13 o depósito dele.
 */
export const CASAS = 6;
export const SEMENTES = 4;
export type Lado = 0 | 1;
export const deposito = (j: Lado): number => (j ? 13 : 6);
export const donoDaCasa = (i: number): Lado => (i < 7 ? 0 : 1);
/** Casa em frente. */
export const oposta = (i: number): number => 12 - i;

export interface EstadoMancala {
  casas: number[];
  vez: Lado;
  fim: boolean;
  /** Última casa semeada, para mostrar o lance. */
  ultimo: number | null;
}

export function novaMancala(): EstadoMancala {
  return { casas: Array.from({ length: 14 }, (_, i) => (i === 6 || i === 13 ? 0 : SEMENTES)), vez: 0, fim: false, ultimo: null };
}

export function lancesMancala(e: EstadoMancala): number[] {
  if (e.fim) return [];
  const base = e.vez * 7;
  return Array.from({ length: CASAS }, (_, k) => base + k).filter((i) => e.casas[i] > 0);
}

/** Cada momento do lance, para a animação: uma semente por vez, depois a captura e o recolhimento do fim. */
export function passosMancala(e: EstadoMancala, casa: number): { quadros: number[][]; vez: Lado; fim: boolean } | null {
  if (!lancesMancala(e).includes(casa)) return null;
  const { vez } = e;
  const casas = [...e.casas];
  const quadros: number[][] = [];
  const quadro = () => quadros.push([...casas]);
  let mao = casas[casa];
  casas[casa] = 0;
  quadro();
  let i = casa;
  while (mao > 0) {
    i = (i + 1) % 14;
    if (i === deposito(vez === 0 ? 1 : 0)) continue;
    casas[i]++;
    mao--;
    quadro();
  }
  if (i !== deposito(vez) && donoDaCasa(i) === vez && casas[i] === 1 && casas[oposta(i)] > 0) {
    casas[deposito(vez)] += 1 + casas[oposta(i)];
    casas[i] = 0;
    casas[oposta(i)] = 0;
    quadro();
  }
  const soma = (j: Lado) => casas.slice(j * 7, j * 7 + CASAS).reduce((a, b) => a + b, 0);
  const fim = soma(0) === 0 || soma(1) === 0;
  if (fim && soma(0) + soma(1) > 0) {
    for (const j of [0, 1] as const) {
      casas[deposito(j)] += soma(j);
      casas.fill(0, j * 7, j * 7 + CASAS);
    }
    quadro();
  }
  return { quadros, vez: fim || i === deposito(vez) ? vez : vez === 0 ? 1 : 0, fim };
}

export function jogarMancala(e: EstadoMancala, casa: number): EstadoMancala {
  const p = passosMancala(e, casa);
  return p ? { casas: p.quadros[p.quadros.length - 1], vez: p.vez, fim: p.fim, ultimo: casa } : e;
}

export const placarMancala = (e: EstadoMancala): [number, number] => [e.casas[6], e.casas[13]];
/** Vencedor da partida acabada, ou null no empate. */
export function vencedorMancala(e: EstadoMancala): Lado | null {
  const [a, b] = placarMancala(e);
  return a === b ? null : a > b ? 0 : 1;
}
