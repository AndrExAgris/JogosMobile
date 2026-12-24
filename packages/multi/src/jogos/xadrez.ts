/* Xadrez no multiplayer: assento 0 joga de brancas, assento 1 de pretas (tabuleiro invertido para ele). */
import { jogarXadrez, lancesXadrez, novoXadrez, type EstadoXadrez, type Lance } from '@ja/nucleo-tabuleiro/xadrez';
import { recusar, type JogoMulti } from '../contrato.ts';

export type AcaoXadrez = Pick<Lance, 'de' | 'para' | 'promocao'>;

const MOTIVOS = { mate: 'Xeque-mate', afogamento: 'Afogamento', material: 'Material insuficiente', '50 lances': 'Regra dos 50 lances', repeticao: 'Posição repetida três vezes' } as const;

export const xadrezMulti: JogoMulti<EstadoXadrez, AcaoXadrez> = {
  id: 'xadrez',
  nome: 'Xadrez',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: () => novoXadrez(),
  aplicarAcao(e, jogador, a) {
    if (e.fim) return recusar('A partida acabou.');
    if ((e.vez === 'b' ? 0 : 1) !== jogador) return recusar('Não é a sua vez.');
    const l = lancesXadrez(e).find((x) => x.de === a?.de && x.para === a?.para && (x.promocao ?? null) === (a?.promocao ?? null));
    return l ? { estado: jogarXadrez(e, l) } : recusar('Esse lance não vale.');
  },
  visao: (e) => e,
  vez: (e) => (e.fim ? [] : [e.vez === 'b' ? 0 : 1]),
  fim: (e) => (!e.fim ? null : e.fim.vencedor ? { vencedores: [e.fim.vencedor === 'b' ? 0 : 1], motivo: MOTIVOS[e.fim.tipo] } : { vencedores: [], empate: true, motivo: MOTIVOS[e.fim.tipo] }),
  jogadasValidas: (e, jogador) =>
    e.fim || (e.vez === 'b' ? 0 : 1) !== jogador ? [] : lancesXadrez(e).map((l) => ({ de: l.de, para: l.para, ...(l.promocao ? { promocao: l.promocao } : {}) })),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => { const x = l as AcaoXadrez; return { de: x.de, para: x.para, ...(x.promocao ? { promocao: x.promocao } : {}) }; } },
};
