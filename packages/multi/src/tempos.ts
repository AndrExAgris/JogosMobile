/**
 * Tempos da sala, em milissegundos. Ficam todos aqui para calibrar nos testes com os celulares.
 * O host e o cliente aceitam trocar qualquer um deles na criação (útil nos testes automáticos).
 */
export interface Tempos {
  /** Intervalo do sinal de vida (cliente → host, com eco do host para medir a latência). */
  vida: number;
  /** Sem sinal por esse tempo, o jogador aparece como desconectado e a partida pausa. */
  desconectado: number;
  /** Sem notícia do host por esse tempo, o cliente considera que o host caiu e começa a sucessão. */
  hostAusente: number;
  /** Espera pela volta de um jogador caído antes de o host decidir entre esperar mais e remover. */
  espera: number;
  /** Tempo para o cliente alcançar o host ao entrar; passou disso, sugere "Criar rede". */
  alcancarHost: number;
  /** Pausa mínima antes do lance do computador (para dar tempo de ver o lance anterior). */
  computador: number;
}

export const TEMPOS: Tempos = {
  vida: 1500,
  desconectado: 5000,
  hostAusente: 15000,
  espera: 30000,
  alcancarHost: 5000,
  computador: 600,
};
