/*
 * Impostor no multiplayer (votação no app, decidida com o André em 02/12/2026). Cada um vê a
 * própria palavra no celular; o impostor recebe uma parecida (e, por padrão, nem sabe que é
 * o impostor). O app diz quem começa as pistas; quando todos tocam em "Pronto para votar",
 * cada um vota em quem acha que é o impostor. Revelado: se o mais votado (sem empate) é um
 * impostor, vencem os outros; senão, vencem os impostores.
 */
import { TEMAS_IMPOSTOR, rodadaImpostor, type RodadaImpostor } from '@ja/nucleo-trivia/grupo';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoImpostor {
  rodada: RodadaImpostor;
  impostorSabe: boolean;
  fase: 'pistas' | 'votacao' | 'revelado';
  prontos: number[];
  /** Voto de cada assento (assento votado), ou null. */
  votos: (number | null)[];
  saiu: number[];
}

export type AcaoImpostor = { tipo: 'pronto' } | { tipo: 'votar'; em: number };

/** O que cada um vê: só a própria palavra e, antes da revelação, só quantos votaram. */
export interface VisaoImpostor {
  fase: EstadoImpostor['fase'];
  palavra: string;
  souImpostor: boolean | null;
  comeca: number;
  tema: string;
  prontos: number[];
  meuVoto: number | null;
  votaram: number;
  jogadores: number;
  saiu: number[];
  /** Só depois de revelado. */
  revelacao: { principal: string; parecida: string; impostores: number[]; votos: (number | null)[]; maisVotado: number | null } | null;
}

const ativos = (e: EstadoImpostor) => e.votos.map((_, i) => i).filter((i) => !e.saiu.includes(i));

/** Mais votado, ou null se houver empate no topo. */
function maisVotado(e: EstadoImpostor): number | null {
  const conta = new Map<number, number>();
  for (const v of e.votos) if (v !== null) conta.set(v, (conta.get(v) ?? 0) + 1);
  const max = Math.max(0, ...conta.values());
  const topo = [...conta].filter(([, n]) => n === max).map(([a]) => a);
  return topo.length === 1 ? topo[0] : null;
}

function talvezRevelar(e: EstadoImpostor): EstadoImpostor {
  const lista = ativos(e);
  if (e.fase === 'pistas' && lista.every((i) => e.prontos.includes(i))) return { ...e, fase: 'votacao' };
  if (e.fase === 'votacao' && lista.every((i) => e.votos[i] !== null)) return { ...e, fase: 'revelado' };
  return e;
}

const TEMAS = [{ id: 'todos', titulo: 'Aleatório' }, ...TEMAS_IMPOSTOR.map((t) => ({ id: t.id, titulo: t.nome }))];

export const impostorMulti: JogoMulti<EstadoImpostor, AcaoImpostor, { tema: string; impostores: string; sabe: string }, VisaoImpostor> = {
  id: 'impostor',
  nome: 'Impostor',
  versao: 1,
  min: 3,
  max: 8,
  turno: 'simultaneo',
  oculto: true,
  opcoes: [
    { id: 'tema', titulo: 'Tema', valores: TEMAS },
    { id: 'impostores', titulo: 'Impostores (2 só com 6 ou mais)', valores: [{ id: '1', titulo: '1' }, { id: '2', titulo: '2' }] },
    { id: 'sabe', titulo: 'O impostor sabe que é o impostor', valores: [{ id: 'nao', titulo: 'Não' }, { id: 'sim', titulo: 'Sim' }] },
  ],
  opcoesPadrao: { tema: 'todos', impostores: '1', sabe: 'nao' },
  setup: (n, o, semente) => ({
    rodada: rodadaImpostor(n, TEMAS.some((t) => t.id === o.tema) ? o.tema : 'todos', o.impostores === '2' && n >= 6 ? 2 : 1, semente),
    impostorSabe: o.sabe === 'sim', fase: 'pistas', prontos: [], votos: Array(n).fill(null), saiu: [],
  }),
  aplicarAcao(e, jogador, a) {
    if (e.fase === 'revelado') return recusar('A rodada acabou.');
    if (e.saiu.includes(jogador)) return recusar('Você saiu desta partida.');
    if (a?.tipo === 'pronto') {
      if (e.fase !== 'pistas') return recusar('A votação já começou.');
      if (e.prontos.includes(jogador)) return recusar('Você já está pronto.');
      return { estado: talvezRevelar({ ...e, prontos: [...e.prontos, jogador] }) };
    }
    if (a?.tipo === 'votar') {
      if (e.fase !== 'votacao') return recusar('A votação ainda não começou.');
      if (e.votos[jogador] !== null) return recusar('Você já votou.');
      if (!Number.isInteger(a.em) || a.em === jogador || !ativos(e).includes(a.em)) return recusar('Voto inválido.');
      const votos = e.votos.slice();
      votos[jogador] = a.em;
      return { estado: talvezRevelar({ ...e, votos }) };
    }
    return recusar('Ação inválida.');
  },
  visao(e, jogador) {
    const r = e.rodada;
    const revelado = e.fase === 'revelado';
    return {
      fase: e.fase,
      palavra: r.palavras[jogador] ?? '',
      souImpostor: revelado || e.impostorSabe ? r.impostores.includes(jogador) : null,
      comeca: r.comeca, tema: r.tema, prontos: e.prontos,
      meuVoto: e.votos[jogador] ?? null,
      votaram: e.votos.filter((v) => v !== null).length,
      jogadores: e.votos.length, saiu: e.saiu,
      revelacao: revelado ? { principal: r.principal, parecida: r.parecida, impostores: r.impostores, votos: e.votos, maisVotado: maisVotado(e) } : null,
    };
  },
  vez(e) {
    if (e.fase === 'pistas') return ativos(e).filter((i) => !e.prontos.includes(i));
    if (e.fase === 'votacao') return ativos(e).filter((i) => e.votos[i] === null);
    return [];
  },
  fim(e) {
    if (e.fase !== 'revelado') return null;
    const alvo = maisVotado(e);
    const imp = e.rodada.impostores;
    const pegaram = alvo !== null && imp.includes(alvo);
    const vencedores = ativos(e).filter((i) => (pegaram ? !imp.includes(i) : imp.includes(i)));
    return { vencedores, motivo: pegaram ? 'O impostor foi descoberto' : 'O impostor escapou' };
  },
  retirar(e, assento) {
    // Quem votou em quem saiu vota de novo.
    const votos = e.votos.map((v, i) => (i === assento || v === assento ? null : v));
    const n: EstadoImpostor = { ...e, saiu: [...e.saiu, assento], votos };
    // Sem impostor na mesa, ou com menos de 3: revela.
    if (!e.rodada.impostores.some((i) => !n.saiu.includes(i)) || ativos(n).length < 3) return { ...n, fase: 'revelado' };
    return talvezRevelar(n);
  },
  jogadasValidas(e, jogador) {
    if (e.saiu.includes(jogador)) return [];
    if (e.fase === 'pistas') return e.prontos.includes(jogador) ? [] : [{ tipo: 'pronto' }];
    if (e.fase === 'votacao' && e.votos[jogador] === null) return ativos(e).filter((i) => i !== jogador).map((em) => ({ tipo: 'votar' as const, em }));
    return [];
  },
};
