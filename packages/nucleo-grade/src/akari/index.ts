/*
 * Akari (Light Up). Casas: LIVRE, PAREDE (sem número) ou 0 a 4 (parede numerada).
 * Uma lâmpada ilumina a própria casa e a linha e a coluna até bater numa parede.
 * Vence quando toda casa livre está iluminada, nenhuma lâmpada vê outra e as
 * paredes numeradas têm exatamente esse número de lâmpadas encostadas.
 */
import { criarAleatorio } from '@ja/contrato';

export const LIVRE = -1;
export const PAREDE = 5;

export interface QuebraAkari {
  largura: number;
  altura: number;
  casas: number[];
}

const vizinhos4 = (w: number, h: number, i: number) => {
  const x = i % w, y = Math.floor(i / w);
  const r: number[] = [];
  if (x > 0) r.push(i - 1);
  if (x < w - 1) r.push(i + 1);
  if (y > 0) r.push(i - w);
  if (y < h - 1) r.push(i + w);
  return r;
};

/** Casas que uma lâmpada em `i` ilumina (inclui a própria). */
export function alcance(q: QuebraAkari, i: number): number[] {
  const { largura: w, altura: h, casas } = q;
  const r = [i];
  const x = i % w, y = Math.floor(i / w);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let nx = x + dx, ny = y + dy;
    while (nx >= 0 && ny >= 0 && nx < w && ny < h && casas[ny * w + nx] === LIVRE) {
      r.push(ny * w + nx);
      nx += dx; ny += dy;
    }
  }
  return r;
}

interface Analise {
  iluminadas: Set<number>;
  /** Lâmpadas que se veem. */
  conflitos: Set<number>;
  /**
   * Paredes numeradas que já não têm como ficar certas: lâmpadas demais ao redor, ou menos vizinhas que ainda
   * podem receber lâmpada do que as lâmpadas que faltam (iluminada, parede, borda e casa marcada sem lâmpada
   * não podem).
   */
  paredesErradas: Set<number>;
  /** Paredes numeradas com exatamente a quantidade certa de lâmpadas ao redor. */
  paredesCertas: Set<number>;
  resolvido: boolean;
}

export function analisar(q: QuebraAkari, lampadas: Set<number>, marcas: Set<number> = new Set()): Analise {
  const iluminadas = new Set<number>();
  const conflitos = new Set<number>();
  for (const l of lampadas) {
    for (const c of alcance(q, l)) {
      if (c !== l && lampadas.has(c)) { conflitos.add(c); conflitos.add(l); }
      iluminadas.add(c);
    }
  }
  const paredesErradas = new Set<number>();
  const paredesCertas = new Set<number>();
  let numerosOk = true;
  q.casas.forEach((v, i) => {
    if (v < 0 || v > 4) return;
    const viz = vizinhos4(q.largura, q.altura, i); // a borda do tabuleiro já fica de fora
    const n = viz.filter((c) => lampadas.has(c)).length;
    // Onde ainda cabe lâmpada: casa livre, apagada, sem lâmpada e sem a marca de "sem lâmpada".
    const possiveis = viz.filter((c) => q.casas[c] === LIVRE && !lampadas.has(c) && !iluminadas.has(c) && !marcas.has(c)).length;
    if (n !== v) numerosOk = false;
    if (n > v || possiveis < v - n) paredesErradas.add(i);
    else if (n === v) paredesCertas.add(i);
  });
  const livres = q.casas.filter((v) => v === LIVRE).length;
  return { iluminadas, conflitos, paredesErradas, paredesCertas, resolvido: numerosOk && conflitos.size === 0 && iluminadas.size === livres };
}

/**
 * Conta soluções até `limite`. Antes de cada tentativa, segue as deduções obrigatórias (parede completa, parede
 * que precisa de todas as vizinhas, casa que só pode ser iluminada de um lugar); só depois escolhe, começando
 * pela casa apagada com menos opções. Passou do prazo, responde `limite` (não dá para afirmar que é única).
 */
