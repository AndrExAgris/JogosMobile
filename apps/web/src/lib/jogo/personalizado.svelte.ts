/**
 * Tamanho personalizado nos extras da tela antes do jogo (pedido de 04/12/2026): os três níveis
 * ficam no seletor e, nos extras, dá para ligar um tamanho próprio entre `min` e `max`.
 * A escolha fica guardada no aparelho por jogo.
 */
export class Personalizado {
  ativo = $state(false);
  valor = $state(0);
  constructor(private chave: string, readonly min: number, readonly max: number, padrao: number) {
    this.valor = padrao;
    try {
      const g = JSON.parse(localStorage.getItem(`ja-personalizado:${chave}`) ?? 'null') as { ativo: boolean; valor: number } | null;
      if (g) { this.ativo = !!g.ativo; this.valor = Math.min(max, Math.max(min, g.valor)); }
    } catch { /* sem armazenamento */ }
  }
  guardar() {
    try { localStorage.setItem(`ja-personalizado:${this.chave}`, JSON.stringify({ ativo: this.ativo, valor: this.valor })); } catch { /* sem armazenamento */ }
  }
  /** Tamanho da partida: o personalizado, se ligado, senão o do nível. */
  tamanho(doNivel: number): number {
    this.guardar();
    return this.ativo ? this.valor : doNivel;
  }
  resumo(formato: (n: number) => string): string {
    return this.ativo ? formato(this.valor) : 'Não selecionado';
  }
}
