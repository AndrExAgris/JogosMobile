/* Trilha no multiplayer: assento 0 joga com as peças 1 (começa), assento 1 com as peças 2. */
import { colocar, destinos, fase, moverTrilha, novaTrilha, remover, removiveis, type EstadoTrilha } from '@ja/nucleo-tabuleiro/trilha';
import { recusar, type JogoMulti } from '../contrato.ts';

export type AcaoTrilha = { tipo: 'colocar'; i: number } | { tipo: 'mover'; de: number; para: number } | { tipo: 'remover'; i: number };

/** Lances sem captura até empatar: a Trilha local não tem limite, mas numa sala alguém precisa poder encerrar. */
const LIMITE_SEM_CAPTURA = 50;

export interface EstadoTrilhaMulti extends EstadoTrilha {
  /** Lances seguidos sem tirar peça, depois da fase de colocar. */
  semCaptura: number;
  empate: boolean;
}

const ponto = (i: unknown) => Number.isInteger(i) && (i as number) >= 0 && (i as number) < 24;

export const trilhaMulti: JogoMulti<EstadoTrilhaMulti, AcaoTrilha> = {
  id: 'trilha',
  nome: 'Trilha',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoesPadrao: {},
  setup: () => ({ ...novaTrilha(), semCaptura: 0, empate: false }),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor || e.empate) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    let n: EstadoTrilha;
    if (a?.tipo === 'remover' && ponto(a.i)) n = remover(e, a.i);
    else if (a?.tipo === 'colocar' && ponto(a.i)) n = colocar(e, a.i);
    else if (a?.tipo === 'mover' && ponto(a.de) && ponto(a.para)) n = moverTrilha(e, a.de, a.para);
    else return recusar('Jogada inválida.');
    if (n === e) {
      if (e.removendo) return recusar('Escolha uma peça do outro para tirar.');
      return recusar(a.tipo === 'colocar' ? 'Esse ponto está ocupado.' : 'Esse movimento não vale.');
    }
    const capturou = a.tipo === 'remover';
    const semCaptura = capturou || fase(e) === 'colocar' ? 0 : e.semCaptura + (n.removendo ? 0 : 1);
    return { estado: { ...n, semCaptura, empate: !n.vencedor && semCaptura >= LIMITE_SEM_CAPTURA } };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor || e.empate ? [] : [e.vez - 1]),
  fim: (e) =>
    e.vencedor ? { vencedores: [e.vencedor - 1], motivo: 'O outro ficou com 2 peças ou sem movimento' }
    : e.empate ? { vencedores: [], empate: true, motivo: `${LIMITE_SEM_CAPTURA} lances sem tirar peça` } : null,
  jogadasValidas(e, jogador) {
    if (e.vencedor || e.empate || e.vez !== jogador + 1) return [];
    if (e.removendo) return removiveis(e).map((i) => ({ tipo: 'remover' as const, i }));
    if (fase(e) === 'colocar') return e.casas.flatMap((c, i) => (c ? [] : [{ tipo: 'colocar' as const, i }]));
    return e.casas.flatMap((c, de) => (c === e.vez ? destinos(e, de).map((para) => ({ tipo: 'mover' as const, de, para })) : []));
  },
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => l as AcaoTrilha },
};
