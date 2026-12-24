/*
 * Canastra (regra do Buraco): dois baralhos com os 4 curingas (108 cartas), 4 jogadores em duplas
 * (0 e 2 contra 1 e 3), 11 cartas para cada um e dois mortos de 11. Só sequências do mesmo naipe,
 * com 3 ou mais cartas e no máximo um curinga (o curinga ou um 2 fora do lugar). O Ás vale antes
 * do 2 ou depois do Rei. Na vez: compra uma do monte ou leva o lixo inteiro, baixa jogos ou junta
 * cartas aos da dupla, e descarta uma. Quem fica sem cartas pega o morto da dupla (uma vez por
 * dupla). Bate quem fica sem cartas depois de a dupla já ter pego o morto e ter uma canastra limpa.
 * Canastra: 7 ou mais cartas; limpa (sem curinga) vale 200, suja 100. Partida até 1.500 pontos.
 */
import { criarAleatorio } from '@ja/contrato';

/** Naipe 0 ♠, 1 ♥, 2 ♦, 3 ♣; curinga com v = 0 (n 0 preto, 1 vermelho). `id` único de 0 a 107. */
export interface CartaC { id: number; n: number; v: number }
interface JogoMesa { cartas: CartaC[]; suja: boolean }

export const META = 1500;
export const NA_MAO = 11;
export const BONUS_LIMPA = 200, BONUS_SUJA = 100, BONUS_BATER = 100, MULTA_MORTO = 100;

export interface ResultadoMao {
  /** Pontos de cada dupla nesta mão, com as partes para mostrar. */
  duplas: { cartas: number; canastras: number; bater: number; morto: number; mao: number; total: number }[];
  bateu: number | null;
}

export interface EstadoCanastra {
  semente: string;
  rodada: number;
  maos: CartaC[][];
  monte: CartaC[];
  lixo: CartaC[];
  mortos: CartaC[][];
  pegouMorto: [boolean, boolean];
  jogos: [JogoMesa[], JogoMesa[]];
  vez: number;
  fase: 'comprar' | 'jogar';
  placar: [number, number];
  /** Última coisa que aconteceu, para o recado da mesa. */
  ultima: { assento: number; texto: string } | null;
  /** Fim da última mão (até a primeira jogada da próxima). */
  ultimaMao: ResultadoMao | null;
  vencedor: 0 | 1 | null;
  fora: boolean[];
}

export type AcaoCanastra =
  | { tipo: 'comprar' }
  | { tipo: 'lixo' }
  | { tipo: 'baixar'; cartas: number[] }
  | { tipo: 'juntar'; jogo: number; cartas: number[] }
  | { tipo: 'descartar'; carta: number };

export const dupla = (assento: number) => assento % 2;
export const curinga = (c: CartaC) => c.v === 0 || c.v === 2;
export function pontosCarta(c: CartaC): number {
  if (c.v === 0) return 20;
  if (c.v === 1) return 15;
  if (c.v === 2) return 10;
  return c.v >= 8 ? 10 : 5;
}

const ordemMao = (a: CartaC, b: CartaC) => {
  const k = (c: CartaC) => (c.v === 0 ? 500 + c.n : c.v === 2 ? 400 + c.n : c.n * 20 + (c.v === 1 ? 14 : c.v));
  return k(a) - k(b) || a.id - b.id;
};
const ordenarMao = (m: CartaC[]) => [...m].sort(ordemMao);

/**
 * Arruma cartas numa sequência válida (na ordem, com o curinga no lugar), preferindo a limpa
 * (um 2 do naipe no lugar dele conta como natural). Devolve null se não forma sequência.
 */
