/*
 * Ludo no multiplayer, de 2 a 4: o assento i joga com a cor `cores[i]` do núcleo. O dado
 * sai da semente e do número de lançamentos (como no Ur). Com 3 ou mais, quem sai tem os
 * peões tirados do tabuleiro e a vez pula ele; se sobra um, ele vence.
 */
import { criarAleatorio } from '@ja/contrato';
import { moverLudo, movimentosLudo, novoLudo, rolar, type EstadoLudo } from '@ja/nucleo-tabuleiro/ludo';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoLudoMulti extends EstadoLudo {
  semente: string;
  lancamentos: number;
  /** Último lançamento que passou a vez sem movimento (para avisar). */
  passou: { de: number; valor: number } | null;
  saiu: number[];
}

export type AcaoLudo = { lancar: true } | { peao: number };

/** Pula quem saiu; com um só na mesa, ele vence. */
function ajustar(e: EstadoLudoMulti): EstadoLudoMulti {
  if (e.vencedor !== null) return e;
  const restam = e.cores.map((_, i) => i).filter((i) => !e.saiu.includes(i));
  if (restam.length === 1) return { ...e, vencedor: e.cores[restam[0]], dado: null };
  let n = e;
  while (n.saiu.includes(n.vez)) n = { ...n, vez: (n.vez + 1) % n.cores.length, dado: null, seis: 0 };
  return n;
}

export const ludoMulti: JogoMulti<EstadoLudoMulti, AcaoLudo> = {
  id: 'ludo',
  nome: 'Ludo',
  versao: 1,
  min: 2,
  max: 4,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: (n, _o, semente) => ({ ...novoLudo(n), semente, lancamentos: 0, passou: null, saiu: [] }),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor !== null) return recusar('A partida acabou.');
    if (e.vez !== jogador) return recusar('Não é a sua vez.');
    if (a && 'lancar' in a) {
      if (e.dado !== null) return recusar('O dado já foi lançado: mova um peão.');
      const valor = 1 + criarAleatorio(`${e.semente}:ludo:${e.lancamentos}`).inteiro(6);
      const n = rolar(e, valor);
      return { estado: ajustar({ ...e, ...n, lancamentos: e.lancamentos + 1, passou: n.dado === null ? { de: jogador, valor } : null }) };
    }
    if (!a || !('peao' in a) || !Number.isInteger(a.peao)) return recusar('Movimento inválido.');
    if (e.dado === null) return recusar('Lance o dado primeiro.');
    if (!movimentosLudo(e).includes(a.peao)) return recusar('Esse peão não pode andar.');
    return { estado: ajustar({ ...e, ...moverLudo(e, a.peao), passou: null }) };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor !== null ? [] : [e.vez]),
  fim: (e) => (e.vencedor !== null ? { vencedores: [e.cores.indexOf(e.vencedor)], motivo: 'Levou os 4 peões ao centro' } : null),
  retirar(e, assento) {
    const peoes = e.peoes.map((l, cor) => (cor === e.cores[assento] ? [-1, -1, -1, -1] : l));
    return ajustar({ ...e, peoes, saiu: [...e.saiu, assento] });
  },
  jogadasValidas: (e, jogador) =>
    e.vencedor !== null || e.vez !== jogador ? [] : e.dado === null ? [{ lancar: true }] : movimentosLudo(e).map((peao) => ({ peao })),
  computador: { pedido: (e) => (e.dado === null ? { acao: { lancar: true } } : { ia: e }), acao: (_e, _a, l) => ({ peao: l as number }) },
};
