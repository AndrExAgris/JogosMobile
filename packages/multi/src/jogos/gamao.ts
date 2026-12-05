/*
 * Gamão no multiplayer: assento 0 com as claras, assento 1 com as escuras. Os dados saem da semente
 * da partida e do número de lançamentos (host e aparelhos chegam ao mesmo resultado). O primeiro
 * lançamento decide quem começa, como na mesa: cada um tira um dado e o maior joga com os dois.
 */
import { criarAleatorio } from '@ja/contrato';
import { lancarGamao, moverGamao, movimentosGamao, novoGamao, passarGamao, sortearInicio, valorVitoria, type EstadoGamao } from '@ja/nucleo-tabuleiro/gamao';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoGamaoMulti extends EstadoGamao {
  semente: string;
  lancamentos: number;
  /** Último lançamento que passou a vez sem movimento (para avisar). */
  passou: { de: 0 | 1; dados: number[] } | null;
}

export type AcaoGamao = { lancar: true } | { de: number; para: number; dado: number };

export const gamaoMulti: JogoMulti<EstadoGamaoMulti, AcaoGamao> = {
  id: 'gamao',
  nome: 'Gamão',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: (_n, _o, semente) => ({ ...sortearInicio(novoGamao(), criarAleatorio(`${semente}:gamao:inicio`)), semente, lancamentos: 0, passou: null }),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor !== null) return recusar('A partida acabou.');
    if (e.vez !== jogador) return recusar('Não é a sua vez.');
    if (a && 'lancar' in a) {
      if (e.dados.length) return recusar('Os dados já foram lançados: mova as peças.');
      const rnd = criarAleatorio(`${e.semente}:gamao:${e.lancamentos}`);
      const d1 = 1 + rnd.inteiro(6), d2 = 1 + rnd.inteiro(6);
      const n = lancarGamao(e, d1, d2);
      const sem = !movimentosGamao(n).length;
      return { estado: { ...e, ...(sem ? passarGamao(n) : n), lancamentos: e.lancamentos + 1, passou: sem ? { de: e.vez, dados: [d1, d2] } : null } };
    }
    if (!a || !('de' in a) || !Number.isInteger(a.de) || !Number.isInteger(a.para) || !Number.isInteger(a.dado)) return recusar('Movimento inválido.');
    if (!e.dados.length) return recusar('Lance os dados primeiro.');
    const n = moverGamao(e, a);
    if (!n) return recusar('Esse movimento não vale.');
    return { estado: { ...e, ...n, passou: null } };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor !== null ? [] : [e.vez]),
  fim: (e) => {
    if (e.vencedor === null) return null;
    const v = valorVitoria(e);
    return { vencedores: [e.vencedor], motivo: v === 3 ? 'Gamão duplo: tirou todas as peças' : v === 2 ? 'Gamão: tirou todas as peças antes de o outro tirar alguma' : 'Tirou todas as peças' };
  },
  jogadasValidas: (e, jogador) =>
    e.vencedor !== null || e.vez !== jogador ? [] : !e.dados.length ? [{ lancar: true }] : movimentosGamao(e).map((m) => ({ de: m.de, para: m.para, dado: m.dado })),
};
