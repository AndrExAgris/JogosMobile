/*
 * General no multiplayer, de 2 a 4 jogadores (decidido com o André em 02/12/2026). Os
 * dados saem da semente e do número de lançamentos. Quem sai no meio fica com os pontos
 * que tinha e para de jogar; a partida acaba quando os que ficaram completam a tabela.
 */
import { criarAleatorio } from '@ja/contrato';
import { JOGADAS, guardar, lancar, marcar, novoGeneral, total, type EstadoGeneral, type Jogada, type RegraGeneral } from '@ja/nucleo-dados/general';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoGeneralMulti extends EstadoGeneral {
  semente: string;
  contador: number;
  saiu: number[];
}

export type AcaoGeneral = { tipo: 'lancar' } | { tipo: 'guardar'; i: number } | { tipo: 'marcar'; jogada: Jogada };

const completa = (t: EstadoGeneral['tabelas'][number]) => JOGADAS.every((x) => t[x] !== undefined);

/** Próxima vez entre quem ficou; fim quando todos os que ficaram completaram a tabela. */
function ajustar(e: EstadoGeneralMulti): EstadoGeneralMulti {
  const ficam = e.tabelas.map((_, j) => j).filter((j) => !e.saiu.includes(j));
  const fim = ficam.every((j) => completa(e.tabelas[j]));
  let vez = e.vez;
  if (!fim) for (let k = 0; k < e.jogadores; k++) { const j = (e.vez + k) % e.jogadores; if (!e.saiu.includes(j) && !completa(e.tabelas[j])) { vez = j; break; } }
  return { ...e, vez, fim };
}

export const generalMulti: JogoMulti<EstadoGeneralMulti, AcaoGeneral, { regra: string }> = {
  id: 'general',
  nome: 'General',
  versao: 1,
  min: 2,
  max: 4,
  turno: 'sequencial',
  opcoes: [{ id: 'regra', titulo: 'Tabela', valores: [{ id: 'seguida40', titulo: 'Seguida maior (40)' }, { id: 'classica', titulo: 'Clássica (20)' }] }],
  opcoesPadrao: { regra: 'seguida40' },
  setup: (n, o, semente) => ({ ...novoGeneral(n, (o.regra === 'classica' ? 'classica' : 'seguida40') as RegraGeneral), semente, contador: 0, saiu: [] }),
  aplicarAcao(e, jogador, a) {
    if (e.fim) return recusar('A partida acabou.');
    if (e.vez !== jogador) return recusar('Não é a sua vez.');
    if (a?.tipo === 'lancar') {
      if (e.lancamentos >= 3) return recusar('Já foram os três lançamentos: marque uma jogada.');
      const r = criarAleatorio(`${e.semente}:general:${e.contador}`);
      return { estado: { ...e, ...lancar(e, () => 1 + r.inteiro(6)), contador: e.contador + 1 } };
    }
    if (a?.tipo === 'guardar') {
      if (!Number.isInteger(a.i) || a.i < 0 || a.i > 4 || e.lancamentos === 0 || e.lancamentos >= 3) return recusar('Agora não dá para guardar dados.');
      return { estado: { ...e, ...guardar(e, a.i) } };
    }
    if (a?.tipo === 'marcar') {
      if (!JOGADAS.includes(a.jogada)) return recusar('Jogada inválida.');
      if (e.lancamentos === 0) return recusar('Lance os dados primeiro.');
      if (e.tabelas[e.vez][a.jogada] !== undefined) return recusar('Essa jogada já foi marcada.');
      return { estado: ajustar({ ...e, ...marcar(e, a.jogada) }) };
    }
    return recusar('Ação inválida.');
  },
  visao: (e) => e,
  vez: (e) => (e.fim ? [] : [e.vez]),
  fim(e) {
    if (!e.fim) return null;
    const ficam = e.tabelas.map((t, j) => ({ j, t: total(t) })).filter((x) => !e.saiu.includes(x.j));
    const max = Math.max(...ficam.map((x) => x.t));
    const vencedores = ficam.filter((x) => x.t === max).map((x) => x.j);
    return { vencedores, empate: vencedores.length > 1, motivo: `${max} pontos` };
  },
  retirar(e, assento) {
    const n = { ...e, saiu: [...e.saiu, assento] };
    // Era a vez dele: a vez passa, e os dados voltam para o começo.
    const base = e.vez === assento ? { ...n, lancamentos: 0, guardados: [false, false, false, false, false], vez: (assento + 1) % e.jogadores } : n;
    return ajustar(base);
  },
  jogadasValidas(e, jogador) {
    if (e.fim || e.vez !== jogador) return [];
    const r: AcaoGeneral[] = [];
    if (e.lancamentos < 3) r.push({ tipo: 'lancar' });
    if (e.lancamentos > 0) for (const j of JOGADAS) if (e.tabelas[e.vez][j] === undefined) r.push({ tipo: 'marcar', jogada: j });
    return r;
  },
};