export function arrumar(cartas: CartaC[]): JogoMesa | null {
  if (cartas.length < 3) return null;
  const firmes = cartas.filter((c) => !curinga(c));
  const doisList = cartas.filter((c) => c.v === 2);
  const coringas = cartas.filter((c) => c.v === 0);
  const naipes = new Set([...firmes.map((c) => c.n)]);
  if (naipes.size > 1) return null;
  // Sem carta firme, o naipe vem de um 2 que fica no lugar dele.
  const opcoesNaipe = naipes.size ? [...naipes] : [...new Set(doisList.map((c) => c.n))];
  let melhor: JogoMesa | null = null;
  for (const naipe of opcoesNaipe) {
    // Escolhas: nenhum 2 natural, ou um 2 do naipe como natural.
    const candidatos2: (CartaC | null)[] = [null, ...doisList.filter((c) => c.n === naipe).slice(0, 1)];
    for (const natural2 of candidatos2) {
      const naturais = natural2 ? [...firmes, natural2] : firmes;
      const livres = [...coringas, ...doisList.filter((c) => c !== natural2)];
      if (livres.length > 1 || !naturais.length) continue;
      for (const asAlto of [false, true]) {
        const val = (c: CartaC) => (c.v === 1 && asAlto ? 14 : c.v);
        const vs = naturais.map(val).sort((a, b) => a - b);
        if (new Set(vs).size !== vs.length) continue;
        const min = vs[0], max = vs[vs.length - 1];
        const buracos = max - min + 1 - vs.length;
        if (buracos > livres.length) continue;
        let ini = min, fim = max;
        if (buracos < livres.length) {
          // O curinga vai numa ponta.
          if (fim < (asAlto ? 14 : 13)) fim++;
          else if (ini > (asAlto ? 2 : 1)) ini--;
          else continue;
        }
        const ordem: CartaC[] = [];
        const porV = new Map(naturais.map((c) => [val(c), c]));
        for (let x = ini; x <= fim; x++) ordem.push(porV.get(x) ?? livres[0]);
        const r = { cartas: ordem, suja: livres.length > 0 };
        if (!melhor || (melhor.suja && !r.suja)) melhor = r;
      }
    }
  }
  return melhor;
}

export const canastra = (j: JogoMesa) => j.cartas.length >= 7;
export const limpa = (j: JogoMesa) => canastra(j) && !j.suja;

function distribuir(semente: string, rodada: number, placar: [number, number], fora: boolean[]): EstadoCanastra {
  const cartas: CartaC[] = [];
  let id = 0;
  for (let b = 0; b < 2; b++) {
    for (let n = 0; n < 4; n++) for (let v = 1; v <= 13; v++) cartas.push({ id: id++, n, v });
    cartas.push({ id: id++, n: 0, v: 0 }, { id: id++, n: 1, v: 0 });
  }
  const monte = criarAleatorio(`${semente}:canastra:${rodada}`).embaralhar(cartas);
  const maos = [0, 1, 2, 3].map(() => ordenarMao(monte.splice(0, NA_MAO)));
  const mortos = [monte.splice(0, NA_MAO), monte.splice(0, NA_MAO)];
  const lixo = [monte.pop()!];
  return {
    semente, rodada, maos, monte, lixo, mortos, pegouMorto: [false, false], jogos: [[], []], vez: rodada % 4, fase: 'comprar',
    placar, ultima: null, ultimaMao: null, vencedor: null, fora,
  };
}

export function novaCanastra(semente: string): EstadoCanastra {
  return distribuir(semente, 0, [0, 0], [false, false, false, false]);
}

const temLimpa = (e: EstadoCanastra, d: number) => e.jogos[d].some(limpa);
const mortoDisponivel = (e: EstadoCanastra, d: number) => !e.pegouMorto[d] && e.mortos.length > 0;

/** Pontos de uma mão encerrada. */
export function pontuarMao(e: EstadoCanastra, bateu: number | null): ResultadoMao {
  const duplas = [0, 1].map((d) => {
    const cartas = e.jogos[d].reduce((t, j) => t + j.cartas.reduce((s, c) => s + pontosCarta(c), 0), 0);
    const canastras = e.jogos[d].reduce((t, j) => t + (canastra(j) ? (j.suja ? BONUS_SUJA : BONUS_LIMPA) : 0), 0);
    const bater = bateu !== null && dupla(bateu) === d ? BONUS_BATER : 0;
    const morto = e.pegouMorto[d] ? 0 : -MULTA_MORTO;
    const mao = -[d, d + 2].reduce((t, a) => t + e.maos[a].reduce((s, c) => s + pontosCarta(c), 0), 0);
    return { cartas, canastras, bater, morto, mao, total: cartas + canastras + bater + morto + mao };
  });
  return { duplas, bateu };
}

function encerrarMao(e: EstadoCanastra, bateu: number | null): EstadoCanastra {
  const r = pontuarMao(e, bateu);
  const placar: [number, number] = [e.placar[0] + r.duplas[0].total, e.placar[1] + r.duplas[1].total];
  if (Math.max(...placar) >= META && placar[0] !== placar[1]) {
    return { ...e, placar, ultimaMao: r, vencedor: placar[0] > placar[1] ? 0 : 1 };
  }
  return { ...distribuir(e.semente, e.rodada + 1, placar, e.fora), ultimaMao: r };
}

