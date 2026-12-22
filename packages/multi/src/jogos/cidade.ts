/*
 * Cidade Dorme (14/12/2026), só no multiplayer. Regras clássicas do Máfia (Davidoff, 1986) e do Lobisomem
 * (Plotkin, 1997), com os papéis do "Cidade Dorme" brasileiro:
 *  - Vilões (assassinos, lobisomens ou bruxas, conforme o tema) se conhecem e, de noite, escolhem uma
 *    vítima (o mais escolhido entre eles; empate: a primeira escolha). Quantos: 1 até 6 jogadores, 2 até 9,
 *    3 até 12 e 4 com 13 ou mais (cerca de um quarto da mesa, como no jogo original).
 *  - Detetive (vidente, caçador): de noite investiga um jogador e vê, só no próprio celular, se é vilão.
 *  - Anjo (protetor, curandeira): de noite protege um jogador (pode ser ele mesmo, mas não o mesmo de
 *    duas noites seguidas); se os vilões o atacarem, ninguém morre.
 *  - Cidadãos não têm poder; de noite também escolhem alguém (de quem desconfiam), para que ninguém se
 *    entregue: todos mexem no celular por uns 30 s.
 *  - De dia, a cidade discute (com relógio) e vota; o mais votado, sem empate, é eliminado.
 *  - Vencem os cidadãos quando não sobra vilão; vencem os vilões quando são tantos quanto os outros.
 * Só o host (o "condutor", que também joga) avança as fases, segurando o botão; o celular dele narra.
 * O papel de quem morre aparece se a opção "Revelar o papel" estiver ligada (padrão).
 */
import { criarAleatorio } from '@ja/contrato';
import { recusar, type JogoMulti } from '../contrato.ts';

export type PapelCidade = 'vilao' | 'detetive' | 'anjo' | 'cidadao';
export type TemaCidade = 'assassino' | 'lobisomem' | 'bruxa';
export type FaseCidade = 'papeis' | 'noite' | 'amanhecer' | 'dia' | 'votacao' | 'veredito' | 'fim';

export interface EstadoCidade {
  n: number;
  tema: TemaCidade;
  revelar: boolean;
  /** Minutos de discussão de dia. */
  minutos: number;
  papeis: PapelCidade[];
  vivos: boolean[];
  /** Assento que conduz (o host). */
  condutor: number;
  fase: FaseCidade;
  /** Noite atual (1, 2...). */
  noite: number;
  /** Escolha de cada um nesta noite (assento), ou null. */
  escolhas: (number | null)[];
  /** Quem o anjo protegeu na noite anterior (não pode repetir). */
  protegidoAntes: number | null;
  /** Investigações do detetive: [noite, alvo, é vilão]. */
  investigacoes: [number, number, boolean][];
  /** Votos do dia (assento, -1 = ninguém), ou null. */
  votos: (number | null)[];
  /** Resultado da última noite e do último dia. */
  ultimaNoite: { morto: number | null; salvo: boolean; investigou: boolean } | null;
  ultimoDia: { eliminado: number | null; votos: (number | null)[] } | null;
  vencedor: 'cidade' | 'viloes' | null;
  saiu: number[];
}

export type AcaoCidade = { tipo: 'avancar' } | { tipo: 'escolher'; em: number } | { tipo: 'votar'; em: number };

/** O que cada um vê: o próprio papel, os parceiros (se for vilão) e o que é público. */
export interface VisaoCidade extends Omit<EstadoCidade, 'papeis' | 'escolhas' | 'investigacoes' | 'votos' | 'protegidoAntes'> {
  meuPapel: PapelCidade | null;
  /** Papel de cada um, quando visível (vilões entre si, mortos com revelação, todos no fim). */
  papeis: (PapelCidade | null)[];
  minhaEscolha: number | null;
  /** Escolhas dos outros vilões nesta noite (só para vilões). */
  escolhasViloes: (number | null)[];
  /** Quantos vivos já escolheram (noite) ou votaram (dia). */
  feitos: number;
  meuVoto: number | null;
  investigacoes: [number, number, boolean][];
  protegidoAntes: number | null;
  /** Votos abertos depois do veredito. */
  votos: (number | null)[] | null;
}

