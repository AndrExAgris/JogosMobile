/*
 * Pife: dois baralhos sem curinga, 9 cartas para cada um. Na vez, compra do monte ou pega a de cima
 * do lixo, e descarta uma (não a que acabou de pegar do lixo). Bate quem, depois de descartar, fica
 * com 3 jogos de 3: trinca (mesmo valor, naipes diferentes) ou sequência (3 seguidas do mesmo naipe;
 * o Ás vale antes do 2 ou depois do Rei, sem dar a volta). Ganha a partida quem bater 3 vezes.
 */
import { criarAleatorio } from '@ja/contrato';

export interface CartaPife { n: number; v: number }
export const VITORIAS_PARTIDA = 3;
export const NA_MAO = 9;

export interface EstadoPife {
  jogadores: number;
  semente: string;
  rodada: number;
  maos: CartaPife[][];
  monte: CartaPife[];
  lixo: CartaPife[];
  vez: number;
  /** Já comprou nesta vez (falta descartar). */
  comprou: boolean;
  /** Carta pega do lixo nesta vez (não pode voltar para o lixo na mesma vez). */
  doLixo: CartaPife | null;
  placar: number[];
  /** Quem saiu da sala (fica sem jogar). */
  fora: boolean[];
  /** Quem bateu na última rodada, com os jogos (para mostrar), até a próxima jogada. */
  batida: { assento: number; jogos: CartaPife[][] } | null;
  vencedor: number | null;
}

export type AcaoPife = { tipo: 'comprar'; de: 'monte' | 'lixo' } | { tipo: 'descartar'; carta: number };

const ordenar = (m: CartaPife[]) => [...m].sort((a, b) => a.n - b.n || a.v - b.v);
const igual = (a: CartaPife, b: CartaPife) => a.n === b.n && a.v === b.v;

function distribuir(jogadores: number, semente: string, rodada: number, placar: number[], fora: boolean[], primeiro: number): EstadoPife {
  const cartas: CartaPife[] = [];
  for (let b = 0; b < 2; b++) for (let n = 0; n < 4; n++) for (let v = 1; v <= 13; v++) cartas.push({ n, v });
  const monte = criarAleatorio(`${semente}:pife:${rodada}`).embaralhar(cartas);
  const maos = Array.from({ length: jogadores }, (_, j) => (fora[j] ? [] : ordenar(monte.splice(0, NA_MAO))));
  const lixo = [monte.pop()!];
  let vez = primeiro % jogadores;
  while (fora[vez]) vez = (vez + 1) % jogadores;
  return { jogadores, semente, rodada, maos, monte, lixo, vez, comprou: false, doLixo: null, placar, fora, batida: null, vencedor: null };
}

export function novoPife(jogadores: number, semente: string): EstadoPife {
  return distribuir(jogadores, semente, 0, new Array(jogadores).fill(0), new Array(jogadores).fill(false), 0);
}

/** Três cartas formam um jogo? */
export function jogoValido(c: CartaPife[]): boolean {
  if (c.length !== 3) return false;
  if (c.every((x) => x.v === c[0].v)) return new Set(c.map((x) => x.n)).size === 3;
  if (!c.every((x) => x.n === c[0].n)) return false;
  const v = c.map((x) => x.v).sort((a, b) => a - b);
  if (v[1] === v[0] + 1 && v[2] === v[1] + 1) return true;
  // Ás depois do Rei: Q, K, A.
  return v[0] === 1 && v[1] === 12 && v[2] === 13;
}

/** Divide 9 cartas em 3 jogos, se der. */
export function tresJogos(m: CartaPife[]): CartaPife[][] | null {
  if (m.length !== 9) return null;
  const resto = (lista: CartaPife[], tirar: number[]) => lista.filter((_, i) => !tirar.includes(i));
  const tentar = (lista: CartaPife[]): CartaPife[][] | null => {
    if (!lista.length) return [];
    for (let i = 1; i < lista.length; i++) for (let k = i + 1; k < lista.length; k++) {
      const g = [lista[0], lista[i], lista[k]];
      if (!jogoValido(g)) continue;
      const r = tentar(resto(lista, [0, i, k]));
      if (r) return [g, ...r];
    }
    return null;
  };
  return tentar(m);
}

const proximo = (e: EstadoPife, j: number) => { let k = (j + 1) % e.jogadores; while (e.fora[k] && k !== j) k = (k + 1) % e.jogadores; return k; };

