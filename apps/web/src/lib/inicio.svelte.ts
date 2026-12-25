/** Estado da tela inicial que sobrevive à ida e volta de um jogo: jogos recentes e rolagem de cada tela. */
import { atualizarIds } from './jogos-unidos.ts';

const CHAVE = 'ja-recentes';
const MAX = 6;

function lerRecentes(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as unknown;
    return Array.isArray(v) ? atualizarIds(v.filter((x): x is string => typeof x === 'string')).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export const inicio = $state({
  recentes: lerRecentes(),
  /** Rolagem guardada por caminho (início e telas de categoria). */
  rolagem: {} as Record<string, number>,
  /** Relê os recentes guardados (depois de importar uma cópia). */
  recarregar() { inicio.recentes = lerRecentes(); },
  /** Marca o jogo como aberto agora (vai para o começo dos recentes). */
  abriu(id: string) {
    inicio.recentes = [id, ...inicio.recentes.filter((x) => x !== id)].slice(0, MAX);
    try {
      localStorage.setItem(CHAVE, JSON.stringify(inicio.recentes));
    } catch {
      /* sem armazenamento local */
    }
  },
});
