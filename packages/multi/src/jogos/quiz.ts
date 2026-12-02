/*
 * Quiz em grupo (regras do André, 02/12/2026). Antes da partida: curto (10 rodadas) ou longo
 * (20); em cada rodada, cada jogador recebe uma pergunta na sua vez. Na vez, escolhe a
 * categoria e responde ou passa: acerto +2, erro −1. Passou, a pergunta vai para o próximo
 * na ordem, que também pode responder (mesma pontuação) ou passar; se todos passarem, fica
 * sem resposta. Depois a vez segue para o próximo jogador.
 *
 * As perguntas ficam no banco do app: só o host o carrega e sorteia cada pergunta quando a
 * categoria é escolhida (`automatica`), mandando para todos só a pergunta sorteada.
 */
import { criarAleatorio } from '@ja/contrato';
import { CATEGORIAS, chave, sortearPergunta, type Pergunta } from '@ja/nucleo-trivia/perguntas';
import { recusar, type JogoMulti } from '../contrato.ts';

export const RODADAS_QUIZ = { curto: 10, longo: 20 } as const;
export const PONTOS_QUIZ = { acerto: 2, erro: -1 } as const;

export type PerguntaQuiz = Pergunta & { opcoes: string[] };

export interface EstadoQuiz {
  semente: string;
  rodadas: number;
  rodada: number;
  /** Assento cujo turno é. */
  dono: number;
  /** Assento que pode responder agora (o dono, ou quem recebeu depois de passes). */
  vez: number;
  categoria: string | null;
  pergunta: PerguntaQuiz | null;
  passaram: number[];
  pontos: number[];
  saiu: number[];
  usadas: string[];
  /** Resultado da última pergunta, para todos verem. */
  ultimo: { pergunta: PerguntaQuiz; categoria: string; de: number | null; resposta: string | null; passaram: number[] } | null;
  fim: boolean;
}

export type AcaoQuiz =
  | { tipo: 'categoria'; c: string }
  | { tipo: 'responder'; opcao: string }
  | { tipo: 'passar' }
  /** Só o host: a pergunta sorteada. */
  | { tipo: 'pergunta'; q: PerguntaQuiz | null };

const ativos = (e: EstadoQuiz) => e.pontos.map((_, i) => i).filter((i) => !e.saiu.includes(i));
const proximo = (e: EstadoQuiz, de: number) => {
  for (let k = 1; k <= e.pontos.length; k++) { const j = (de + k) % e.pontos.length; if (!e.saiu.includes(j)) return j; }
  return de;
};

/** Fecha o turno: guarda o resultado e passa a vez ao próximo dono (contando a rodada). */
function fecharTurno(e: EstadoQuiz, de: number | null, resposta: string | null, pontos = e.pontos): EstadoQuiz {
  const ultimo = { pergunta: e.pergunta!, categoria: e.categoria!, de, resposta, passaram: e.passaram };
  const lista = ativos(e);
  if (!lista.length) return { ...e, pontos, ultimo, fim: true };
  const dono = proximo(e, e.dono);
  // Voltou ao primeiro da ordem (ou além): começa outra rodada.
  const rodada = dono <= e.dono || lista.length === 1 ? e.rodada + 1 : e.rodada;
  const fim = rodada >= e.rodadas;
  return { ...e, pontos, ultimo, dono, vez: dono, rodada, categoria: null, pergunta: null, passaram: [], fim };
}

