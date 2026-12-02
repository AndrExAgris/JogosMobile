/**
 * Transporte abstrato da sala. O host recebe canais (um por aparelho) e o cliente tem um
 * canal com o host. Implementações trocáveis: em memória (testes e o próprio jogador do
 * host), WebSocket na rede local e, no futuro, um servidor online.
 */
export interface Canal {
  enviar(texto: string): void;
  aoReceber(cb: (texto: string) => void): void;
  /** Chamado uma vez, quando a conexão cai ou é fechada por qualquer um dos lados. */
  aoFechar(cb: () => void): void;
  fechar(): void;
  /** Endereço do outro lado, se o transporte souber (IP do cliente). */
  readonly remoto?: string;
}

/** Relógio injetável: o de verdade usa setTimeout; os testes avançam o tempo à mão. */
export interface Relogio {
  agora(): number;
  depois(ms: number, fn: () => void): () => void;
}

export const relogioReal: Relogio = {
  agora: () => Date.now(),
  depois(ms, fn) {
    const id = setTimeout(fn, ms);
    return () => clearTimeout(id);
  },
};

/** Texto aleatório para código de sala, token e semente. */
export function aleatorioTexto(tamanho = 16): string {
  const alfabeto = 'abcdefghijkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(tamanho);
  globalThis.crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += alfabeto[b % alfabeto.length];
  return s;
}
