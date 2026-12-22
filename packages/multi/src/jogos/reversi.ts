/* Reversi no multiplayer: assento 0 com as peças 1 (começa), assento 1 com as peças 2. */
import { jogarReversi, lancesReversi, novoReversi, placarReversi, type EstadoReversi } from '@ja/nucleo-tabuleiro/reversi';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoReversiMulti extends EstadoReversi { ultimo: number | null }
export interface AcaoReversi { i: number }

export const reversiMulti: JogoMulti<EstadoReversiMulti, AcaoReversi> = {
  id: 'reversi',
  nome: 'Reversi',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: () => ({ ...novoReversi(), ultimo: null }),
  aplicarAcao(e, jogador, a) {
    if (e.fim) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    if (!a || !Number.isInteger(a.i) || !lancesReversi(e).includes(a.i)) return recusar('Não dá para jogar aí.');
    return { estado: { ...jogarReversi(e, a.i), ultimo: a.i } };
  },
  visao: (e) => e,
  vez: (e) => (e.fim ? [] : [e.vez - 1]),
  fim(e) {
    if (!e.fim) return null;
    const [a, b] = placarReversi(e);
    const motivo = `${Math.max(a, b)} a ${Math.min(a, b)}`;
    return a === b ? { vencedores: [], empate: true, motivo } : { vencedores: [a > b ? 0 : 1], motivo };
  },
  jogadasValidas: (e, jogador) => (e.fim || e.vez !== jogador + 1 ? [] : lancesReversi(e).map((i) => ({ i }))),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => ({ i: l as number }) },
};
