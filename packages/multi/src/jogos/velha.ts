/* Jogo da Velha no multiplayer: assento 0 é o X (começa), assento 1 é o O. Clássico ou 3 × 3 tabuleiros (opção do host). */
import { jogarVelha, lancesVelha, novaVelha, type EstadoVelha } from '@ja/nucleo-tabuleiro/velha';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface AcaoVelha { i: number }

export const velhaMulti: JogoMulti<EstadoVelha, AcaoVelha, { modo: string }> = {
  id: 'velha',
  nome: 'Jogo da Velha',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoes: [{ id: 'modo', titulo: 'Modo', valores: [{ id: 'classico', titulo: 'Clássico' }, { id: 'supremo', titulo: '3 × 3 tabuleiros' }] }],
  opcoesPadrao: { modo: 'classico' },
  setup: (_n, o) => novaVelha(o.modo === 'supremo' ? 'supremo' : 'classico'),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    if (!a || !Number.isInteger(a.i) || !lancesVelha(e).includes(a.i)) {
      return recusar(e.modo === 'supremo' && e.proximo >= 0 ? 'Jogue no tabuleiro destacado.' : 'Essa casa não está livre.');
    }
    return { estado: jogarVelha(e, a.i) };
  },
  visao: (e) => e,
  vez: (e) => (e.vencedor ? [] : [e.vez - 1]),
  fim: (e) => (!e.vencedor ? null : e.vencedor === 'empate' ? { vencedores: [], empate: true, motivo: 'Deu velha' } : { vencedores: [e.vencedor - 1], motivo: 'Três em linha' }),
  jogadasValidas: (e, jogador) => (e.vencedor || e.vez !== jogador + 1 ? [] : lancesVelha(e).map((i) => ({ i }))),
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => ({ i: l as number }) },
};
