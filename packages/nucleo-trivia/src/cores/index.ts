/*
 * Pistas de Cor (13/12/2026), inspirado no Hues and Cues, com grade própria: LINHAS matizes (de cima para
 * baixo, dando a volta no círculo de cores) por COLUNAS tons (do escuro ao claro, com a saturação maior no
 * meio). As cores saem do espaço OKLCH, que dá passos parecidos aos olhos, convertidas para sRGB aqui
 * mesmo (sem depender do suporte a oklch() no WebView).
 * Pontos (14/12/2026): área 3 × 3 em volta do alvo; casa exata 3, qualquer uma das 8 em volta 1.
 * Quem dá a dica ganha 1 ponto por marca no quadrado 3 × 3 em volta do alvo.
 */
import type { Aleatorio } from '@ja/contrato';

export const LINHAS = 20;
export const COLUNAS = 14;
export const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, LINHAS).split('');

/** Nome da casa, como no tabuleiro: letra da linha e número da coluna ("F7"). */
export const nomeCasa = (c: number) => `${LETRAS[Math.floor(c / COLUNAS)]}${(c % COLUNAS) + 1}`;

function oklchParaHex(L: number, C: number, h: number): string {
  // Reduz a saturação até caber no sRGB.
  for (let c = C; ; c -= 0.005) {
    const a = c * Math.cos((h * Math.PI) / 180), b = c * Math.sin((h * Math.PI) / 180);
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
    const rgb = [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
    if (c <= 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005)) {
      return '#' + rgb.map((v) => {
        const x = Math.min(1, Math.max(0, v));
        const g = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
        return Math.round(g * 255).toString(16).padStart(2, '0');
      }).join('');
    }
  }
}

/** Cor de cada casa (índice = linha × COLUNAS + coluna), em hexadecimal. */
export const CORES: string[] = Array.from({ length: LINHAS * COLUNAS }, (_, i) => {
  const linha = Math.floor(i / COLUNAS), col = i % COLUNAS;
  const h = (20 + (linha * 360) / LINHAS) % 360;
  const t = col / (COLUNAS - 1);
  const L = 0.28 + t * 0.66;
  const C = 0.05 + 0.2 * Math.sin(Math.PI * (0.15 + 0.7 * t));
  return oklchParaHex(L, C, h);
});

export const distancia = (a: number, b: number) =>
  Math.max(Math.abs(Math.floor(a / COLUNAS) - Math.floor(b / COLUNAS)), Math.abs((a % COLUNAS) - (b % COLUNAS)));

/** Pontos de uma marca: 3 na casa exata, 1 em qualquer das 8 em volta. */
export const pontosMarca = (alvo: number, marca: number) => { const d = distancia(alvo, marca); return d === 0 ? 3 : d === 1 ? 1 : 0; };

/** Pontos de quem deu a dica: 1 por marca a até uma casa do alvo. */
export const pontosDador = (alvo: number, marcas: number[]) => marcas.filter((m) => distancia(alvo, m) <= 1).length;

/** Casa-alvo sorteada (qualquer uma, menos as das colunas das pontas, quase pretas ou quase brancas). */
export const sortearCasa = (a: Aleatorio) => a.inteiro(LINHAS) * COLUNAS + 1 + a.inteiro(COLUNAS - 2);

export const casaValida = (c: unknown): c is number => Number.isInteger(c) && (c as number) >= 0 && (c as number) < LINHAS * COLUNAS;
