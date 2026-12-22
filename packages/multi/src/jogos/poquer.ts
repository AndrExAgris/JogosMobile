/*
 * Pôquer em rede: o núcleo é o mesmo do jogo local (`@ja/nucleo-cartas/poquer`). De 2 a 8;
 * cada aparelho vê só as próprias cartas e as da mesa já abertas. Quem sai da sala larga a
 * mão e fica fora (o que já apostou fica no pote).
 */
import { aplicarPoquer, jogadasPoquer, novoPoquer, retirarPoquer, visaoPoquer, type AcaoPoquer, type EstadoPoquer, type VisaoPoquer } from '@ja/nucleo-cartas/poquer';
import { recusar, type JogoMulti } from '../contrato.ts';

export const poquerMulti: JogoMulti<EstadoPoquer, AcaoPoquer, Record<string, string>, VisaoPoquer> = {
  id: 'poquer',
  nome: "Poker Texas Hold'em",
  versao: 1,
  min: 2,
  max: 8,
  turno: 'sequencial',
  oculto: true,
  opcoesPadrao: {},
  setup: (n, _o, semente) => novoPoquer(n, semente),
  aplicarAcao(e, jogador, a) {
    const r = aplicarPoquer(e, jogador, a);
    return typeof r === 'string' ? recusar(r) : { estado: r };
  },
  visao: visaoPoquer,
  vez: (e) => (e.vencedor === null && e.vez >= 0 ? [e.vez] : []),
  fim: (e) => (e.vencedor === null ? null : { vencedores: [e.vencedor], motivo: 'Ficou com todas as fichas' }),
  retirar: retirarPoquer,
  jogadasValidas: jogadasPoquer,
};
