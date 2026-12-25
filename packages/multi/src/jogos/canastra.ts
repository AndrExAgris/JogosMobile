/*
 * Canastra em rede: o núcleo é o mesmo do jogo local (`@ja/nucleo-cartas/canastra`). Só com 4, em
 * duplas (assentos 0 e 2 contra 1 e 3); cada aparelho vê só as próprias cartas. Quem sai faz a dupla perder.
 */
import { aplicarCanastra, jogadasCanastra, novaCanastra, retirarCanastra, visaoCanastra, type AcaoCanastra, type EstadoCanastra, type VisaoCanastra } from '@ja/nucleo-cartas/canastra';
import { recusar, type JogoMulti } from '../contrato.ts';

export const canastraMulti: JogoMulti<EstadoCanastra, AcaoCanastra, Record<string, string>, VisaoCanastra> = {
  id: 'canastra',
  nome: 'Canastra',
  versao: 2,
  min: 4,
  max: 4,
  turno: 'sequencial',
  oculto: true,
  opcoes: [{ id: 'regra', titulo: 'Regra', valores: [{ id: 'aberto', titulo: 'Buraco aberto' }, { id: 'fechado', titulo: 'Buraco fechado' }] }],
  opcoesPadrao: { regra: 'aberto' },
  setup: (_n, o, semente) => novaCanastra(semente, o.regra === 'fechado'),
  aplicarAcao(e, jogador, a) {
    const r = aplicarCanastra(e, jogador, a);
    return typeof r === 'string' ? recusar(r) : { estado: r };
  },
  visao: visaoCanastra,
  vez: (e) => (e.vencedor === null ? [e.vez] : []),
  fim: (e) => (e.vencedor === null ? null : { vencedores: [0, 1, 2, 3].filter((i) => i % 2 === e.vencedor), motivo: e.fora.some(Boolean) ? 'A outra dupla saiu' : `${e.placar[e.vencedor]} a ${e.placar[1 - e.vencedor]}` }),
  retirar: retirarCanastra,
  jogadasValidas: jogadasCanastra,
};
