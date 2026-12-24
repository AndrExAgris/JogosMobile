/**
 * Pontos do caminho do dedo entre dois eventos (sem o primeiro, com o último). O navegador manda um evento por
 * quadro: num gesto rápido o dedo anda mais que uma casa entre um e outro, e sem isto as casas do meio eram puladas.
 */
export function trajeto(x0: number, y0: number, x1: number, y1: number, passo = 8): [number, number][] {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / passo));
  return Array.from({ length: n }, (_, k) => [x0 + ((x1 - x0) * (k + 1)) / n, y0 + ((y1 - y0) * (k + 1)) / n]);
}
