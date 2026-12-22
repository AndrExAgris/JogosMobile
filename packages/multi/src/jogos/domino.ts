/*
 * Dominó no multiplayer: o núcleo é o mesmo do jogo local (`@ja/nucleo-tabuleiro/domino`).
 * De 2 a 4; com 4, duplas (assentos pares contra ímpares). Cada aparelho vê só a própria mão.
 */
import { aplicarDomino, jogadasDomino, ladoDe, novoDomino, retirarDomino, visaoDomino, type AcaoDomino, type EstadoDomino, type VisaoDomino } from '@ja/nucleo-tabuleiro/domino';
import { recusar, type JogoMulti } from '../contrato.ts';

export const dominoMulti: JogoMulti<EstadoDomino, AcaoDomino, Record<string, string>, VisaoDomino> = {
  id: 'domino',
  nome: 'Dominó',
  versao: 1,
  min: 2,
  max: 4,
  turno: 'sequencial',
  oculto: true,
  opcoesPadrao: {},
  setup: (n, _o, semente) => novoDomino(n, semente),
  aplicarAcao(e, jogador, a) {
    const r = aplicarDomino(e, jogador, a);
    return typeof r === 'string' ? recusar(r) : { estado: r };
  },
  visao: visaoDomino,
  vez: (e) => (e.vencedor === null ? [e.vez] : []),
  fim(e) {
    if (e.vencedor === null) return null;
    const vencedores = Array.from({ length: e.jogadores }, (_, i) => i).filter((i) => ladoDe(e, i) === e.vencedor);
    return { vencedores, motivo: `${e.pontos[e.vencedor]} pontos` };
  },
  /** Com 4, quem sai faz a dupla perder; com 2 ou 3, fica de fora e a partida segue. */
  retirar: retirarDomino,
  jogadasValidas: (e, jogador) => jogadasDomino(e, jogador),
};