export function contarSolucoesAkari(q: QuebraAkari, limite = 2, prazo = Date.now() + 2000): number {
  const { largura: w, altura: h, casas } = q;
  const livres: number[] = [], numeradas: number[] = [];
  casas.forEach((v, i) => { if (v === LIVRE) livres.push(i); else if (v >= 0 && v <= 4) numeradas.push(i); });
  const alc: number[][] = casas.map((v, i) => (v === LIVRE ? alcance(q, i) : []));
  const viz = numeradas.map((p) => vizinhos4(w, h, p).filter((c) => casas[c] === LIVRE));
  // 0 pode receber lâmpada, 1 lâmpada, 2 não pode (iluminada por outra ou descartada).
  let estado = new Int8Array(w * h);
  let luz = new Uint8Array(w * h);
  let total = 0, passos = 0;

  const acender = (i: number) => {
    for (const c of alc[i]) { luz[c] = 1; estado[c] = 2; }
    estado[i] = 1;
  };
  /** Aplica as deduções até não sobrar nenhuma; falso quando dá contradição. */
  const deduzir = (): boolean => {
    for (let mudou = true; mudou;) {
      mudou = false;
      for (let k = 0; k < numeradas.length; k++) {
        const v = casas[numeradas[k]];
        let postas = 0, abertas = 0;
        for (const c of viz[k]) { if (estado[c] === 1) postas++; else if (estado[c] === 0) abertas++; }
        if (postas > v || postas + abertas < v) return false;
        if (!abertas) continue;
        if (postas === v) { for (const c of viz[k]) if (estado[c] === 0) estado[c] = 2; mudou = true; }
        else if (postas + abertas === v) {
          for (const c of viz[k]) if (estado[c] === 0) acender(c);
          mudou = true;
        }
      }
      for (const i of livres) {
        if (luz[i]) continue;
        let opcoes = 0, unica = -1;
        for (const c of alc[i]) if (estado[c] === 0) { unica = c; if (++opcoes > 1) break; }
        if (!opcoes) return false;
        if (opcoes === 1) { acender(unica); mudou = true; }
      }
    }
    return true;
  };
  const buscar = (): boolean => {
    if ((++passos & 63) === 0 && Date.now() > prazo) throw new Error('prazo');
    if (!deduzir()) return false;
    let melhor = -1, menos = Infinity;
    for (const i of livres) {
      if (luz[i]) continue;
      let opcoes = 0, uma = -1;
      for (const c of alc[i]) if (estado[c] === 0) { opcoes++; uma = c; }
      if (opcoes < menos) { menos = opcoes; melhor = uma; }
    }
    if (melhor < 0) return ++total >= limite; // tudo aceso e as paredes conferidas pela dedução
    const e = estado.slice(), l = luz.slice();
    acender(melhor);
    if (buscar()) return true;
    estado = e; luz = l;
    estado[melhor] = 2;
    return buscar();
  };
  try { buscar(); } catch { return limite; }
  return total;
}

export function gerarAkari(largura: number, altura: number, semente: string): QuebraAkari & { solucao: number[] } {
  const a = criarAleatorio(semente);
  for (let tentativa = 0; ; tentativa++) {
    const n = largura * altura;
    const casas = new Array<number>(n).fill(LIVRE);
    // Paredes em simetria de rotação, como nos jornais.
    const densidade = 0.18 + a.real() * 0.06;
    for (let i = 0; i < Math.ceil(n / 2); i++) if (a.real() < densidade) { casas[i] = PAREDE; casas[n - 1 - i] = PAREDE; }
    const q: QuebraAkari = { largura, altura, casas };
    // Lâmpadas: cada casa ainda apagada recebe uma, em ordem sorteada.
    const lampadas = new Set<number>();
    const acesa = new Set<number>();
    for (const i of a.embaralhar(casas.map((_, i) => i).filter((i) => casas[i] === LIVRE))) {
      if (acesa.has(i)) continue;
      lampadas.add(i);
      for (const c of alcance(q, i)) acesa.add(c);
    }
    // Todas as paredes recebem número; depois tiramos os que não fazem falta.
    for (let i = 0; i < n; i++) if (casas[i] === PAREDE) casas[i] = vizinhos4(largura, altura, i).filter((c) => lampadas.has(c)).length;
    if (contarSolucoesAkari(q) !== 1) {
      if (tentativa < 600) continue;
    }
    for (const i of a.embaralhar(casas.map((_, i) => i).filter((i) => casas[i] >= 0 && casas[i] <= 4))) {
      const v = casas[i];
      casas[i] = PAREDE;
      if (contarSolucoesAkari(q) !== 1) casas[i] = v;
    }
    return { ...q, solucao: [...lampadas] };
  }
}
