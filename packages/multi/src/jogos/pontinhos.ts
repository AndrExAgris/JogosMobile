/* Pontinhos no multiplayer: assento 0 joga com a cor 1 (começa), assento 1 com a 2. Tamanho escolhido pelo host. */
import { jogarPontinhos, lancesPontinhos, novosPontinhos, type EstadoPontinhos } from '@ja/nucleo-tabuleiro/pontinhos';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface AcaoPontinhos { r: number }
const TAMANHOS_PONTINHOS = [3, 5, 7];

export const pontinhosMulti: JogoMulti<EstadoPontinhos, AcaoPontinhos, { lado: string }> = {
  id: 'pontinhos',
  nome: 'Pontinhos',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoes: [{ id: 'lado', titulo: 'Tamanho', valores: TAMANHOS_PONTINHOS.map((n) => ({ id: String(n), titulo: `${n} × ${n} caixas` })) }],
  opcoesPadrao: { lado: '5' },
  setup: (_n, o) => novosPontinhos(TAMANHOS_PONTINHOS.includes(Number(o.lado)) ? Number(o.lado) : 5),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    if (!a || !Number.isInteger(a.r) || a.r < 0 || a.r >= e.riscos.length || e.riscos[a.r]) return recusar('Esse risco já foi traçado.');
    return { estado: jogarPontinhos(e, a.r) };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor ? [] : [e.vez - 1]),
  fim: (e) => (!e.vencedor ? null : e.vencedor === 'empate'
    ? { vencedores: [], empate: true, motivo: `${e.pontos[0]} × ${e.pontos[1]}` }
    : { vencedores: [e.vencedor - 1], motivo: `${e.pontos[0]} × ${e.pontos[1]} caixas` }),
  jogadasValidas: (e, jogador) => (e.vencedor || e.vez !== jogador + 1 ? [] : lancesPontinhos(e).map((r) => ({ r }))),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => ({ r: l as number }) },
};
