/*
 * Pôquer Fechado em rede: o núcleo é o mesmo do jogo local (`@ja/nucleo-cartas/poquer-fechado`).
 * De 2 a 6; cada aparelho vê só as próprias cartas. Quem sai da sala larga a mão e fica fora.
 */
import { aplicarFechado, jogadasFechado, novoFechado, retirarFechado, visaoFechado, type AcaoFechado, type EstadoFechado, type VisaoFechado } from '@ja/nucleo-cartas/poquer-fechado';
import { recusar, type JogoMulti } from '../contrato.ts';

export const poquerFechadoMulti: JogoMulti<EstadoFechado, AcaoFechado, Record<string, string>, VisaoFechado> = {
  id: 'poquer-fechado',
  nome: 'Pôquer Fechado',
  versao: 1,
  min: 2,
  max: 6,
  turno: 'sequencial',
  oculto: true,
  opcoesPadrao: {},
  setup: (n, _o, semente) => novoFechado(n, semente),
  aplicarAcao(e, jogador, a) {
    const r = aplicarFechado(e, jogador, a);
    return typeof r === 'string' ? recusar(r) : { estado: r };
  },
  visao: visaoFechado,
  vez: (e) => (e.vencedor === null && e.vez >= 0 ? [e.vez] : []),
  fim: (e) => (e.vencedor === null ? null : { vencedores: [e.vencedor], motivo: 'Ficou com todas as fichas' }),
  retirar: retirarFechado,
  jogadasValidas: jogadasFechado,
};
