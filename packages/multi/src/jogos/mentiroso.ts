/*
 * Dado Mentiroso no multiplayer, de 2 a 6 jogadores (decidido com o André em 02/12/2026).
 * Cada um vê só os próprios dados; os dos outros aparecem como quantidade, até o "duvido",
 * que revela a mesa para todos. Os dados saem da semente e do número da rodada.
 * Quem sai no meio perde os dados e a rodada recomeça sem ele.
 */
import { criarAleatorio } from '@ja/contrato';
import { apostaValida, apostar, duvidar, faceMinima, novoMentiroso, totalDados, type EstadoMentiroso } from '@ja/nucleo-dados/mentiroso';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoMentirosoMulti extends EstadoMentiroso {
  semente: string;
  rodada: number;
  /** Assentos que saíram da partida (sem dados por abandono, não por perder). */
  saiu: number[];
}

export type AcaoMentiroso = { tipo: 'apostar'; quantidade: number; face: number } | { tipo: 'duvidar' };

const sorteio = (semente: string, rodada: number) => {
  const r = criarAleatorio(`${semente}:mentiroso:${rodada}`);
  return () => 1 + r.inteiro(6);
};

const vivos = (e: EstadoMentiroso) => e.dados.map((d, j) => (d.length ? j : -1)).filter((j) => j >= 0);

export const mentirosoMulti: JogoMulti<EstadoMentirosoMulti, AcaoMentiroso, { coringa: string }> = {
  id: 'mentiroso',
  nome: 'Dado Mentiroso',
  versao: 1,
  min: 2,
  max: 6,
  turno: 'sequencial',
  oculto: true,
  opcoes: [{ id: 'coringa', titulo: 'O 1', valores: [{ id: 'sim', titulo: 'É coringa' }, { id: 'nao', titulo: 'Sem coringa' }] }],
  opcoesPadrao: { coringa: 'sim' },
  setup: (n, o, semente) => ({ ...novoMentiroso(n, sorteio(semente, 0), o.coringa !== 'nao'), semente, rodada: 0, saiu: [] }),
  aplicarAcao(e, jogador, a) {
    if (e.vencedor !== null) return recusar('A partida acabou.');
    if (e.vez !== jogador) return recusar('Não é a sua vez.');
    if (a?.tipo === 'duvidar') {
      if (!e.aposta) return recusar('Ainda não há aposta para duvidar.');
      const rodada = e.rodada + 1;
      return { estado: { ...e, ...duvidar(e, sorteio(e.semente, rodada)), semente: e.semente, rodada, saiu: e.saiu } };
    }
    if (a?.tipo !== 'apostar' || !Number.isInteger(a.quantidade) || !Number.isInteger(a.face)) return recusar('Aposta inválida.');
    if (!apostaValida(e, a.quantidade, a.face)) return recusar(e.aposta ? 'A aposta tem que subir: mais dados, ou a mesma quantidade com face maior.' : 'Aposta inválida.');
    return { estado: { ...e, ...apostar(e, a.quantidade, a.face) } };
  },
  /** Os dados dos outros viram zeros (só a quantidade importa), menos na revelação. */
  visao: (e, jogador) => ({ ...e, dados: e.dados.map((d, j) => (j === jogador ? d : d.map(() => 0))) }),
  vez: (e) => (e.vencedor !== null ? [] : [e.vez]),
  fim: (e) => (e.vencedor !== null ? { vencedores: [e.vencedor], motivo: 'Último com dados na mesa' } : null),
  retirar(e, assento) {
    const dados = e.dados.map((d, j) => (j === assento ? [] : d));
    const v = vivos({ ...e, dados });
    let vez = e.vez;
    if (!dados[vez].length) for (let k = 1; k <= dados.length; k++) { const j = (vez + k) % dados.length; if (dados[j].length) { vez = j; break; } }
    // A aposta da mesa pode ser de quem saiu: a rodada recomeça.
    return { ...e, dados, vez, aposta: null, revelacao: null, vencedor: v.length === 1 ? v[0] : null, saiu: [...e.saiu, assento] };
  },
  jogadasValidas(e, jogador) {
    if (e.vencedor !== null || e.vez !== jogador) return [];
    const r: AcaoMentiroso[] = e.aposta ? [{ tipo: 'duvidar' }] : [];
    for (let face = faceMinima(e); face <= 6; face++) {
      for (let q = 1; q <= totalDados(e); q++) if (apostaValida(e, q, face)) { r.push({ tipo: 'apostar', quantidade: q, face }); break; }
    }
    return r;
  },
};
