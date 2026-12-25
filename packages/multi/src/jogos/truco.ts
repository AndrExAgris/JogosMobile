/*
 * Truco no multiplayer: o núcleo é o mesmo do jogo local (`@ja/nucleo-cartas/truco`).
 * 1 contra 1 ou 2 contra 2 (parceiros sentados um de frente para o outro: assentos pares
 * contra ímpares). Cada aparelho vê só as próprias cartas (e as do parceiro na mão de onze).
 */
import { VARIANTES, aplicarTruco, jogadasTruco, novoTruco, timeDe, vezTruco, visaoTruco, type AcaoTruco, type EstadoTruco, type VarianteTruco, type VisaoTruco } from '@ja/nucleo-cartas/truco';
import { recusar, type JogoMulti } from '../contrato.ts';

export const trucoMulti: JogoMulti<EstadoTruco, AcaoTruco, Record<string, string>, VisaoTruco> = {
  id: 'truco',
  nome: 'Truco',
  versao: 2,
  min: 2,
  max: 4,
  quantidades: [2, 4],
  duplas: true,
  turno: 'sequencial',
  oculto: true,
  opcoes: [{ id: 'variante', titulo: 'Variante', valores: Object.entries(VARIANTES).map(([id, v]) => ({ id, titulo: v.nome })) }],
  opcoesPadrao: { variante: 'paulista' },
  setup: (n, o, semente) => novoTruco(n === 4 ? 4 : 2, semente, o.variante in VARIANTES ? (o.variante as VarianteTruco) : 'paulista'),
  aplicarAcao(e, jogador, a) {
    const r = aplicarTruco(e, jogador, a);
    return typeof r === 'string' ? recusar(r) : { estado: r };
  },
  visao: visaoTruco,
  vez: (e) => {
    const v = vezTruco(e);
    return v === null ? [] : [v];
  },
  fim(e) {
    if (e.vencedor === null) return null;
    const vencedores = Array.from({ length: e.jogadores }, (_, i) => i).filter((i) => timeDe(i) === e.vencedor);
    return { vencedores, motivo: `${e.pontos[e.vencedor]} a ${e.pontos[1 - e.vencedor]}` };
  },
  /** Com 4, quem sai (ou desiste) faz a sua dupla perder. */
  retirar: (e, assento) => (e.vencedor !== null ? e : { ...e, vencedor: 1 - timeDe(assento) }),
  jogadasValidas: jogadasTruco,
};
