/*
 * Perguntas do Capitais e Bandeiras: um país e as opções de resposta. A dificuldade sobe na partida:
 * 2 opções nas duas primeiras, 4 da 3ª à 5ª e 6 da 6ª em diante. As erradas saem de preferência da
 * mesma região, para não ficar fácil demais.
 */
import type { Aleatorio } from '@ja/contrato';
import { PAISES } from '../paises/index.ts';

/** O que se pergunta: a capital do país ou de que país é a bandeira. */
export type Pergunta = 'capital' | 'bandeira';
export interface Rodada { certo: string; opcoes: string[] }

export function montarQuiz(pergunta: Pergunta, modo: string, rnd: Aleatorio): Rodada[] {
  const valem = pergunta === 'capital' ? PAISES.filter((p) => p.capital) : PAISES;
  const base = modo === 'facil' ? valem.filter((p) => p.populacao > 20_000_000) : valem;
  return rnd.embaralhar([...base]).slice(0, modo === 'maratona' ? 30 : 10).map((p, k) => {
    const quantas = k < 2 ? 2 : k < 5 ? 4 : 6;
    const mesma = rnd.embaralhar(valem.filter((q) => q.id !== p.id && q.regiao === p.regiao));
    const outras = rnd.embaralhar(valem.filter((q) => q.id !== p.id && q.regiao !== p.regiao));
    // Duas opções nunca se leem iguais na tela.
    const texto = (q: (typeof PAISES)[number]) => (pergunta === 'capital' ? q.capital : q.nome);
    const vistos = new Set([texto(p)]);
    const erradas = [...mesma, ...outras].filter((q) => !vistos.has(texto(q)) && vistos.add(texto(q))).slice(0, quantas - 1);
    return { certo: p.id, opcoes: rnd.embaralhar([p.id, ...erradas.map((q) => q.id)]) };
  });
}
