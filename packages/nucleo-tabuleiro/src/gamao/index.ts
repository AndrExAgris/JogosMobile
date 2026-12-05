/*
 * Gamão (backgammon), regras de torneio sem o cubo de dobra. Pontos 0 a 23 vistos pelo jogador 0
 * (claras): ele anda do 23 para o 0 e a casa dele é 0 a 5; o jogador 1 (escuras) anda do 0 para o
 * 23, casa 18 a 23. `pontos[i]` > 0 são peças do jogador 0, < 0 do jogador 1.
 *
 * Regras: entrar da barra antes de tudo; não pousar onde o outro tem 2 ou mais; pousar sobre uma
 * peça sozinha do outro manda ela para a barra; tirar peças só com todas na casa (dado exato, ou
 * maior se não houver peça mais longe); usar o máximo de dados possível e, se só der para usar um,
 * o maior. Duplas valem quatro movimentos. Gamão (2 pontos): o perdedor não tirou nenhuma peça;
 * gamão duplo (3): e ainda tem peça na barra ou na casa do vencedor.
 */
import type { Aleatorio } from '@ja/contrato';

export type Jogador = 0 | 1;
export const BARRA = -1;
export const FORA = 24;
export interface Movimento { de: number; para: number; dado: number }

export interface EstadoGamao {
  pontos: number[];
  barra: [number, number];
  fora: [number, number];
  vez: Jogador;
  /** Dados que ainda faltam usar nesta vez (vazio: falta lançar). */
  dados: number[];
  /** Os dois dados lançados (para mostrar). */
  lancados: number[];
  vencedor: Jogador | null;
}

export function novoGamao(): EstadoGamao {
  const p = new Array<number>(24).fill(0);
  p[23] = 2; p[12] = 5; p[7] = 3; p[5] = 5;
  p[0] = -2; p[11] = -5; p[16] = -3; p[18] = -5;
  return { pontos: p, barra: [0, 0], fora: [0, 0], vez: 0, dados: [], lancados: [], vencedor: null };
}

/** Primeiro lançamento: cada um tira um dado (sem empate); o maior começa usando os dois números. */
export function sortearInicio(e: EstadoGamao, rnd: Aleatorio): EstadoGamao {
  let a = 0, b = 0;
  while (a === b) { a = 1 + rnd.inteiro(6); b = 1 + rnd.inteiro(6); }
  return { ...e, vez: a > b ? 0 : 1, dados: [a, b], lancados: [a, b] };
}

const meu = (j: Jogador, v: number) => (j === 0 ? v > 0 : v < 0);
const doOutro = (j: Jogador, v: number) => (j === 0 ? v < 0 : v > 0);
const qtd = (v: number) => Math.abs(v);

/** Distância que falta (pips) do jogador. */
export function pips(e: EstadoGamao, j: Jogador): number {
  let t = e.barra[j] * 25;
  e.pontos.forEach((v, i) => { if (meu(j, v)) t += qtd(v) * (j === 0 ? i + 1 : 24 - i); });
  return t;
}

function todasEmCasa(e: EstadoGamao, j: Jogador): boolean {
  if (e.barra[j]) return false;
  for (let i = 0; i < 24; i++) if (meu(j, e.pontos[i]) && (j === 0 ? i > 5 : i < 18)) return false;
  return true;
}

/** Movimentos de um dado só, a partir do estado (sem a regra do máximo de dados). */
function movimentosDoDado(e: EstadoGamao, d: number): Movimento[] {
  const j = e.vez, r: Movimento[] = [];
  const livre = (i: number) => !(doOutro(j, e.pontos[i]) && qtd(e.pontos[i]) >= 2);
  if (e.barra[j]) {
    const para = j === 0 ? 24 - d : d - 1;
    if (livre(para)) r.push({ de: BARRA, para, dado: d });
    return r;
  }
  const casa = todasEmCasa(e, j);
  for (let i = 0; i < 24; i++) {
    if (!meu(j, e.pontos[i])) continue;
    const para = j === 0 ? i - d : i + d;
    if (para >= 0 && para <= 23) { if (livre(para)) r.push({ de: i, para, dado: d }); continue; }
    if (!casa) continue;
    const exato = j === 0 ? i + 1 === d : 24 - i === d;
    // Dado maior que o necessário: só se não houver peça mais longe na casa.
    const maisLonge = j === 0 ? e.pontos.slice(i + 1, 6).some((v) => meu(j, v)) : e.pontos.slice(18, i).some((v) => meu(j, v));
    if (exato || !maisLonge) r.push({ de: i, para: FORA, dado: d });
  }
  return r;
}

