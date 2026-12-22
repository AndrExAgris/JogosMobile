/*
 * Tipos da cruzada e a solução, sem o dicionário: a tela importa daqui e o dicionário (centenas de kB)
 * fica só no Web Worker que gera as grades.
 */
export interface Entrada { palavra: string; dica: string; x: number; y: number; horizontal: boolean; numero: number }
export interface Cruzada { largura: number; altura: number; entradas: Entrada[]; densa?: boolean }

/** Letra certa de cada casa ocupada ("x,y" -> letra). */
export function solucaoCruzada(c: Cruzada): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of c.entradas) for (let i = 0; i < e.palavra.length; i++) m.set(`${e.x + (e.horizontal ? i : 0)},${e.y + (e.horizontal ? 0 : i)}`, e.palavra[i]);
  return m;
}
