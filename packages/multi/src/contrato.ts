/**
 * Contrato dos jogos multiplayer. Jogo novo entra só implementando esta interface,
 * sem mexer em rede nem saguão. Lógica pura: o estado é JSON simples (vai pela rede e
 * para o disco) e as funções não guardam nada fora dele.
 *
 * "Assento" é o lugar do jogador na partida (0, 1, 2...), separado do aparelho: o host
 * guarda qual membro da sala ocupa cada assento. Um aparelho pode ter mais de um jogador
 * (convidados, nos jogos sem nada escondido) e o host pode pôr o computador num lugar, nos
 * jogos que têm `computador`.
 */

/** Nível do computador num lugar da sala. */
export type NivelComputador = 'facil' | 'medio' | 'dificil';

/** Como os turnos andam. É informativo (a regra de quem pode agir fica em `aplicarAcao` e `vez`). */
type ModeloTurno =
  /** Um de cada vez (Trilha, Xadrez, Quatro em Linha). */
  | 'sequencial'
  /** Todos agem e o host revela de uma vez (posicionar os navios). */
  | 'simultaneo'
  /** Pode agir fora da vez (pedir truco, bater); vale a ordem de chegada no host. */
  | 'interrupcao';

interface OpcaoRegra {
  id: string;
  titulo: string;
  valores: { id: string; titulo: string }[];
}

type ResultadoAcao<E> = { estado: E } | { erro: string };

export interface FimPartida {
  /** Assentos vencedores (vazio no empate). */
  vencedores: number[];
  empate?: boolean;
  /** Texto curto para a tela de fim ("Xeque-mate", "Frota afundada"). */
  motivo?: string;
  /** A partida acabou sem vencedor e sem empate (adversário removido pelo host numa partida de 2). */
  semVencedor?: boolean;
}

export interface JogoMulti<E = unknown, A = unknown, O extends Record<string, string> = Record<string, string>, V = E> {
  id: string;
  nome: string;
  /** Versão das regras e do formato do estado. Mudou, aparelhos com versões diferentes não jogam juntos. */
  versao: number;
  min: number;
  max: number;
  /** Quantidades aceitas, quando nem todas entre min e max servem (Truco: 2 ou 4). */
  quantidades?: number[];
  /** Jogadores em duplas (assentos pares contra ímpares). */
  duplas?: boolean;
  turno: ModeloTurno;
  opcoes?: OpcaoRegra[];
  opcoesPadrao: O;
  /**
   * Estado inicial. A mesma semente dá o mesmo jogo. `extra.host`: assento do aparelho que é o host
   * (para jogos em que ele conduz a partida, como o Cidade Dorme).
   */
  setup(jogadores: number, opcoes: O, semente: string, extra?: { host: number }): E;
  /** Valida e aplica. `jogador` -1 é o próprio host (fim de prazo). */
  aplicarAcao(estado: E, jogador: number, acao: A): ResultadoAcao<E>;
  /** O que esse jogador vê: tabuleiro do lado dele, só as próprias cartas. */
  visao(estado: E, jogador: number): V;
  /** Assentos que podem agir agora (para a interface, o aviso de vez e os bots). */
  vez(estado: E): number[];
  fim(estado: E): FimPartida | null;
  /** Ações válidas desse jogador agora; usado pelos bots dos testes e, no futuro, pela IA. */
  jogadasValidas?(estado: E, jogador: number): A[];
  /**
   * Com 3 ou mais na partida, o assento saiu (removido ou "Sair da sala"): devolve o estado
   * sem ele, e a partida segue (decidido com o André em 02/12/2026). Sem isso, a partida
   * acaba sem placar.
   */
  retirar?(estado: E, assento: number): E;
  /**
   * Ação que o host aplica sozinho (como jogador -1) depois de cada mudança, com dados que só
   * ele carrega (`recursos`, ex.: o banco de perguntas). Null: nada a fazer. Assim os outros
   * aparelhos recebem só o que foi sorteado, e não o banco inteiro.
   */
  automatica?(estado: E, recursos: unknown): A | null;
  /** Fase com tempo: o host é o relógio e, vencido o prazo, aplica `acao` como jogador -1. */
  prazo?(estado: E): { ms: number; acao: A } | null;
  /**
   * Cada jogador vê algo que os outros não podem ver (cartas na mão, navios, a palavra secreta):
   * não dá para pôr dois jogadores no mesmo aparelho.
   */
  oculto?: boolean;
  /**
   * Lugar com o computador. `pedido` diz o que fazer na vez dele: uma ação direta (lançar os
   * dados) ou o estado a mandar ao `jogarIA` do núcleo (com o id do jogo), que o app roda no
   * Web Worker; `acao` transforma a resposta do `jogarIA` em ação.
   */
  computador?: {
    pedido(estado: E, assento: number): { acao: A } | { ia: unknown };
    acao(estado: E, assento: number, lance: unknown): A;
  };
}

/** Qualquer jogo, para listas e registros. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type QualquerJogo = JogoMulti<any, any, any, any>;

export const recusar = (erro: string): { erro: string } => ({ erro });

/** O jogo aceita essa quantidade de jogadores? */
export const cabe = (j: Pick<JogoMulti, 'min' | 'max' | 'quantidades'>, n: number) => (j.quantidades ? j.quantidades.includes(n) : n >= j.min && n <= j.max);
/** "2 a 4", "2" ou "2 ou 4". */
export function textoQuantidade(j: Pick<JogoMulti, 'min' | 'max' | 'quantidades'>): string {
  if (j.quantidades) return j.quantidades.length > 1 ? `${j.quantidades.slice(0, -1).join(', ')} ou ${j.quantidades.at(-1)}` : String(j.quantidades[0]);
  return j.min === j.max ? String(j.min) : `${j.min} a ${j.max}`;
}