/** Aplica um movimento (sem conferir), tirando o dado usado. */
export function aplicar(e: EstadoGamao, m: Movimento): EstadoGamao {
  const j = e.vez, s = j === 0 ? 1 : -1;
  const pontos = [...e.pontos], barra = [...e.barra] as [number, number], fora = [...e.fora] as [number, number];
  if (m.de === BARRA) barra[j]--; else pontos[m.de] -= s;
  if (m.para === FORA) fora[j]++;
  else {
    if (doOutro(j, pontos[m.para]) && qtd(pontos[m.para]) === 1) { pontos[m.para] = 0; barra[j === 0 ? 1 : 0]++; }
    pontos[m.para] += s;
  }
  const dados = [...e.dados];
  dados.splice(dados.indexOf(m.dado), 1);
  return { ...e, pontos, barra, fora, dados, vencedor: fora[j] === 15 ? j : e.vencedor };
}

const chave = (e: EstadoGamao) => `${e.pontos.join(',')}|${e.barra.join(',')}|${e.fora.join(',')}`;

/**
 * Todas as jogadas completas (sequências de movimentos) que usam o máximo de dados, sem
 * repetir a posição final. Com um dado só usável, fica a do maior quando der.
 */
export function jogadasCompletas(e: EstadoGamao, repetidas = false): { movs: Movimento[]; fim: EstadoGamao }[] {
  let todas: { movs: Movimento[]; fim: EstadoGamao }[] = [];
  let max = 0;
  const visitar = (x: EstadoGamao, movs: Movimento[]) => {
    const unicos = [...new Set(x.dados)];
    let algum = false;
    if (x.vencedor === null) for (const d of unicos) for (const m of movimentosDoDado(x, d)) { algum = true; visitar(aplicar(x, m), [...movs, m]); }
    if (!algum) {
      if (movs.length < max) return;
      if (movs.length > max) { max = movs.length; todas = []; }
      todas.push({ movs, fim: x });
    }
  };
  visitar(e, []);
  if (max === 0) return [];
  if (max === 1 && e.dados.length === 2 && e.dados[0] !== e.dados[1]) {
    const maior = Math.max(...e.dados);
    if (todas.some((j) => j.movs[0].dado === maior)) todas = todas.filter((j) => j.movs[0].dado === maior);
  }
  if (repetidas) return todas;
  const finais = new Map<string, { movs: Movimento[]; fim: EstadoGamao }>();
  for (const j of todas) { const k = chave(j.fim); if (!finais.has(k)) finais.set(k, j); }
  return [...finais.values()];
}

/** Movimentos permitidos agora (primeiros passos das jogadas completas). */
export function movimentosGamao(e: EstadoGamao): Movimento[] {
  if (!e.dados.length || e.vencedor !== null) return [];
  const vistos = new Set<string>();
  const r: Movimento[] = [];
  for (const j of jogadasCompletas(e, true)) {
    const m = j.movs[0], k = `${m.de}>${m.para}:${m.dado}`;
    if (!vistos.has(k)) { vistos.add(k); r.push(m); }
  }
  return r;
}

/** Lança os dados da vez (duplas viram quatro). */
export function lancarGamao(e: EstadoGamao, a: number, b: number): EstadoGamao {
  return { ...e, dados: a === b ? [a, a, a, a] : [a, b], lancados: [a, b] };
}

/** Passa a vez (quando os dados acabaram ou não há movimento). */
export function passarGamao(e: EstadoGamao): EstadoGamao {
  return { ...e, vez: e.vez === 0 ? 1 : 0, dados: [] };
}

/** Faz um movimento conferido e passa a vez sozinho quando não sobra nada para jogar. */
export function moverGamao(e: EstadoGamao, m: Movimento): EstadoGamao | null {
  const ok = movimentosGamao(e).find((x) => x.de === m.de && x.para === m.para && x.dado === m.dado);
  if (!ok) return null;
  const n = aplicar(e, ok);
  if (n.vencedor !== null) return { ...n, dados: [] };
  return movimentosGamao(n).length ? n : passarGamao(n);
}

