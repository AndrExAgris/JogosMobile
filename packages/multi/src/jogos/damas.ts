/*
 * Damas (regra brasileira) no multiplayer: assento 0 joga com as peças 1 (de baixo,
 * começa), assento 1 com as peças 2. Empate provisório: 20 lances seguidos só de damas,
 * sem captura (regra comum nos torneios; a confirmar com o André).
 */
import { jogarDamas, lancesDamas, novasDamas, type EstadoDamas } from '@ja/nucleo-tabuleiro/damas';
import { recusar, type JogoMulti } from '../contrato.ts';

const LIMITE_SO_DAMAS = 20;

export interface EstadoDamasMulti extends EstadoDamas {
  /** Lances seguidos de dama sem captura. */
  soDamas: number;
  empate: boolean;
  ultimo: { de: number; caminho: number[] } | null;
}

export interface AcaoDamas { de: number; caminho: number[] }

const acabou = (e: EstadoDamasMulti) => !!e.vencedor || e.empate;

export const damasMulti: JogoMulti<EstadoDamasMulti, AcaoDamas> = {
  id: 'damas',
  nome: 'Damas',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: () => ({ ...novasDamas(), soDamas: 0, empate: false, ultimo: null }),
  aplicarAcao(e, jogador, a) {
    if (acabou(e)) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    if (!a || !Number.isInteger(a.de) || !Array.isArray(a.caminho)) return recusar('Lance inválido.');
    const lances = lancesDamas(e);
    const l = lances.find((x) => x.de === a.de && x.caminho.join() === a.caminho.join());
    if (!l) return recusar(lances[0]?.capturadas.length ? 'A captura é obrigatória, e vale a que toma mais peças.' : 'Lance inválido.');
    const dama = e.casas[l.de] >= 3;
    const n = jogarDamas(e, l);
    const soDamas = dama && !l.capturadas.length ? e.soDamas + 1 : 0;
    return { estado: { ...n, soDamas, empate: !n.vencedor && soDamas >= LIMITE_SO_DAMAS, ultimo: { de: l.de, caminho: l.caminho } } };
  },
  visao: (e) => e,
  vez: (e) => (acabou(e) ? [] : [e.vez - 1]),
  fim: (e) => (e.vencedor ? { vencedores: [e.vencedor - 1], motivo: 'O outro ficou sem lances' } : e.empate ? { vencedores: [], empate: true, motivo: `${LIMITE_SO_DAMAS} lances só de damas, sem captura` } : null),
  jogadasValidas: (e, jogador) => (acabou(e) || e.vez !== jogador + 1 ? [] : lancesDamas(e).map((l) => ({ de: l.de, caminho: l.caminho }))),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => { const x = l as { de: number; caminho: number[] }; return { de: x.de, caminho: x.caminho }; } },
};