export const NOMES_TEMA: Record<TemaCidade, { titulo: string; papeis: Record<PapelCidade, [string, string]>; cidade: string; viloes: string }> = {
  assassino: {
    titulo: 'Assassino', cidade: 'cidade', viloes: 'Os assassinos',
    papeis: { vilao: ['Assassino', 'Assassinos'], detetive: ['Detetive', 'Detetives'], anjo: ['Anjo', 'Anjos'], cidadao: ['Cidadão', 'Cidadãos'] },
  },
  lobisomem: {
    titulo: 'Lobisomem', cidade: 'vila', viloes: 'Os lobisomens',
    papeis: { vilao: ['Lobisomem', 'Lobisomens'], detetive: ['Vidente', 'Videntes'], anjo: ['Protetor', 'Protetores'], cidadao: ['Aldeão', 'Aldeões'] },
  },
  bruxa: {
    titulo: 'Bruxa', cidade: 'vila', viloes: 'As bruxas',
    papeis: { vilao: ['Bruxa', 'Bruxas'], detetive: ['Caçador', 'Caçadores'], anjo: ['Curandeira', 'Curandeiras'], cidadao: ['Aldeão', 'Aldeões'] },
  },
};

export const quantosViloes = (n: number) => (n <= 6 ? 1 : n <= 9 ? 2 : n <= 12 ? 3 : 4);
const ativo = (e: EstadoCidade, i: number) => e.vivos[i] && !e.saiu.includes(i);
export const vivosDe = (e: Pick<EstadoCidade, 'n' | 'vivos' | 'saiu'>) => Array.from({ length: e.n }, (_, i) => i).filter((i) => e.vivos[i] && !e.saiu.includes(i));

function vencedor(e: EstadoCidade): EstadoCidade['vencedor'] {
  const vivos = vivosDe(e);
  const viloes = vivos.filter((i) => e.papeis[i] === 'vilao').length;
  if (!viloes) return 'cidade';
  if (viloes >= vivos.length - viloes) return 'viloes';
  return null;
}

/** Alvo dos vilões: o mais escolhido; empate, o primeiro vilão (pela ordem dos assentos) que escolheu um dos empatados. */
function alvoDosViloes(e: EstadoCidade): number | null {
  const viloes = vivosDe(e).filter((i) => e.papeis[i] === 'vilao');
  const conta = new Map<number, number>();
  for (const v of viloes) { const x = e.escolhas[v]; if (x !== null && x !== undefined) conta.set(x, (conta.get(x) ?? 0) + 1); }
  if (!conta.size) return null;
  const max = Math.max(...conta.values());
  for (const v of viloes) { const x = e.escolhas[v]; if (x !== null && conta.get(x) === max) return x; }
  return null;
}

function fecharNoite(e: EstadoCidade): EstadoCidade {
  const alvo = alvoDosViloes(e);
  const anjo = vivosDe(e).find((i) => e.papeis[i] === 'anjo');
  const protegido = anjo !== undefined ? e.escolhas[anjo] : null;
  const detetive = vivosDe(e).find((i) => e.papeis[i] === 'detetive');
  const investigou = detetive !== undefined && e.escolhas[detetive] !== null;
  const salvo = alvo !== null && alvo === protegido;
  const morto = alvo !== null && !salvo && ativo(e, alvo) ? alvo : null;
  const vivos = e.vivos.slice();
  if (morto !== null) vivos[morto] = false;
  const n: EstadoCidade = { ...e, vivos, fase: 'amanhecer', protegidoAntes: protegido ?? null, ultimaNoite: { morto, salvo, investigou } };
  const v = vencedor(n);
  return v ? { ...n, vencedor: v } : n;
}

function apurar(e: EstadoCidade): EstadoCidade {
  const conta = new Map<number, number>();
  for (const i of vivosDe(e)) { const x = e.votos[i]; if (x !== null && x !== undefined && x >= 0) conta.set(x, (conta.get(x) ?? 0) + 1); }
  const max = Math.max(0, ...conta.values());
  const topo = [...conta].filter(([, k]) => k === max).map(([a]) => a);
  const eliminado = max > 0 && topo.length === 1 ? topo[0] : null;
  const vivos = e.vivos.slice();
  if (eliminado !== null) vivos[eliminado] = false;
  const n: EstadoCidade = { ...e, vivos, fase: 'veredito', ultimoDia: { eliminado, votos: e.votos.slice() } };
  const v = vencedor(n);
  return v ? { ...n, vencedor: v } : n;
}

