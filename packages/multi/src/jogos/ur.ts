/*
 * Jogo Real de Ur no multiplayer: assento 0 embaixo (começa), assento 1 em cima. Os dados
 * saem da semente da partida e do número de lançamentos, então o host e os aparelhos
 * chegam ao mesmo resultado e ninguém escolhe o dado.
 */
import { criarAleatorio } from '@ja/contrato';
import { lancarUr, moverUr, movimentosUr, novoUr, type EstadoUr } from '@ja/nucleo-tabuleiro/ur';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoUrMulti extends EstadoUr {
  semente: string;
  lancamentos: number;
  /** Os quatro dados do último lançamento (0 ou 1 cada). */
  dados: number[];
  /** Último lançamento que passou a vez sem movimento (para avisar). */
  passou: { de: 0 | 1; total: number } | null;
}

export type AcaoUr = { lancar: true } | { peca: number };

export const urMulti: JogoMulti<EstadoUrMulti, AcaoUr> = {
  id: 'ur',
  nome: 'Jogo Real de Ur',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: (_n, _o, semente) => ({ ...novoUr(), semente, lancamentos: 0, dados: [], passou: null }),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor !== null) return recusar('A partida acabou.');
    if (e.vez !== jogador) return recusar('Não é a sua vez.');
    if (a && 'lancar' in a) {
      if (e.dado !== null) return recusar('Os dados já foram lançados: mova uma peça.');
      const rnd = criarAleatorio(`${e.semente}:ur:${e.lancamentos}`);
      const dados: number[] = [0, 1, 2, 3].map(() => (rnd.real() < 0.5 ? 1 : 0));
      const total = dados.reduce((x, y) => x + y, 0);
      const n = lancarUr(e, total);
      return { estado: { ...e, ...n, lancamentos: e.lancamentos + 1, dados, passou: n.dado === null ? { de: e.vez, total } : null } };
    }
    if (!a || !('peca' in a) || !Number.isInteger(a.peca)) return recusar('Movimento inválido.');
    if (e.dado === null) return recusar('Lance os dados primeiro.');
    if (!movimentosUr(e).includes(a.peca)) return recusar('Essa peça não pode andar.');
    return { estado: { ...e, ...moverUr(e, a.peca), passou: null } };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor !== null ? [] : [e.vez]),
  fim: (e) => (e.vencedor !== null ? { vencedores: [e.vencedor], motivo: 'Levou as 7 peças até o fim' } : null),
  jogadasValidas: (e, jogador) =>
    e.vencedor !== null || e.vez !== jogador ? [] : e.dado === null ? [{ lancar: true }] : movimentosUr(e).map((peca) => ({ peca })),
  computador: { pedido: (e) => (e.dado === null ? { acao: { lancar: true } } : { ia: e }), acao: (_e, _a, l) => ({ peca: l as number }) },
};
