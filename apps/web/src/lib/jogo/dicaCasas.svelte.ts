/**
 * Dica dos quebra-cabeças de pôr peças em casas (Akari, Tendas, Rainhas). Ela só marca a casa e diz o que fazer:
 * quem joga é a pessoa. Primeiro aponta o que já está errado; depois, a casa mais fácil de deduzir.
 */
export interface DicaCasa { casa: number; tipo: 'tirar' | 'desmarcar' | 'por' }

export function proximaDica(solucao: readonly number[], postas: ReadonlySet<number>, marcas: ReadonlySet<number>, opcoes: (casa: number) => number): DicaCasa | null {
  const certa = new Set(solucao);
  for (const casa of postas) if (!certa.has(casa)) return { casa, tipo: 'tirar' };
  for (const casa of solucao) if (marcas.has(casa)) return { casa, tipo: 'desmarcar' };
  let melhor: DicaCasa | null = null, menos = Infinity;
  for (const casa of solucao) {
    if (postas.has(casa)) continue;
    const n = opcoes(casa);
    if (n < menos) { menos = n; melhor = { casa, tipo: 'por' }; }
  }
  return melhor;
}

/** A dica pedida só vale para a posição em que foi pedida: qualquer jogada (ou desfazer) a tira da tela. */
export class DicaPedida<E> {
  #pedida = $state.raw<{ estado: E; casa: number; texto: string } | null>(null);
  #estado: () => E | null;
  constructor(estado: () => E | null) { this.#estado = estado; }
  get #atual() { return this.#pedida && this.#pedida.estado === this.#estado() ? this.#pedida : null; }
  get casa() { return this.#atual?.casa ?? -1; }
  get texto() { return this.#atual?.texto ?? ''; }
  mostrar(casa: number, texto: string) {
    const estado = this.#estado();
    if (estado) this.#pedida = { estado, casa, texto };
  }
}