const comecarNoite = (e: EstadoCidade): EstadoCidade => ({ ...e, fase: 'noite', noite: e.noite + 1, escolhas: Array(e.n).fill(null) });

/** Quem pode ser escolhido de noite por esse assento. */
export function alvosNoite(e: Pick<EstadoCidade, 'n' | 'vivos' | 'saiu' | 'papeis' | 'protegidoAntes'>, j: number, papel: PapelCidade | null): number[] {
  const vivos = vivosDe(e);
  if (papel === 'vilao') return vivos.filter((i) => e.papeis[i] !== 'vilao');
  if (papel === 'anjo') return vivos.filter((i) => i !== e.protegidoAntes);
  return vivos.filter((i) => i !== j);
}

export const cidadeMulti: JogoMulti<EstadoCidade, AcaoCidade, { tema: string; minutos: string; revelar: string }, VisaoCidade> = {
  id: 'cidade-dorme',
  nome: 'Cidade Dorme',
  versao: 1,
  min: 5,
  max: 16,
  turno: 'simultaneo',
  oculto: true,
  opcoes: [
    { id: 'tema', titulo: 'Tema', valores: [{ id: 'assassino', titulo: 'Assassino' }, { id: 'lobisomem', titulo: 'Lobisomem' }, { id: 'bruxa', titulo: 'Bruxa' }] },
    { id: 'minutos', titulo: 'Discussão de dia', valores: [{ id: '2', titulo: '2 min' }, { id: '3', titulo: '3 min' }, { id: '5', titulo: '5 min' }] },
    { id: 'revelar', titulo: 'Revelar o papel de quem sai', valores: [{ id: 'sim', titulo: 'Sim' }, { id: 'nao', titulo: 'Não' }] },
  ],
  opcoesPadrao: { tema: 'assassino', minutos: '3', revelar: 'sim' },
  setup(n, o, semente, extra) {
    const a = criarAleatorio(`${semente}:cidade`);
    const v = quantosViloes(n);
    const papeis = a.embaralhar([...Array(v).fill('vilao'), 'detetive', 'anjo', ...Array(n - v - 2).fill('cidadao')] as PapelCidade[]);
    const tema = (['assassino', 'lobisomem', 'bruxa'] as const).find((t) => t === o.tema) ?? 'assassino';
    return {
      n, tema, revelar: o.revelar !== 'nao', minutos: [2, 3, 5].includes(Number(o.minutos)) ? Number(o.minutos) : 3,
      papeis, vivos: Array(n).fill(true), condutor: extra && extra.host >= 0 ? extra.host : 0,
      fase: 'papeis', noite: 0, escolhas: Array(n).fill(null), protegidoAntes: null, investigacoes: [], votos: Array(n).fill(null),
      ultimaNoite: null, ultimoDia: null, vencedor: null, saiu: [],
    };
  },
  aplicarAcao(e, j, a) {
    if (e.fase === 'fim') return recusar('A partida acabou.');
    if (e.saiu.includes(j)) return recusar('Você saiu desta partida.');
    if (a?.tipo === 'avancar') {
      if (j !== e.condutor) return recusar('Só o host avança as fases.');
      switch (e.fase) {
        case 'papeis': return { estado: comecarNoite(e) };
        case 'noite': return { estado: fecharNoite(e) };
        case 'amanhecer': return { estado: e.vencedor ? { ...e, fase: 'fim' } : { ...e, fase: 'dia' } };
        case 'dia': return { estado: { ...e, fase: 'votacao', votos: Array(e.n).fill(null) } };
        case 'votacao': return { estado: apurar(e) };
        case 'veredito': return { estado: e.vencedor ? { ...e, fase: 'fim' } : comecarNoite(e) };
      }
    }
    if (a?.tipo === 'escolher') {
      if (e.fase !== 'noite') return recusar('Só de noite.');
      if (!ativo(e, j)) return recusar('Você está fora do jogo.');
      if (!alvosNoite(e, j, e.papeis[j]).includes(a.em)) return recusar('Escolha outra pessoa.');
      const escolhas = e.escolhas.slice();
      escolhas[j] = a.em;
      let investigacoes = e.investigacoes;
      // O detetive vê o resultado na hora, uma investigação por noite.
      if (e.papeis[j] === 'detetive') {
        if (e.escolhas[j] !== null) return recusar('Você já investigou nesta noite.');
        investigacoes = [...investigacoes, [e.noite, a.em, e.papeis[a.em] === 'vilao']];
      }
      return { estado: { ...e, escolhas, investigacoes } };
    }
    if (a?.tipo === 'votar') {
      if (e.fase !== 'votacao') return recusar('A votação não está aberta.');
      if (!ativo(e, j)) return recusar('Você está fora do jogo.');
      if (a.em !== -1 && (a.em === j || !ativo(e, a.em))) return recusar('Voto inválido.');
      const votos = e.votos.slice();
      votos[j] = a.em;
      return { estado: { ...e, votos } };
    }
    return recusar('Ação inválida.');
  },
  visao(e, j) {
    const meu = e.papeis[j] ?? null;
    const fim = e.fase === 'fim';
    const papeis = e.papeis.map((p, i) =>
      i === j || fim || (meu === 'vilao' && p === 'vilao') || (e.revelar && (!e.vivos[i] || e.saiu.includes(i))) ? p : null);
    const viloes = meu === 'vilao';
    const fazendo = e.fase === 'noite' ? e.escolhas : e.fase === 'votacao' ? e.votos : [];
    return {
      n: e.n, tema: e.tema, revelar: e.revelar, minutos: e.minutos, vivos: e.vivos, condutor: e.condutor, fase: e.fase, noite: e.noite,
      ultimaNoite: e.ultimaNoite, ultimoDia: e.ultimoDia, vencedor: e.vencedor, saiu: e.saiu,
      meuPapel: meu, papeis,
      minhaEscolha: e.escolhas[j] ?? null,
      escolhasViloes: viloes ? e.escolhas.map((x, i) => (e.papeis[i] === 'vilao' ? x : null)) : [],
      feitos: vivosDe(e).filter((i) => fazendo[i] !== null && fazendo[i] !== undefined).length,
      meuVoto: e.votos[j] ?? null,
      investigacoes: meu === 'detetive' ? e.investigacoes : [],
      protegidoAntes: meu === 'anjo' ? e.protegidoAntes : null,
      votos: e.fase === 'veredito' || fim ? e.ultimoDia?.votos ?? null : null,
    };
  },
  vez(e) {
    if (e.fase === 'fim') return [];
    const quem = new Set<number>([e.condutor]);
    if (e.fase === 'noite') for (const i of vivosDe(e)) if (e.escolhas[i] === null) quem.add(i);
    if (e.fase === 'votacao') for (const i of vivosDe(e)) if (e.votos[i] === null) quem.add(i);
    return [...quem].filter((i) => !e.saiu.includes(i));
  },
  fim(e) {
    if (e.fase !== 'fim' || !e.vencedor) return null;
    const viloes = e.vencedor === 'viloes';
    const vencedores = Array.from({ length: e.n }, (_, i) => i).filter((i) => !e.saiu.includes(i) && (e.papeis[i] === 'vilao') === viloes);
    const t = NOMES_TEMA[e.tema];
    return { vencedores, motivo: viloes ? `${t.viloes} dominaram a ${t.cidade}` : `A ${t.cidade} venceu` };
  },
  retirar(e, assento) {
    const n: EstadoCidade = { ...e, saiu: [...e.saiu, assento] };
    // Quem conduz saiu: passa para o primeiro que ficou.
    if (assento === e.condutor) n.condutor = Array.from({ length: e.n }, (_, i) => i).find((i) => !n.saiu.includes(i)) ?? 0;
    const v = vencedor(n);
    return v ? { ...n, vencedor: v, fase: 'fim' } : n;
  },
  jogadasValidas(e, j) {
    if (e.fase === 'fim' || e.saiu.includes(j)) return [];
    const r: AcaoCidade[] = [];
    if (e.fase === 'noite' && ativo(e, j) && e.escolhas[j] === null) r.push(...alvosNoite(e, j, e.papeis[j]).map((em) => ({ tipo: 'escolher' as const, em })));
    if (e.fase === 'votacao' && ativo(e, j) && e.votos[j] === null) r.push({ tipo: 'votar', em: -1 }, ...vivosDe(e).filter((i) => i !== j).map((em) => ({ tipo: 'votar' as const, em })));
    // O condutor avança depois de fazer a própria parte.
    if (j === e.condutor && !r.length) r.push({ tipo: 'avancar' });
    return r;
  },
};