export function aplicarPife(e: EstadoPife, assento: number, a: AcaoPife): EstadoPife | string {
  if (e.vencedor !== null) return 'A partida acabou.';
  if (e.vez !== assento) return 'Não é a sua vez.';
  const mao = e.maos[assento];
  if (a.tipo === 'comprar') {
    if (e.comprou) return 'Você já comprou: descarte uma carta.';
    if (a.de === 'lixo') {
      if (!e.lixo.length) return 'O lixo está vazio.';
      const c = e.lixo[e.lixo.length - 1];
      return { ...e, lixo: e.lixo.slice(0, -1), maos: e.maos.map((m, j) => (j === assento ? ordenar([...m, c]) : m)), comprou: true, doLixo: c, batida: null };
    }
    let monte = e.monte, lixo = e.lixo;
    if (!monte.length) {
      // Monte acabou: o lixo (menos a de cima) é embaralhado e vira o monte.
      monte = criarAleatorio(`${e.semente}:pife:${e.rodada}:re:${lixo.length}`).embaralhar(lixo.slice(0, -1));
      lixo = lixo.slice(-1);
      if (!monte.length) return 'Não há cartas para comprar.';
    }
    const c = monte[monte.length - 1];
    return { ...e, monte: monte.slice(0, -1), lixo, maos: e.maos.map((m, j) => (j === assento ? ordenar([...m, c]) : m)), comprou: true, doLixo: null, batida: null };
  }
  if (a.tipo === 'descartar') {
    if (!e.comprou) return 'Compre primeiro (do monte ou do lixo).';
    const c = mao[a.carta];
    if (!c) return 'Carta inválida.';
    const restantes = mao.filter((_, i) => i !== a.carta);
    if (e.doLixo && igual(c, e.doLixo) && !mao.some((x, i) => i !== a.carta && igual(x, c))) return 'Não dá para devolver ao lixo a carta que acabou de pegar dele.';
    const jogos = tresJogos(restantes);
    if (jogos) {
      const placar = e.placar.map((p, j) => (j === assento ? p + 1 : p));
      if (placar[assento] >= VITORIAS_PARTIDA) return { ...e, maos: e.maos.map((m, j) => (j === assento ? restantes : m)), lixo: [...e.lixo, c], placar, batida: { assento, jogos }, vencedor: assento, comprou: false };
      const nova = distribuir(e.jogadores, e.semente, e.rodada + 1, placar, e.fora, e.rodada + 1);
      return { ...nova, batida: { assento, jogos } };
    }
    return { ...e, maos: e.maos.map((m, j) => (j === assento ? restantes : m)), lixo: [...e.lixo, c], vez: proximo(e, assento), comprou: false, doLixo: null };
  }
  return 'Ação inválida.';
}

/** Quem sai da sala: as cartas voltam para o fundo do monte; se sobra um, ele vence. */
export function retirarPife(e: EstadoPife, assento: number): EstadoPife {
  if (e.fora[assento] || e.vencedor !== null) return e;
  const fora = e.fora.map((f, j) => f || j === assento);
  const n: EstadoPife = { ...e, fora, monte: [...e.maos[assento], ...e.monte], maos: e.maos.map((m, j) => (j === assento ? [] : m)) };
  const vivos = fora.map((f, j) => (f ? -1 : j)).filter((j) => j >= 0);
  if (vivos.length === 1) return { ...n, vencedor: vivos[0] };
  if (e.vez === assento) return { ...n, vez: proximo(n, assento), comprou: false, doLixo: null };
  return n;
}

export type VisaoPife = Omit<EstadoPife, 'maos' | 'monte'> & { maos: (CartaPife[] | number)[]; monte: number };
export function visaoPife(e: EstadoPife, assento: number): VisaoPife {
  return { ...e, maos: e.maos.map((m, j) => (j === assento ? m : m.length)), monte: e.monte.length };
}

export function jogadasPife(e: EstadoPife, assento: number): AcaoPife[] {
  if (e.vencedor !== null || e.vez !== assento) return [];
  if (!e.comprou) return e.lixo.length ? [{ tipo: 'comprar', de: 'monte' }, { tipo: 'comprar', de: 'lixo' }] : [{ tipo: 'comprar', de: 'monte' }];
  return e.maos[assento].map((_, carta) => ({ tipo: 'descartar' as const, carta })).filter((a) => typeof aplicarPife(e, assento, a) !== 'string');
}

// --- Computador ---

