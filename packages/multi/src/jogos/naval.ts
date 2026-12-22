/*
 * Batalha Naval no multiplayer. Preparação simultânea: cada um monta a frota no próprio
 * aparelho e manda pronta; quando as duas chegam, começa o tiroteio (assento 0 atira
 * primeiro). Quem acerta atira de novo, até errar. Cada um só vê, do mar do outro, os
 * próprios tiros e os navios afundados.
 */
import { FROTA, afundado, atirar, colocar, derrotado, navioEm, posicionar, type Mar, type Navio, type Resultado } from '@ja/nucleo-tabuleiro/naval';
import { recusar, type JogoMulti } from '../contrato.ts';

export interface EstadoNavalMulti {
  /** mares[j] = navios do assento j e os tiros que ele recebeu. */
  mares: [Mar, Mar];
  prontos: [boolean, boolean];
  vez: 0 | 1;
  ultimo: { de: 0 | 1; i: number; resultado: Resultado } | null;
  vencedor: 0 | 1 | null;
  semente: string;
}

export type AcaoNaval = { tipo: 'frota'; navios: Navio[] } | { tipo: 'tiro'; i: number };

/** O que um jogador vê: a própria frota inteira e, do outro, só os tiros dados e o que afundou. */
export interface VisaoNaval {
  fase: 'preparar' | 'jogar' | 'fim';
  pronto: boolean;
  outroPronto: boolean;
  meu: Mar;
  alvo: Mar;
  /** Casas do mar do outro em que acertei navio (inclusive os ainda não afundados). */
  acertos: number[];
  restam: [number, number];
  vez: 0 | 1;
  ultimo: EstadoNavalMulti['ultimo'];
  vencedor: 0 | 1 | null;
}

/** Confere a frota: os 5 navios, retos, dentro da grade e sem se encostar. */
export function frotaValida(navios: unknown): navios is Navio[] {
  if (!Array.isArray(navios) || navios.length !== FROTA.length) return false;
  let montada: Navio[] = [];
  for (const n of navios) {
    const c = (n as Navio)?.casas;
    if (!Array.isArray(c) || c.length < 2 || !c.every((x) => Number.isInteger(x))) return false;
    const horizontal = c[1] - c[0] === 1;
    const prox = colocar(montada, c.length, c[0], horizontal);
    if (!prox || prox[prox.length - 1].casas.join() !== c.join()) return false;
    montada = prox;
  }
  return [...montada.map((n) => n.casas.length)].sort().join() === [...FROTA].sort().join();
}

const restam = (m: Mar) => m.navios.filter((n) => !afundado(m, n)).length;
const fase = (e: EstadoNavalMulti) => (e.vencedor !== null ? 'fim' : e.prontos[0] && e.prontos[1] ? 'jogar' : 'preparar');

export const navalMulti: JogoMulti<EstadoNavalMulti, AcaoNaval, Record<string, string>, VisaoNaval> = {
  id: 'naval',
  nome: 'Batalha Naval',
  versao: 1,
  min: 2,
  max: 2,
  turno: 'simultaneo',
  oculto: true,
  opcoesPadrao: {},
  setup: (_n, _o, semente) => ({
    mares: [{ navios: [], tiros: [] }, { navios: [], tiros: [] }], prontos: [false, false], vez: 0, ultimo: null, vencedor: null, semente,
  }),
  aplicarAcao(e, jogador, a) {
    if (jogador !== 0 && jogador !== 1) return recusar('Jogada inválida.');
    if (e.vencedor !== null) return recusar('A partida acabou.');
    if (a?.tipo === 'frota') {
      if (e.prontos[jogador]) return recusar('Sua frota já está no mar.');
      if (!frotaValida(a.navios)) return recusar('A frota precisa dos 5 navios, sem se encostar.');
      const mares = [...e.mares] as [Mar, Mar];
      mares[jogador] = { navios: a.navios.map((n) => ({ casas: [...n.casas] })), tiros: [] };
      const prontos = [...e.prontos] as [boolean, boolean];
      prontos[jogador] = true;
      return { estado: { ...e, mares, prontos } };
    }
    if (a?.tipo === 'tiro') {
      if (fase(e) !== 'jogar') return recusar('Esperando as duas frotas.');
      if (e.vez !== jogador) return recusar('Não é a sua vez.');
      const alvo = (1 - jogador) as 0 | 1;
      if (!Number.isInteger(a.i) || a.i < 0 || a.i >= 100) return recusar('Casa inválida.');
      const r = atirar(e.mares[alvo], a.i);
      if (!r) return recusar('Você já atirou aí.');
      const mares = [...e.mares] as [Mar, Mar];
      mares[alvo] = r.mar;
      const venceu = derrotado(r.mar);
      return {
        estado: {
          ...e, mares, ultimo: { de: jogador, i: a.i, resultado: r.resultado }, vencedor: venceu ? jogador : null,
          vez: r.resultado === 'agua' ? alvo : jogador,
        },
      };
    }
    return recusar('Jogada inválida.');
  },
  visao(e, jogador) {
    const j = (jogador === 1 ? 1 : 0) as 0 | 1;
    const deles = e.mares[1 - j];
    const fim = e.vencedor !== null;
    return {
      fase: fase(e),
      pronto: e.prontos[j],
      outroPronto: e.prontos[1 - j],
      meu: e.mares[j],
      // Do mar do outro, só os navios afundados (no fim, todos) e as casas atingidas.
      alvo: { navios: fim ? deles.navios : deles.navios.filter((n) => afundado(deles, n)), tiros: deles.tiros },
      acertos: deles.tiros.filter((t) => !!navioEm(deles, t)),
      restam: [restam(e.mares[0]), restam(e.mares[1])],
      vez: e.vez,
      ultimo: e.ultimo,
      vencedor: e.vencedor,
    };
  },
  vez: (e) => (e.vencedor !== null ? [] : fase(e) === 'preparar' ? ([0, 1] as const).filter((j) => !e.prontos[j]) : [e.vez]),
  fim: (e) => (e.vencedor === null ? null : { vencedores: [e.vencedor], motivo: 'Frota inteira afundada' }),
  jogadasValidas(e, jogador) {
    if (e.vencedor !== null) return [];
    if (fase(e) === 'preparar') return e.prontos[jogador] ? [] : [{ tipo: 'frota', navios: posicionar(`${e.semente}:${jogador}`) }];
    if (e.vez !== jogador) return [];
    const m = e.mares[1 - jogador];
    return Array.from({ length: 100 }, (_, i) => i).filter((i) => !m.tiros.includes(i)).map((i) => ({ tipo: 'tiro' as const, i }));
  },
};
