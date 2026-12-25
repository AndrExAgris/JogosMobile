/* Mancala no multiplayer: assento 0 com as casas de baixo (começa), assento 1 com as de cima. */
import { jogarMancala, lancesMancala, novaMancala, placarMancala, vencedorMancala, type EstadoMancala } from '@ja/nucleo-tabuleiro/mancala';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface AcaoMancala { casa: number }

export const mancalaMulti: JogoMulti<EstadoMancala, AcaoMancala> = {
  id: 'mancala',
  nome: 'Mancala',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: () => novaMancala(),
  aplicarAcao(e, jogador, a) {
    if (e.fim) return recusar('A partida acabou.');
    if (e.vez !== jogador) return recusar('Não é a sua vez.');
    if (!a || !Number.isInteger(a.casa) || !lancesMancala(e).includes(a.casa)) return recusar('Escolha uma casa sua com sementes.');
    return { estado: jogarMancala(e, a.casa) };
  },
  visao: (e) => e,
  vez: (e) => (e.fim ? [] : [e.vez]),
  fim(e) {
    if (!e.fim) return null;
    const [a, b] = placarMancala(e), v = vencedorMancala(e);
    const motivo = `${Math.max(a, b)} a ${Math.min(a, b)}`;
    return v === null ? { vencedores: [], empate: true, motivo } : { vencedores: [v], motivo };
  },
  jogadasValidas: (e, jogador) => (e.vez !== jogador ? [] : lancesMancala(e).map((casa) => ({ casa }))),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => ({ casa: l as number }) },
};
