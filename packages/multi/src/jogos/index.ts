/* Jogos multiplayer registrados. Jogo novo: implementar `JogoMulti` e pôr aqui. */
import type { QualquerJogo } from '../contrato.ts';
import { damasMulti } from './damas.ts';
import { generalMulti } from './general.ts';
import { goMulti } from './go.ts';
import { impostorMulti } from './impostor.ts';
import { mentirosoMulti } from './mentiroso.ts';
import { navalMulti } from './naval.ts';
import { quatroMulti } from './quatro.ts';
import { ludoMulti } from './ludo.ts';
import { poquerMulti } from './poquer.ts';
import { poquerFechadoMulti } from './poquer-fechado.ts';
import { quizMulti } from './quiz.ts';
import { trucoMulti } from './truco.ts';
import { reversiMulti } from './reversi.ts';
import { trilhaMulti } from './trilha.ts';
import { urMulti } from './ur.ts';
import { xadrezMulti } from './xadrez.ts';
import { velhaMulti } from './velha.ts';
import { pontinhosMulti } from './pontinhos.ts';
import { dominoMulti } from './domino.ts';
import { mahjongMulti } from './mahjong.ts';
import { gamaoMulti } from './gamao.ts';
import { pifeMulti } from './pife.ts';
import { canastraMulti } from './canastra.ts';
import { termometroMulti, doisEixosMulti } from './escala.ts';
import { coresMulti } from './cores.ts';
import { de1a10Multi } from './de1a10.ts';

export { damasMulti, generalMulti, goMulti, impostorMulti, ludoMulti, mentirosoMulti, navalMulti, poquerMulti, poquerFechadoMulti, quizMulti, quatroMulti, reversiMulti, trilhaMulti, trucoMulti, urMulti, xadrezMulti, velhaMulti, pontinhosMulti, dominoMulti, mahjongMulti, gamaoMulti, pifeMulti, canastraMulti, termometroMulti, doisEixosMulti, coresMulti, de1a10Multi };
export type { AcaoDe1a10, EstadoDe1a10 } from './de1a10.ts';
export { respondem, ordemCerta } from './de1a10.ts';
export type { AcaoCores, EstadoCores } from './cores.ts';
export type { AcaoEscala, EstadoEscala, RodadaEscala, Ponto } from './escala.ts';
export type { EstadoMahjongMulti } from './mahjong.ts';
export type { AcaoVelha } from './velha.ts';
export type { AcaoPontinhos } from './pontinhos.ts';
export type { AcaoQuatro } from './quatro.ts';
export type { AcaoTrilha, EstadoTrilhaMulti } from './trilha.ts';
export type { AcaoXadrez } from './xadrez.ts';
export type { AcaoNaval, EstadoNavalMulti, VisaoNaval } from './naval.ts';
export type { AcaoDamas, EstadoDamasMulti } from './damas.ts';
export type { AcaoReversi, EstadoReversiMulti } from './reversi.ts';
export type { AcaoGo, EstadoGoMulti } from './go.ts';
export type { AcaoUr, EstadoUrMulti } from './ur.ts';
export type { AcaoGamao, EstadoGamaoMulti } from './gamao.ts';
export type { AcaoMentiroso, EstadoMentirosoMulti } from './mentiroso.ts';
export type { AcaoGeneral, EstadoGeneralMulti } from './general.ts';
export type { AcaoQuiz, EstadoQuiz, PerguntaQuiz } from './quiz.ts';
export { PONTOS_QUIZ, RODADAS_QUIZ } from './quiz.ts';
export type { AcaoImpostor, EstadoImpostor, VisaoImpostor } from './impostor.ts';
export type { AcaoLudo, EstadoLudoMulti } from './ludo.ts';
export { frotaValida } from './naval.ts';

export const JOGOS_MULTI: Record<string, QualquerJogo> = Object.fromEntries(
  [trilhaMulti, xadrezMulti, damasMulti, quatroMulti, reversiMulti, goMulti, urMulti, navalMulti, mentirosoMulti, generalMulti, quizMulti, impostorMulti, trucoMulti, poquerMulti, poquerFechadoMulti, ludoMulti, velhaMulti, pontinhosMulti, dominoMulti, mahjongMulti, gamaoMulti, pifeMulti, canastraMulti, termometroMulti, doisEixosMulti, coresMulti, de1a10Multi].map((j) => [j.id, j]),
);
