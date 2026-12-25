/*
 * Problemas de xadrez (recorte do banco do Lichess, CC0): uma posição e a sequência que resolve. O primeiro
 * lance é do adversário; a partir daí, quem joga precisa achar o melhor lance de cada vez, e o adversário
 * responde o da sequência. Como no Lichess, qualquer xeque-mate resolve, mesmo que não seja o da lista.
 */
import type { Aleatorio } from '@ja/contrato';
import { jogarXadrez, lancesXadrez, type Cor, type EstadoXadrez, type Lance } from '../xadrez/index.ts';

export interface Problema {
  id: string;
  fen: string;
  /** Lances em notação de casas ("e2e4", "a7a8q"), a começar pelo do adversário. */
  lances: string[];
  nota: number;
}
export type NivelProblema = 'facil' | 'medio' | 'dificil';
/** Faixa de nota de cada nível (de, até, sem incluir o fim). */
export const FAIXAS: Record<NivelProblema, [number, number]> = { facil: [600, 1200], medio: [1200, 1700], dificil: [1700, 2300] };

export function lerFen(fen: string): EstadoXadrez {
  const [pecas, vez, roques, passante, meio] = fen.split(' ');
  const casas = pecas.split('/').flatMap((l) => [...l].flatMap((c) => (/\d/.test(c) ? Array<string>(Number(c)).fill('') : [c])));
  if (casas.length !== 64) throw new Error(`FEN inválido: ${fen}`);
  return { casas, vez: vez === 'w' ? 'b' : 'p', roques: roques === '-' ? '' : roques, enPassant: passante === '-' ? -1 : casa(passante), meioLances: Number(meio) || 0, fim: null, ultimo: null };
}
const casa = (t: string): number => (8 - Number(t[1])) * 8 + t.charCodeAt(0) - 97;
const nomeCasa = (i: number): string => `${String.fromCharCode(97 + (i % 8))}${8 - Math.floor(i / 8)}`;
export const textoLance = (l: Lance): string => nomeCasa(l.de) + nomeCasa(l.para) + (l.promocao?.toLowerCase() ?? '');

/** O lance legal escrito em casas, ou undefined. */
export const acharLance = (e: EstadoXadrez, texto: string): Lance | undefined => lancesXadrez(e).find((l) => textoLance(l) === texto);

/** Uma linha por problema: `id;fen;lances;nota`. */
export const lerProblemas = (txt: string): Problema[] => txt.split('\n').filter(Boolean).map((l) => {
  const [id, fen, lances, nota] = l.split(';');
  return { id, fen, lances: lances.split(' '), nota: Number(nota) };
});
export const doNivel = (lista: Problema[], nivel: NivelProblema): Problema[] => lista.filter((p) => p.nota >= FAIXAS[nivel][0] && p.nota < FAIXAS[nivel][1]);

export interface EstadoProblema { tabuleiro: EstadoXadrez; passo: number }
export const iniciar = (p: Problema): EstadoProblema => ({ tabuleiro: lerFen(p.fen), passo: 0 });
/** Cor de quem resolve: a do lado que não faz o primeiro lance. */
export const corDoProblema = (p: Problema): Cor => (p.fen.split(' ')[1] === 'w' ? 'p' : 'b');
export const resolvido = (p: Problema, e: EstadoProblema): boolean => e.passo >= p.lances.length;
export const vezDoAdversario = (p: Problema, e: EstadoProblema): boolean => !resolvido(p, e) && e.passo % 2 === 0;

/** O lance da sequência aplicado (resposta do adversário ou a solução). */
export function avancar(p: Problema, e: EstadoProblema): EstadoProblema {
  const l = acharLance(e.tabuleiro, p.lances[e.passo]);
  return l ? { tabuleiro: jogarXadrez(e.tabuleiro, l), passo: e.passo + 1 } : e;
}

/** O lance de quem resolve: o estado novo, ou null se não é a solução. */
export function tentar(p: Problema, e: EstadoProblema, l: Lance): EstadoProblema | null {
  const tabuleiro = jogarXadrez(e.tabuleiro, l);
  if (tabuleiro.fim?.tipo === 'mate') return { tabuleiro, passo: p.lances.length };
  return textoLance(l) === p.lances[e.passo] ? { tabuleiro, passo: e.passo + 1 } : null;
}

/** Ordem sorteada dos problemas de um nível, para não repetir nenhum antes de passar por todos. */
export const ordemDos = (total: number, rnd: Aleatorio): number[] => rnd.embaralhar(Array.from({ length: total }, (_, i) => i));
