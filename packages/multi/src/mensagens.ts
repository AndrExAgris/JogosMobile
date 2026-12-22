/**
 * Mensagens da sala: JSON pequeno, cada uma com tipo (`t`) e número de sequência (`seq`)
 * de quem enviou. Ações levam um identificador único, para que uma ação reenviada depois
 * de uma queda não seja aplicada duas vezes.
 */

import type { NivelComputador } from './contrato.ts';

/** Versão do protocolo. Vai no QR; se não bater, o app pede para atualizar em vez de falhar no meio. */
export const PROTOCOLO = 2;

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
  /** Caiu na partida e a espera pela volta acabou: o host decide entre esperar mais e remover. */
  esperaVencida?: boolean;
  /** Jogador a mais no aparelho deste membro (joga pelo celular dele). */
  dono?: number;
  /** Lugar com o computador, no nível dado (o host joga por ele). */
  computador?: NivelComputador;
}

/** Vitórias por jogo e por membro, enquanto a sala existir. */
export type Placar = Record<string, Record<number, number>>;

/** Uma partida terminada na sala (para a página do placar). */
export interface ResultadoSala {
  jogo: string;
  /** Membros que jogaram e os que venceram. */
  jogadores: number[];
  vencedores: number[];
  empate: boolean;
  motivo?: string;
  /** Acabou sem resultado (encerrada pelo host ou por saída). */
  semResultado?: boolean;
  /** Acabou sem vencedor (adversário removido numa partida de 2). */
  semVencedor?: boolean;
}

/** Proposta de empate em andamento: quem propôs e quem já aceitou (assentos). */
interface PropostaEmpate { de: number; aceitos: number[] }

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
  /** Partidas terminadas nesta sala, da mais antiga à mais nova (no máximo 100). */
  historico?: ResultadoSala[];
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
  /** Membro em cada assento no começo (os que saíram no meio continuam aqui). */
  jogaram?: number[];
  /** Proposta de empate esperando resposta. */
  empate?: PropostaEmpate | null;
  /** Versão do estado em que a última proposta foi recusada (nova proposta só alguns lances depois). */
  recusaEmpate?: number;
}

export interface Snapshot {
  saguao: Saguao;
  partida: Partida | null;
  /** Identificadores das últimas ações aplicadas: o cliente descarta as pendentes que já entraram. */
  ultimasAcoes: string[];
  /** Ordem de sucessão: menor latência primeiro, com desempate pela ordem de entrada. */
  ranking: { membro: number; endereco?: string; latencia: number | null }[];
  /**
   * Token de cada membro, para que qualquer um possa virar host e reconhecer os outros.
   * Vai para todos: a sala é presencial e o projeto confia nas pessoas.
   */
  tokens: Record<number, string>;
  /** Tokens de quem o host tirou da sala (não voltam, nem com outro host). */
  removidos: string[];
}

export type Sucessao = Pick<Snapshot, 'ranking' | 'tokens' | 'removidos'>;

export type CodigoErro = 'protocolo' | 'codigo' | 'cheia' | 'removido' | 'nao-host' | 'jogo' | 'invalida' | 'mandato';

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
      /** Id fixo do aparelho: entrada sem token de um aparelho que já está na sala volta ao mesmo assento. */
      aparelho?: string;
      endereco?: string;
      /** Mandato do último host que esse aparelho conheceu (host com mandato menor está ultrapassado). */
      mandato?: number;
      /** Partida que esse aparelho tem: o novo host adota a mais recente. */
      partida?: Partida | null;
      /** Ações já aplicadas nessa partida (para não aplicar de novo as reenviadas). */
      acoes?: string[];
    }
  /** `assento`: em qual lugar do aparelho (quando ele tem mais de um jogador). */
  | { t: 'acao'; id: string; acao: unknown; assento?: number }
  /** Mais um jogador neste aparelho, ou (só o host) um lugar com o computador. */
  | { t: 'convidado'; perfil: Perfil; computador?: NivelComputador }
  | { t: 'tirar-convidado'; membro: number }
  | { t: 'vida'; n: number; envio: number; rtt?: number }
  | { t: 'escolher'; jogo: string | null; opcoes?: Record<string, string> }
  | { t: 'iniciar' }
  | { t: 'encerrar-partida' }
  | { t: 'remover'; membro: number }
  | { t: 'esperar'; membro: number }
  | { t: 'sair' }
  | { t: 'pedir-snapshot' }
  | { t: 'desistir' }
  | { t: 'propor-empate' }
  | { t: 'responder-empate'; aceita: boolean };

export type MsgHost =
  | { t: 'boas-vindas'; membro: number; token: string; mandato: number }
  | { t: 'saguao'; saguao: Saguao; sucessao: Sucessao }
  | { t: 'iniciar'; partida: Partida }
  | {
      t: 'atualizacao';
      versao: number;
      acaoId: string | null;
      assento: number;
      acao: unknown;
      estado: unknown;
      restanteMs: number | null;
      /** Mudou quem está em cada assento (alguém saiu no meio: membro -1). */
      assentos?: number[];
    }
  | { t: 'empate'; proposta: PropostaEmpate | null; recusaEmpate?: number }
  | { t: 'pausa'; pausada: boolean; restanteMs: number | null }
  | { t: 'recusada'; acaoId: string; motivo: string }
  | { t: 'fim-partida'; fim: import('./contrato.ts').FimPartida | null; placar: Placar }
  | { t: 'snapshot'; snapshot: Snapshot }
  | { t: 'vida'; n: number; envio: number }
  | { t: 'erro'; codigo: CodigoErro; texto: string }
  | { t: 'encerrada'; motivo: string };

type Envelope<M> = M & { seq: number };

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
