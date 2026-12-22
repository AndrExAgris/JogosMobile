/* Quatro em Linha no multiplayer: assento 0 joga com a peça 1 (começa), assento 1 com a peça 2. */
import { COLUNAS, novoQuatro, soltar, type EstadoQuatro } from '@ja/nucleo-tabuleiro/quatro';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface AcaoQuatro { coluna: number }

export const quatroMulti: JogoMulti<EstadoQuatro, AcaoQuatro> = {
  id: 'quatro',
  nome: 'Quatro em Linha',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: () => novoQuatro(),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    if (!a || !Number.isInteger(a.coluna) || a.coluna < 0 || a.coluna >= COLUNAS) return recusar('Coluna inválida.');
    const n = soltar(e, a.coluna);
    return n === e ? recusar('Essa coluna está cheia.') : { estado: n };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor ? [] : [e.vez - 1]),
  fim: (e) => (!e.vencedor ? null : e.vencedor === 'empate' ? { vencedores: [], empate: true, motivo: 'Tabuleiro cheio' } : { vencedores: [e.vencedor - 1], motivo: 'Quatro em linha' }),
  jogadasValidas: (e, jogador) =>
    e.vencedor || e.vez !== jogador + 1 ? [] : Array.from({ length: COLUNAS }, (_, coluna) => ({ coluna })).filter(({ coluna }) => !e.casas[coluna]),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => ({ coluna: l as number }) },
};
