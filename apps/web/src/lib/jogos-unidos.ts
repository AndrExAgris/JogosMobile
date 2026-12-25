/*
 * Jogos que viraram um só (25/12/2026): Capitais do Mundo e Descobre Bandeiras são os dois modos do
 * Capitais e Bandeiras. Nada muda de lugar no aparelho: cada modo continua com a partida guardada, as
 * estatísticas e o histórico na chave de sempre (`capitais` e `descobre-bandeiras`), e o jogo mostra a
 * soma dos dois. Assim nenhuma partida se perde, e uma cópia de qualquer versão abre do mesmo jeito.
 */
interface Fonte { id: string; nome: string }

const UNIDOS: Record<string, Fonte[]> = {
  capitais: [{ id: 'capitais', nome: 'Capitais' }, { id: 'descobre-bandeiras', nome: 'Bandeiras' }],
};
const ATUAL = new Map(Object.entries(UNIDOS).flatMap(([jogo, fontes]) => fontes.map((f) => [f.id, jogo] as const)));

/** Id do jogo de hoje para um id guardado (favorito, recente, partida). */
export const idAtual = (id: string): string => ATUAL.get(id) ?? id;
/** Chaves onde estão os dados do jogo. */
export const fontesDoJogo = (id: string): Fonte[] => UNIDOS[id] ?? [{ id, nome: '' }];
/** Lista de ids guardados, já com os de hoje e sem repetir (a primeira posição vale). */
export const atualizarIds = (ids: string[]): string[] => [...new Set(ids.map(idAtual))];