export const quizMulti: JogoMulti<EstadoQuiz, AcaoQuiz, { duracao: string }> = {
  id: 'quiz',
  nome: 'Quiz',
  versao: 1,
  min: 2,
  max: 8,
  turno: 'sequencial',
  opcoes: [{ id: 'duracao', titulo: 'Duração', valores: [{ id: 'curto', titulo: `Curto (${RODADAS_QUIZ.curto} rodadas)` }, { id: 'longo', titulo: `Longo (${RODADAS_QUIZ.longo} rodadas)` }] }],
  opcoesPadrao: { duracao: 'curto' },
  setup: (n, o, semente) => ({
    semente, rodadas: o.duracao === 'longo' ? RODADAS_QUIZ.longo : RODADAS_QUIZ.curto, rodada: 0, dono: 0, vez: 0,
    categoria: null, pergunta: null, passaram: [], pontos: Array(n).fill(0), saiu: [], usadas: [], ultimo: null, fim: false,
  }),
  aplicarAcao(e, jogador, a) {
    if (e.fim) return recusar('A partida acabou.');
    if (a?.tipo === 'pergunta') {
      if (jogador !== -1) return recusar('Só o host sorteia a pergunta.');
      if (!e.categoria || e.pergunta) return recusar('Agora não.');
      // Acabaram as perguntas da categoria: escolhe outra.
      if (!a.q) return { estado: { ...e, categoria: null } };
      return { estado: { ...e, pergunta: a.q, usadas: [...e.usadas, chave(a.q)] } };
    }
    if (jogador !== e.vez) return recusar('Não é a sua vez.');
    if (a?.tipo === 'categoria') {
      if (e.categoria) return recusar('A categoria já foi escolhida.');
      if (!(CATEGORIAS as readonly string[]).includes(a.c)) return recusar('Categoria inválida.');
      return { estado: { ...e, categoria: a.c } };
    }
    if (!e.pergunta) return recusar('Espere a pergunta.');
    if (a?.tipo === 'responder') {
      if (!e.pergunta.opcoes.includes(a.opcao)) return recusar('Resposta inválida.');
      const pontos = e.pontos.slice();
      pontos[jogador] += a.opcao === e.pergunta.r ? PONTOS_QUIZ.acerto : PONTOS_QUIZ.erro;
      return { estado: fecharTurno(e, jogador, a.opcao, pontos) };
    }
    if (a?.tipo === 'passar') {
      const passaram = [...e.passaram, jogador];
      const prox = proximo(e, jogador);
      // Deu a volta: ninguém respondeu.
      if (prox === e.dono || passaram.length >= ativos(e).length) return { estado: fecharTurno({ ...e, passaram }, null, null) };
      return { estado: { ...e, passaram, vez: prox } };
    }
    return recusar('Ação inválida.');
  },
  /** A resposta certa só aparece depois que a pergunta é resolvida. */
  visao: (e) => (e.pergunta ? { ...e, pergunta: { ...e.pergunta, r: '' } } : e),
  vez: (e) => (e.fim ? [] : [e.vez]),
  fim(e) {
    if (!e.fim) return null;
    const lista = ativos(e);
    const max = Math.max(...lista.map((i) => e.pontos[i]));
    const vencedores = lista.filter((i) => e.pontos[i] === max);
    return { vencedores, empate: vencedores.length > 1, motivo: `${max} ${Math.abs(max) === 1 ? 'ponto' : 'pontos'}` };
  },
  retirar(e, assento) {
    const n = { ...e, saiu: [...e.saiu, assento] };
    if (!ativos(n).length) return { ...n, fim: true };
    if (e.vez !== assento) return n;
    // Era a vez dele: sem pergunta, o turno passa; com pergunta, conta como passe.
    if (!e.pergunta) {
      const dono = proximo(n, e.dono);
      return { ...n, dono, vez: dono, categoria: null, rodada: dono <= e.dono ? e.rodada + 1 : e.rodada, fim: (dono <= e.dono ? e.rodada + 1 : e.rodada) >= e.rodadas };
    }
    const prox = proximo(n, assento);
    if (prox === e.dono && e.dono !== assento) return { ...n, vez: prox };
    return fecharTurno({ ...n, passaram: [...e.passaram, assento] }, null, null);
  },
  automatica(e, recursos) {
    if (e.fim || !e.categoria || e.pergunta) return null;
    const todas = recursos as Pergunta[] | undefined;
    if (!todas?.length) return null;
    const a = criarAleatorio(`${e.semente}:quiz:${e.usadas.length}:${e.rodada}:${e.dono}`);
    return { tipo: 'pergunta', q: sortearPergunta(todas, e.categoria, e.usadas, a) };
  },
  jogadasValidas(e, jogador) {
    if (e.fim || jogador !== e.vez) return [];
    if (!e.categoria) return CATEGORIAS.map((c) => ({ tipo: 'categoria' as const, c }));
    if (!e.pergunta) return [];
    return [...e.pergunta.opcoes.map((opcao) => ({ tipo: 'responder' as const, opcao })), { tipo: 'passar' as const }];
  },
};
