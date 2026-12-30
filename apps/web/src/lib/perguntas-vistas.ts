/*
 * Perguntas que já saíram em partidas anteriores do Quiz e do Milhão, para não repetir de uma partida para a
 * outra. Guarda só a marca curta de cada uma, da mais antiga à mais nova; entra no exportar (prefixo `ja-`).
 */
import { marcaDaPergunta, type Pergunta } from '@ja/nucleo-trivia/perguntas';

const CHAVE = 'ja-perguntas-vistas';
const MAXIMO = 4000;

export function perguntasVistas(): string[] {
  try { return (localStorage.getItem(CHAVE) ?? '').split(' ').filter(Boolean); } catch { return []; }
}

export function lembrarPergunta(q: Pergunta): void {
  const m = marcaDaPergunta(q);
  const lista = [...perguntasVistas().filter((x) => x !== m), m].slice(-MAXIMO);
  try { localStorage.setItem(CHAVE, lista.join(' ')); } catch { /* sem armazenamento */ }
}