/** Vale 1, 2 (gamão) ou 3 (gamão duplo). */
export function valorVitoria(e: EstadoGamao): number {
  if (e.vencedor === null) return 0;
  const v = e.vencedor, p = v === 0 ? 1 : 0;
  if (e.fora[p] > 0) return 1;
  const naCasaDoVencedor = e.pontos.some((x, i) => meu(p, x) && (v === 0 ? i <= 5 : i >= 18));
  return e.barra[p] > 0 || naCasaDoVencedor ? 3 : 2;
}

// --- Computador ---

/** Avaliação pelo lado de `j`: corrida, peças sozinhas expostas, pontos feitos, barra do outro. */
export function avaliar(e: EstadoGamao, j: Jogador): number {
  const o: Jogador = j === 0 ? 1 : 0;
  if (e.vencedor === j) return 10000;
  if (e.vencedor === o) return -10000;
  let v = (pips(e, o) - pips(e, j)) * 1.0 + (e.fora[j] - e.fora[o]) * 4 + (e.barra[o] - e.barra[j]) * 14;
  // Posições do outro (para saber se uma peça sozinha está ao alcance).
  const doOutroEm: number[] = [];
  e.pontos.forEach((x, i) => { if (meu(o, x)) doOutroEm.push(i); });
  const contato = j === 0 ? Math.min(...doOutroEm, 24) < Math.max(...e.pontos.map((x, i) => (meu(j, x) ? i : -1))) : true;
  for (let i = 0; i < 24; i++) {
    const x = e.pontos[i];
    if (!meu(j, x)) continue;
    const casaJ = j === 0 ? i <= 5 : i >= 18;
    if (qtd(x) >= 2) v += casaJ ? 6 : 3.5;
    else if (contato) {
      // Peça sozinha: quantas peças do outro (ou da barra dele) estão a até 12 casas atrás dela.
      let ameaca = e.barra[o] ? 2 : 0;
      for (const k of doOutroEm) { const d = j === 0 ? i - k : k - i; if (d > 0 && d <= 12) ameaca++; }
      if (ameaca) v -= 4 + ameaca * 1.5 + (casaJ ? 3 : 0);
    }
  }
  // Prima: pontos feitos seguidos.
  let seq = 0, melhor = 0;
  for (let i = 0; i < 24; i++) { if (meu(j, e.pontos[i]) && qtd(e.pontos[i]) >= 2) { seq++; melhor = Math.max(melhor, seq); } else seq = 0; }
  v += melhor * melhor * 1.2;
  return v;
}

export type NivelGamao = 'facil' | 'medio' | 'dificil';

/** Escolhe a jogada completa do computador. */
export function iaGamao(e: EstadoGamao, nivel: NivelGamao, rnd: () => number = Math.random): Movimento[] {
  const opcoes = jogadasCompletas(e);
  if (!opcoes.length) return [];
  const j = e.vez;
  if (nivel === 'facil') {
    // Metade das vezes uma jogada qualquer; na outra metade, a melhor pela avaliação.
    if (rnd() < 0.5) return opcoes[Math.floor(rnd() * opcoes.length)].movs;
  }
  const notas = opcoes.map((x) => ({ x, v: avaliar(x.fim, j) }));
  notas.sort((a, b) => b.v - a.v);
  if (nivel !== 'dificil' || notas.length === 1) return notas[0].x.movs;
  // Difícil: as 6 melhores olhando a melhor resposta do outro em cada um dos 21 lançamentos.
  const o: Jogador = j === 0 ? 1 : 0;
  let melhor = notas[0].x.movs, nota = -Infinity;
  for (const { x } of notas.slice(0, 6)) {
    if (x.fim.vencedor === j) return x.movs;
    let soma = 0, peso = 0;
    for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
      const w = a === b ? 1 : 2;
      const resp = jogadasCompletas(lancarGamao({ ...x.fim, vez: o, dados: [] }, a, b));
      let pior = resp.length ? Infinity : avaliar(x.fim, j);
      for (const r of resp) pior = Math.min(pior, avaliar(r.fim, j));
      soma += pior * w; peso += w;
    }
    if (soma / peso > nota) { nota = soma / peso; melhor = x.movs; }
  }
  return melhor;
}
