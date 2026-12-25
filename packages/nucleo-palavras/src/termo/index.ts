/*
 * Termo (com Dueto e Quarteto): descubra a palavra de cinco letras. Cada
 * palpite mostra as letras certas no lugar certo, as que existem em outro
 * lugar e as que não existem. Acentos não contam.
 */
import { criarAleatorio } from '@ja/contrato';
import dados from '../../../../data/palavras/termo.json';
import { marcar, melhoresMarcas, type Marca } from '../marcas.ts';
import { semAcento } from '../normalizar.ts';

export type { Marca };
const RESPOSTAS = (dados.respostas as string[]).slice(0, 1600);
const PALPITES = new Set(dados.palpites as string[]);
for (const r of RESPOSTAS) PALPITES.add(semAcento(r));

export const MODOS = { termo: { palavras: 1, tentativas: 6 }, dueto: { palavras: 2, tentativas: 7 }, quarteto: { palavras: 4, tentativas: 9 } } as const;
export type Modo = keyof typeof MODOS;

export const palavraValida = (p: string) => PALPITES.has(semAcento(p));

export function sortearRespostas(modo: Modo, semente: string): string[] {
  const a = criarAleatorio(semente);
  const escolhidas: string[] = [];
  while (escolhidas.length < MODOS[modo].palavras) {
    const r = RESPOSTAS[a.inteiro(RESPOSTAS.length)];
    if (!escolhidas.includes(r)) escolhidas.push(r);
  }
  return escolhidas;
}

/** Marca cada letra do palpite contra a resposta (acentos não contam). */
export const avaliar = (palpite: string, resposta: string): Marca[] => marcar(semAcento(palpite), semAcento(resposta));
/** Melhor marca já vista para cada letra (para o teclado). */
export const marcasDoTeclado = (palpites: string[], resposta: string): Record<string, Marca> => melhoresMarcas(palpites.map(semAcento), semAcento(resposta));
