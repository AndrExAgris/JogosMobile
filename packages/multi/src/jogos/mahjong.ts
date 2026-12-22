/*
 * Mahjong no multiplayer: sempre 4 lugares; os que sobram (e os de quem sai no meio) ficam com o
 * computador, que joga pelo host no gancho `automatica`. Cada aparelho vê só a própria mão.
 */
import { aplicarMahjong, jogadaMahjong, novoMahjong, vezMahjong, visaoMahjong, type AcaoMahjong, type EstadoMahjong, type NivelMahjong, type VisaoMahjong } from '@ja/nucleo-cartas/mahjong';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoMahjongMulti extends EstadoMahjong { nivel: NivelMahjong }
const robo = (e: EstadoMahjong, j: number) => !!e.robos?.includes(j);

export const mahjongMulti: JogoMulti<EstadoMahjongMulti, AcaoMahjong, { nivel: string }, VisaoMahjong> = {
  id: 'mahjong',
  nome: 'Mahjong',
  versao: 1,
  min: 2,
  max: 4,
  turno: 'sequencial',
  oculto: true,
  opcoes: [{ id: 'nivel', titulo: 'Computador nos lugares vazios', valores: [{ id: 'facil', titulo: 'Fácil' }, { id: 'medio', titulo: 'Médio' }, { id: 'dificil', titulo: 'Difícil' }] }],
  opcoesPadrao: { nivel: 'medio' },
  setup: (n, o, semente) => ({
    ...novoMahjong(semente, [0, 1, 2, 3].filter((j) => j >= n)),
    nivel: (['facil', 'medio', 'dificil'].includes(o.nivel) ? o.nivel : 'medio') as NivelMahjong,
  }),
  aplicarAcao(e, jogador, a) {
    if (jogador >= 0 && robo(e, jogador)) return recusar('Esse lugar está com o computador.');
    if (jogador < 0 && !robo(e, a?.assento ?? -1)) return recusar('Lugar inválido.');
    const r = aplicarMahjong(e, jogador, { ...a, assento: jogador < 0 ? a.assento : undefined } as AcaoMahjong);
    return typeof r === 'string' ? recusar(r) : { estado: { ...r, nivel: e.nivel } };
  },
  automatica(e) {
    const j = vezMahjong(e).find((x) => robo(e, x));
    return j === undefined ? null : jogadaMahjong(e, j, e.nivel);
  },
  visao: (e, j) => visaoMahjong(e, j),
  vez: (e) => vezMahjong(e).filter((j) => !robo(e, j)),
  fim(e) {
    if (!e.vencedores) return null;
    const humanos = e.vencedores.filter((j) => !robo(e, j));
    return { vencedores: humanos, empate: humanos.length > 1, motivo: humanos.length ? `${Math.max(...e.pontos)} pontos` : 'O computador venceu' };
  },
  /** Quem sai no meio deixa o lugar com o computador. */
  retirar: (e, assento) => ({ ...e, robos: [...new Set([...(e.robos ?? []), assento])] }),
  jogadasValidas(e, jogador) {
    if (robo(e, jogador) || !vezMahjong(e).includes(jogador)) return [];
    return [jogadaMahjong(e, jogador, 'facil')].map((a) => ({ ...a, assento: undefined }));
  },
};