/** Duas cartas que podem virar jogo com mais uma. */
function quase(a: CartaPife, b: CartaPife): boolean {
  if (a.v === b.v) return a.n !== b.n;
  if (a.n !== b.n) return false;
  const d = Math.abs(a.v - b.v);
  return d === 1 || d === 2 || (Math.min(a.v, b.v) === 1 && Math.max(a.v, b.v) >= 12);
}

/** Quantas cartas ainda não vistas completam o par (dois baralhos: duas de cada). */
function saidas(a: CartaPife, b: CartaPife, vistas: CartaPife[]): number {
  const precisa: CartaPife[] = [];
  if (a.v === b.v) { for (let n = 0; n < 4; n++) if (n !== a.n && n !== b.n) precisa.push({ n, v: a.v }); }
  else {
    const lo = Math.min(a.v, b.v), hi = Math.max(a.v, b.v);
    if (lo === 1 && hi >= 12) precisa.push({ n: a.n, v: hi === 13 ? 12 : 13 });
    else if (hi - lo === 2) precisa.push({ n: a.n, v: lo + 1 });
    else { if (lo > 1) precisa.push({ n: a.n, v: lo - 1 }); else precisa.push({ n: a.n, v: 13 }); if (hi < 13) precisa.push({ n: a.n, v: hi + 1 }); else precisa.push({ n: a.n, v: 1 }); }
  }
  return precisa.reduce((t, c) => t + Math.max(0, 2 - vistas.filter((x) => igual(x, c)).length), 0);
}

/**
 * Nota da mão: jogos completos valem muito, pares que quase são jogo valem um pouco. Com `vistas`
 * (cartas à mostra: lixo e a própria mão), o par vale pelo número de cartas que ainda podem vir.
 */
export function notaMao(m: CartaPife[], vistas?: CartaPife[]): number {
  const par = (a: CartaPife, b: CartaPife) => (vistas ? 3 * Math.min(1, saidas(a, b, vistas) / 3) : 3);
  const melhor = (lista: CartaPife[]): number => {
    if (lista.length < 2) return 0;
    const [x, ...resto] = lista;
    let v = melhor(resto); // x fica sozinha
    for (let i = 0; i < resto.length; i++) {
      if (quase(x, resto[i])) {
        const sem = resto.filter((_, k) => k !== i);
        v = Math.max(v, par(x, resto[i]) + melhor(sem));
        for (let k = i + 1; k < resto.length; k++) {
          if (jogoValido([x, resto[i], resto[k]])) v = Math.max(v, 10 + melhor(resto.filter((_, q) => q !== i && q !== k)));
        }
      }
    }
    return v;
  };
  return melhor(m);
}

export type NivelPife = 'facil' | 'medio' | 'dificil';

export function jogadaPife(e: EstadoPife, assento: number, nivel: NivelPife, rnd: () => number = Math.random): AcaoPife {
  const mao = e.maos[assento];
  if (!e.comprou) {
    const topo = e.lixo.at(-1);
    if (!topo) return { tipo: 'comprar', de: 'monte' };
    // Pega do lixo se a carta melhora a mão (ou se bate com ela).
    const com = [...mao, topo];
    const bate = com.some((_, i) => tresJogos(com.filter((__, k) => k !== i)));
    if (bate) return { tipo: 'comprar', de: 'lixo' };
    if (nivel === 'facil' && rnd() < 0.5) return { tipo: 'comprar', de: 'monte' };
    const melhorCom = Math.max(...com.map((_, i) => notaMao(com.filter((__, k) => k !== i))));
    return melhorCom > notaMao(mao) + 2 ? { tipo: 'comprar', de: 'lixo' } : { tipo: 'comprar', de: 'monte' };
  }
  const opcoes = jogadasPife(e, assento) as { tipo: 'descartar'; carta: number }[];
  for (const o of opcoes) if (tresJogos(mao.filter((_, i) => i !== o.carta))) return o;
  if (nivel === 'facil' && rnd() < 0.35) return opcoes[Math.floor(rnd() * opcoes.length)];
  const vistas = nivel === 'dificil' ? [...mao, ...e.lixo] : undefined;
  let melhor = opcoes[0], nota = -Infinity;
  for (const o of opcoes) {
    let v = notaMao(mao.filter((_, i) => i !== o.carta), vistas);
    v += rnd() * 0.01;
    if (v > nota) { nota = v; melhor = o; }
  }
  return melhor;
}
