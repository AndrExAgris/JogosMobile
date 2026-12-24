/**
 * Quebra de texto em linhas de largura fixa, para frases montadas casa por casa (Criptograma, Cifra
 * de César), onde o navegador não sabe quebrar sozinho. A linha tem `largura` casas; entre duas
 * palavras na mesma linha vai `espaco` casas. Quebra entre palavras; a palavra que sozinha não cabe
 * numa linha é partida, e cada pedaço que continua na linha seguinte termina com um hífen (uma casa).
 */
export interface PedacoTexto {
  /** Índice da palavra na lista. */
  palavra: number;
  /** Do caractere `inicio` (incluído) ao `fim` (excluído). */
  inicio: number;
  fim: number;
  /** A palavra continua na linha de baixo: mostrar um hífen depois deste pedaço. */
  continua: boolean;
}

export function quebrarLinhas(tamanhos: readonly number[], largura: number, espaco = 1): PedacoTexto[][] {
  const w = Math.max(2, Math.floor(largura));
  const linhas: PedacoTexto[][] = [];
  let linha: PedacoTexto[] = [];
  let usado = 0;
  const fechar = () => { if (linha.length) linhas.push(linha); linha = []; usado = 0; };
  tamanhos.forEach((n, palavra) => {
    const antes = linha.length ? espaco : 0;
    if (usado + antes + n <= w) {
      linha.push({ palavra, inicio: 0, fim: n, continua: false });
      usado += antes + n;
      return;
    }
    if (n <= w) {
      fechar();
      linha.push({ palavra, inicio: 0, fim: n, continua: false });
      usado = n;
      return;
    }
    // Não cabe numa linha inteira: começa numa linha nova e é partida em pedaços de w − 1 letras + hífen.
    fechar();
    let i = 0;
    while (n - i > w) {
      // O último pedaço não fica com uma ou duas letras sozinhas: o anterior cede algumas (em linhas largas).
      const sobra = n - i - (w - 1);
      const passo = w >= 8 && sobra < 3 ? w - 1 - (3 - sobra) : w - 1;
      linhas.push([{ palavra, inicio: i, fim: i + passo, continua: true }]);
      i += passo;
    }
    linha.push({ palavra, inicio: i, fim: n, continua: false });
    usado = n - i;
  });
  fechar();
  return linhas;
}
