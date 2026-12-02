/**
 * Mensagens da sala: JSON pequeno, cada uma com tipo (`t`) e número de sequência (`seq`)
 * de quem enviou. Ações levam um identificador único, para que uma ação reenviada depois
 * de uma queda não seja aplicada duas vezes.
 */

/** Versão do protocolo. Vai no QR; se não bater, o app pede para atualizar em vez de falhar no meio. */
export const PROTOCOLO = 1;

export interface Perfil {
  apelido: string;
  /** Índice da paleta `.ja-cor-N` do app. */
  cor: number;
  /** Foto pequena (data URL), opcional. */
  foto?: string;
}

export interface InfoJogador {
  /** Identidade do jogador na sala (não muda enquanto a sala existir). */
  membro: number;
  perfil: Perfil;
  conectado: boolean;
  host: boolean;
  /** Latência média (ms) nos sinais de vida, ou null se ainda não medida. */
  latencia: number | null;
  /** Endereço (IP) pelo qual os outros alcançam esse aparelho, se ele virar host. */
  endereco?: string;
}

/** Vitórias por jogo e por membro, enquanto a sala existir. */
export type Placar = Record<string, Record<number, number>>;

export interface Saguao {
  mandato: number;
  hostMembro: number;
  jogadores: InfoJogador[];
  /** Jogo escolhido pelo host e as opções de regra. */
  jogo: string | null;
  opcoes: Record<string, string>;
  /** Jogos que todos os aparelhos têm na mesma versão. */
  jogosComuns: string[];
  placar: Placar;
}

export interface Partida {
  jogo: string;
  versaoJogo: number;
  opcoes: Record<string, string>;
  semente: string;
  /** Membro que ocupa cada assento: `assentos[assento] = membro`. */
  assentos: number[];
  estado: unknown;
  /** Quantas ações já foram aplicadas (versão do estado). */
  versao: number;
  /** Pausada porque alguém da partida caiu. */
  pausada: boolean;
  /** Tempo restante da fase com prazo, se houver. O host manda durações, nunca horários. */
  restanteMs: number | null;
}

export interface Snapshot {
  saguao: Saguao;
  partida: Partida | null;
  /** Identificadores das últimas ações aplicadas: o cliente descarta as pendentes que já entraram. */
  ultimasAcoes: string[];
  /** Ordem de sucessão: menor latência primeiro, com desempate pela ordem de entrada. */
  ranking: { membro: number; endereco?: string; latencia: number | null }[];
}

export type CodigoErro = 'protocolo' | 'codigo' | 'cheia' | 'removido' | 'nao-host' | 'jogo' | 'invalida';

export type MsgCliente =
  | {
      t: 'entrar';
      protocolo: number;
      codigo: string;
      perfil: Perfil;
      /** Jogos que esse aparelho tem, com a versão de cada um. */
      jogos: Record<string, number>;
      /** Token de assento de quem está voltando. */
      token?: string;
      endereco?: string;
    }
  | { t: 'acao'; id: string; acao: unknown }
  | { t: 'vida'; n: number; envio: number; rtt?: number }
  | { t: 'escolher'; jogo: string | null; opcoes?: Record<string, string> }
  | { t: 'iniciar' }
  | { t: 'encerrar-partida' }
  | { t: 'remover'; membro: number }
  | { t: 'sair' }
  | { t: 'pedir-snapshot' };

export type MsgHost =
  | { t: 'boas-vindas'; membro: number; token: string; mandato: number }
  | { t: 'saguao'; saguao: Saguao }
  | { t: 'iniciar'; partida: Partida }
  | {
      t: 'atualizacao';
      versao: number;
      acaoId: string | null;
      assento: number;
      acao: unknown;
      estado: unknown;
      restanteMs: number | null;
    }
  | { t: 'pausa'; pausada: boolean; restanteMs: number | null }
  | { t: 'recusada'; acaoId: string; motivo: string }
  | { t: 'fim-partida'; fim: import('./contrato.ts').FimPartida | null; placar: Placar }
  | { t: 'snapshot'; snapshot: Snapshot }
  | { t: 'vida'; n: number; envio: number }
  | { t: 'erro'; codigo: CodigoErro; texto: string }
  | { t: 'encerrada'; motivo: string };

export type Envelope<M> = M & { seq: number };

export function codificar<M extends object>(seq: number, m: M): string {
  return JSON.stringify({ ...m, seq });
}

export function decodificar<M>(texto: string): Envelope<M> | null {
  try {
    const v = JSON.parse(texto);
    return v && typeof v === 'object' && typeof v.t === 'string' ? (v as Envelope<M>) : null;
  } catch {
    return null;
  }
}
