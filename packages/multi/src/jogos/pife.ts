/*
 * Pife em rede: o núcleo é o mesmo do jogo local (`@ja/nucleo-cartas/pife`). De 2 a 4; cada aparelho
 * vê só as próprias cartas. Quem sai da sala devolve as cartas ao monte e fica fora.
 */
import { VITORIAS_PARTIDA, aplicarPife, jogadasPife, novoPife, retirarPife, visaoPife, type AcaoPife, type EstadoPife, type VisaoPife } from '@ja/nucleo-cartas/pife';
import { recusar, type JogoMulti } from '../contrato.ts';

export const pifeMulti: JogoMulti<EstadoPife, AcaoPife, Record<string, string>, VisaoPife> = {
  id: 'pife',
  nome: 'Pife',
  versao: 1,
  min: 2,
  max: 4,
  turno: 'sequencial',
  oculto: true,
  opcoesPadrao: {},
  setup: (n, _o, semente) => novoPife(n, semente),
  aplicarAcao(e, jogador, a) {
    const r = aplicarPife(e, jogador, a);
    return typeof r === 'string' ? recusar(r) : { estado: r };
  },
  visao: visaoPife,
  vez: (e) => (e.vencedor === null ? [e.vez] : []),
  fim: (e) => (e.vencedor === null ? null : { vencedores: [e.vencedor], motivo: `Bateu ${VITORIAS_PARTIDA} vezes` }),
  retirar: retirarPife,
  jogadasValidas: jogadasPife,
};