const proximo = (e: EstadoCanastra, a: number) => (a + 1) % 4;

/** Depois de a mão ficar vazia: pega o morto (se der) ou bate. `porDescarte` encerra a vez. */
function maoVazia(e: EstadoCanastra, assento: number, porDescarte: boolean): EstadoCanastra | string {
  const d = dupla(assento);
  if (mortoDisponivel(e, d)) {
    const mortos = e.mortos.slice(0, -1);
    const morto = ordenarMao(e.mortos[e.mortos.length - 1]);
    const pegouMorto: [boolean, boolean] = [...e.pegouMorto];
    pegouMorto[d] = true;
    const n = { ...e, mortos, pegouMorto, maos: e.maos.map((m, j) => (j === assento ? morto : m)), ultima: { assento, texto: 'Pegou o morto' } };
    return porDescarte ? { ...n, vez: proximo(e, assento), fase: 'comprar' } : n;
  }
  if (e.pegouMorto[d] && temLimpa(e, d)) return encerrarMao(e, assento);
  return 'Para bater, a dupla precisa ter pego o morto e ter uma canastra limpa.';
}

/** A mão pode ficar com estas cartas depois de baixar? (Não pode travar sem poder descartar.) */
function podeFicar(e: EstadoCanastra, assento: number, resta: number, jogosDepois: JogoMesa[]): boolean {
  if (resta >= 2) return true;
  const d = dupla(assento);
  return mortoDisponivel(e, d) || (e.pegouMorto[d] && jogosDepois.some(limpa));
}

export function aplicarCanastra(e: EstadoCanastra, assento: number, a: AcaoCanastra): EstadoCanastra | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (e.vez !== assento) return 'Não é a sua vez.';
  const mao = e.maos[assento];
  const d = dupla(assento);
  const base = { ...e, ultimaMao: null };
  if (a.tipo === 'comprar' || a.tipo === 'lixo') {
    if (e.fase !== 'comprar') return 'Você já comprou.';
    if (a.tipo === 'lixo') {
      if (!e.lixo.length) return 'O lixo está vazio.';
      return { ...base, lixo: [], maos: e.maos.map((m, j) => (j === assento ? ordenarMao([...m, ...e.lixo]) : m)), fase: 'jogar', ultima: { assento, texto: e.lixo.length === 1 ? 'Pegou a carta do lixo' : `Levou o lixo (${e.lixo.length} cartas)` } };
    }
    let monte = e.monte, mortos = e.mortos;
    if (!monte.length) {
      if (!mortos.length) return encerrarMao(e, null);
      // Monte acabou: um morto que sobrou vira o monte.
      monte = mortos[mortos.length - 1];
      mortos = mortos.slice(0, -1);
    }
    const c = monte[monte.length - 1];
    return { ...base, monte: monte.slice(0, -1), mortos, maos: e.maos.map((m, j) => (j === assento ? ordenarMao([...m, c]) : m)), fase: 'jogar', ultima: { assento, texto: 'Comprou do monte' } };
  }
  if (e.fase !== 'jogar') return 'Compre primeiro (do monte ou o lixo).';
  if (a.tipo === 'baixar' || a.tipo === 'juntar') {
    const ids = new Set(a.cartas);
    if (ids.size !== a.cartas.length || !a.cartas.length) return 'Escolha as cartas.';
    const escolhidas = mao.filter((c) => ids.has(c.id));
    if (escolhidas.length !== a.cartas.length) return 'Carta que não está na mão.';
    let jogos: JogoMesa[];
    if (a.tipo === 'baixar') {
      const j = arrumar(escolhidas);
      if (!j) return escolhidas.length < 3 ? 'Um jogo precisa de pelo menos 3 cartas.' : 'Essas cartas não formam uma sequência do mesmo naipe (com no máximo um curinga).';
      jogos = [...e.jogos[d], j];
    } else {
      const atual = e.jogos[d][a.jogo];
      if (!atual) return 'Jogo inválido.';
      const j = arrumar([...atual.cartas, ...escolhidas]);
      if (!j) return 'Essas cartas não encaixam nesse jogo.';
      jogos = e.jogos[d].map((x, k) => (k === a.jogo ? j : x));
    }
    const resta = mao.filter((c) => !ids.has(c.id));
    if (!podeFicar(e, assento, resta.length, jogos)) return resta.length ? 'Fique com pelo menos 2 cartas: a última precisa ser descartada e ainda não dá para bater.' : 'Ainda não dá para bater.';
    const todos: [JogoMesa[], JogoMesa[]] = d === 0 ? [jogos, e.jogos[1]] : [e.jogos[0], jogos];
    const n: EstadoCanastra = { ...base, jogos: todos, maos: e.maos.map((m, j) => (j === assento ? resta : m)), ultima: { assento, texto: a.tipo === 'baixar' ? 'Baixou um jogo' : 'Juntou cartas a um jogo' } };
    return resta.length ? n : maoVazia(n, assento, false);
  }
  if (a.tipo === 'descartar') {
    const c = mao.find((x) => x.id === a.carta);
    if (!c) return 'Carta que não está na mão.';
    const resta = mao.filter((x) => x.id !== a.carta);
    const n: EstadoCanastra = { ...base, maos: e.maos.map((m, j) => (j === assento ? resta : m)), lixo: [...e.lixo, c], ultima: { assento, texto: 'Descartou' } };
    if (!resta.length) return maoVazia(n, assento, true);
    if (!n.monte.length && !n.mortos.length) return encerrarMao(n, null);
    return { ...n, vez: proximo(e, assento), fase: 'comprar' };
  }
  return 'Ação inválida.';
}

