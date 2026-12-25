/*
 * Exemplo de partida de cada jogo (no Difícil, quando há níveis), capturado por
 * tools/como-jogar/capturar.mjs. Aparece no "Como jogar" e na tela antes do jogo. Só os endereços entram
 * no pacote inicial; a imagem carrega quando é mostrada.
 */
const IMAGENS = import.meta.glob<string>('../../assets/como-jogar/*.webp', { eager: true, query: '?url', import: 'default' });
export const imagemDoJogo = (id: string): string | undefined => IMAGENS[`../../assets/como-jogar/${id}.webp`];
