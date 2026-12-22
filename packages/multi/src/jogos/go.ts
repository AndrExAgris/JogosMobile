/*
 * Go no multiplayer: assento 0 com as pretas (começa), assento 1 com as brancas.
 * Tamanho do tabuleiro escolhido pelo host. Dois passes seguidos encerram; contagem por área.
 */
import { jogarGo, novoGo, passarGo, pontuacaoGo, type EstadoGo } from '@ja/nucleo-tabuleiro/go';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoGoMulti extends EstadoGo { ultimo: number | 'passe' | null }
export type AcaoGo = { i: number } | { passar: true };
const fmt = (n: number) => n.toLocaleString('pt-BR');

export const goMulti: JogoMulti<EstadoGoMulti, AcaoGo, { lado: string }> = {
  id: 'go',
  nome: 'Go',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'sequencial',
  opcoes: [{ id: 'lado', titulo: 'Tabuleiro', valores: [{ id: '9', titulo: '9 × 9' }, { id: '13', titulo: '13 × 13' }, { id: '19', titulo: '19 × 19' }] }],
  opcoesPadrao: { lado: '9' },
  setup: (_n, o) => ({ ...novoGo([9, 13, 19].includes(Number(o.lado)) ? Number(o.lado) : 9), ultimo: null }),
  aplicarAcao(e, jogador, a) {
    if (e.fim) return recusar('A partida acabou.');
    if (e.vez !== jogador + 1) return recusar('Não é a sua vez.');
    if (a && 'passar' in a && a.passar) return { estado: { ...passarGo(e), ultimo: 'passe' } };
    if (!a || !('i' in a) || !Number.isInteger(a.i) || a.i < 0 || a.i >= e.casas.length) return recusar('Cruzamento inválido.');
    const n = jogarGo(e, a.i);
    if (!n) return recusar(e.casas[a.i] ? 'Esse cruzamento está ocupado.' : 'Não vale: a pedra ficaria sem liberdade ou repetiria a posição (ko).');
    return { estado: { ...n, ultimo: a.i } };
  },
  visao: (e) => e,
  vez: (e) => (e.fim ? [] : [e.vez - 1]),
  fim(e) {
    if (!e.fim) return null;
    const p = pontuacaoGo(e);
    return { vencedores: [p.pretas > p.brancas ? 0 : 1], motivo: `Pretas ${fmt(p.pretas)} × Brancas ${fmt(p.brancas)}` };
  },
  jogadasValidas(e, jogador) {
    if (e.fim || e.vez !== jogador + 1) return [];
    const r: AcaoGo[] = e.casas.map((_, i) => i).filter((i) => jogarGo(e, i)).map((i) => ({ i }));
    // Os bots passam de vez em quando (e sempre, quando não há onde jogar).
    return r.length ? [...r, ...(r.length < 10 ? [{ passar: true as const }] : [])] : [{ passar: true }];
  },
  computador: { pedido: (e) => ({ ia: e }), acao: (_e, _a, l) => ((l as number) < 0 ? { passar: true } : { i: l as number }) },
};