/** Na rede, quem sai faz a dupla perder. */
export function retirarCanastra(e: EstadoCanastra, assento: number): EstadoCanastra {
  if (e.vencedor !== null) return e;
  return { ...e, fora: e.fora.map((f, j) => f || j === assento), vencedor: dupla(assento) === 0 ? 1 : 0 };
}

export type VisaoCanastra = Omit<EstadoCanastra, 'maos' | 'monte' | 'mortos'> & { maos: (CartaC[] | number)[]; monte: number; mortos: number };
export function visaoCanastra(e: EstadoCanastra, assento: number): VisaoCanastra {
  return { ...e, maos: e.maos.map((m, j) => (j === assento ? m : m.length)), monte: e.monte.length, mortos: e.mortos.length };
}

// --- Computador ---

export type NivelCanastra = 'facil' | 'medio' | 'dificil';

/** Maiores sequências que dá para baixar só com a mão (com um curinga, se `comCuringa`). */
function novosJogos(mao: CartaC[], comCuringa: boolean): CartaC[][] {
  const r: CartaC[][] = [];
  for (let n = 0; n < 4; n++) {
    // O 2 do naipe entra como natural; os outros 2 e os curingas são os curingas.
    const firmes = mao.filter((c) => c.n === n && c.v !== 0);
    const porV = new Map<number, CartaC>();
    for (const c of firmes) { if (!porV.has(c.v)) porV.set(c.v, c); if (c.v === 1) porV.set(14, c); }
    const usados = new Set([...porV.values()].map((c) => c.id));
    const livres = mao.filter((c) => (c.v === 0 || c.v === 2) && !usados.has(c.id));
    for (let ini = 1; ini <= 14; ini++) {
      if (!porV.has(ini) || porV.has(ini - 1)) continue;
      const run: CartaC[] = [];
      let x = ini;
      while (porV.has(x) && x <= 14) { const c = porV.get(x)!; if (run.includes(c)) break; run.push(c); x++; }
      if (run.length >= 3) r.push(run);
      else if (comCuringa && livres.length && run.length === 2) {
        r.push([...run, livres[0]]);
      } else if (comCuringa && livres.length && porV.has(x + 1)) {
        // Buraco de um: ini..x-1, curinga, x+1...
        const resto: CartaC[] = [];
        let y = x + 1;
        while (porV.has(y) && y <= 14) { const c = porV.get(y)!; if (run.includes(c) || resto.includes(c)) break; resto.push(c); y++; }
        if (run.length + resto.length >= 2) r.push([...run, livres[0], ...resto]);
      }
    }
  }
  return r.filter((g) => arrumar(g));
}

/** Utilidade de manter a carta na mão (maior = guardar). */
function utilidade(c: CartaC, mao: CartaC[], meus: JogoMesa[], deles: JogoMesa[], nivel: NivelCanastra): number {
  if (curinga(c)) return 100;
  let u = 0;
  for (const x of mao) {
    if (x.id === c.id || curinga(x) || x.n !== c.n) continue;
    const d = Math.abs(x.v - c.v);
    if (d === 0) u -= 1; // repetida: uma delas sobra
    else if (d === 1) u += 4;
    else if (d === 2) u += 2;
  }
  for (const j of meus) if (arrumar([...j.cartas, c])) u += 6;
  if (nivel === 'dificil') for (const j of deles) if (arrumar([...j.cartas, c])) u += 8; // não entregar
  return u - pontosCarta(c) / 20;
}

export function jogadaCanastra(e: EstadoCanastra, assento: number, nivel: NivelCanastra, rnd: () => number = Math.random): AcaoCanastra {
  const mao = e.maos[assento];
  const d = dupla(assento);
  const meus = e.jogos[d], deles = e.jogos[1 - d];
  if (e.fase === 'comprar') {
    if (!e.lixo.length) return { tipo: 'comprar' };
    if (nivel === 'facil' && rnd() < 0.6) return e.lixo.length >= 3 && rnd() < 0.3 ? { tipo: 'lixo' } : { tipo: 'comprar' };
    const util = e.lixo.filter((c) => meus.some((j) => arrumar([...j.cartas, c])) || novosJogos([...mao, c], false).some((g) => g.includes(c))).length;
    if (util >= 1 && (e.lixo.length <= 6 || util >= 2)) {
      // Só vale se der para baixar algo já nesta vez. Sem isto, no fim da mão, todos com uma carta, a mesma carta
      // ia do lixo para a mão e de volta, de jogador em jogador, sem nunca acabar (24/12/2026).
      const depois = aplicarCanastra(e, assento, { tipo: 'lixo' });
      if (typeof depois !== 'string' && jogadaCanastra(depois, assento, nivel, rnd).tipo !== 'descartar') return { tipo: 'lixo' };
    }
    if (nivel === 'dificil' && e.lixo.length >= 5 && mao.length <= 8) return { tipo: 'lixo' };
    return { tipo: 'comprar' };
  }
  const tenta = (a: AcaoCanastra) => typeof aplicarCanastra(e, assento, a) !== 'string';
  // 1) Juntar cartas firmes aos jogos da dupla.
  for (const c of mao) {
    if (c.v === 0) continue;
    for (let k = 0; k < meus.length; k++) {
      const j = arrumar([...meus[k].cartas, c]);
      if (!j || (j.suja && !meus[k].suja)) continue;
      const a: AcaoCanastra = { tipo: 'juntar', jogo: k, cartas: [c.id] };
      if (tenta(a)) return a;
    }
  }
  // 2) Baixar sequências novas (com curinga só no médio e no difícil: mão muito cheia, já com canastra limpa ou para fechar).
  const comCuringa = nivel !== 'facil' && (mao.length >= 14 || temLimpa(e, d) || (e.pegouMorto[d] && mao.length <= 4));
  for (const g of novosJogos(mao, comCuringa).sort((a, b) => b.length - a.length)) {
    const a: AcaoCanastra = { tipo: 'baixar', cartas: g.map((c) => c.id) };
    if (tenta(a)) return a;
  }
  // 3) Curinga num jogo de 6 (vira canastra suja) ou, sem jogo melhor, para não ficar com ele no fim.
  for (const c of mao.filter(curinga)) {
    for (let k = 0; k < meus.length; k++) {
      if (meus[k].suja) continue;
      // Só suja um jogo quando a dupla já tem canastra limpa (a que é preciso para bater).
      const vira = meus[k].cartas.length === 6 && temLimpa(e, d);
      if ((vira || mao.length <= 3) && arrumar([...meus[k].cartas, c])) {
        const a: AcaoCanastra = { tipo: 'juntar', jogo: k, cartas: [c.id] };
        if (tenta(a)) return a;
      }
    }
  }
  // 4) Descartar a de menor utilidade (que dê para descartar).
  const opcoes = mao
    .map((c) => ({ c, u: utilidade(c, mao, meus, deles, nivel) + (nivel === 'facil' ? rnd() * 6 : rnd() * 0.01) }))
    .sort((a, b) => a.u - b.u);
  for (const o of opcoes) {
    const a: AcaoCanastra = { tipo: 'descartar', carta: o.c.id };
    if (tenta(a)) return a;
  }
  return { tipo: 'descartar', carta: mao[0].id };
}

export function jogadasCanastra(e: EstadoCanastra, assento: number): AcaoCanastra[] {
  if (e.vencedor !== null || e.vez !== assento) return [];
  if (e.fase === 'comprar') return e.lixo.length ? [{ tipo: 'comprar' }, { tipo: 'lixo' }] : [{ tipo: 'comprar' }];
  return e.maos[assento].map((c) => ({ tipo: 'descartar' as const, carta: c.id })).filter((a) => typeof aplicarCanastra(e, assento, a) !== 'string');
}
