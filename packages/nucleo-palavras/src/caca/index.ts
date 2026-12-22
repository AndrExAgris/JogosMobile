/*
 * Caça-palavras: palavras de um tema escondidas numa grade de letras, em linha reta. O jogador marca
 * cada uma arrastando da primeira à última letra (ou ao contrário). Toda palavra aparece uma vez só
 * na grade, em qualquer direção, para não haver uma cópia "falsa" que não conta.
 */
import type { Aleatorio } from '@ja/contrato';

export type NivelCaca = 'facil' | 'medio' | 'dificil';
type Direcao = readonly [number, number];

const DIREITA: Direcao = [0, 1], BAIXO: Direcao = [1, 0], DESCE: Direcao = [1, 1], SOBE: Direcao = [-1, 1];
const TODAS: Direcao[] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

/** Fácil: só para a direita e para baixo. Médio: mais as diagonais para a direita. Difícil: as oito direções. */
export const NIVEIS_CACA: Record<NivelCaca, { lado: number; palavras: number; direcoes: readonly Direcao[] }> = {
  facil: { lado: 8, palavras: 6, direcoes: [DIREITA, BAIXO] },
  medio: { lado: 10, palavras: 8, direcoes: [DIREITA, BAIXO, DESCE, SOBE] },
  dificil: { lado: 12, palavras: 10, direcoes: TODAS },
};

export interface PalavraCaca {
  /** Como aparece na lista, com acento. */
  texto: string;
  /** Como está na grade: maiúsculas, sem acento nem cedilha. */
  letras: string;
  /** Casas da palavra, da primeira à última letra (índice linha × lado + coluna). */
  casas: number[];
}

export interface EstadoCaca {
  lado: number;
  /** Letras da grade, linha por linha. */
  grade: string;
  tema: string;
  palavras: PalavraCaca[];
  achadas: boolean[];
}

/** Maiúsculas sem acento nem cedilha; null se sobrar algo que não é letra (espaço, hífen, número). */
export function letrasDe(palavra: string): string | null {
  const s = palavra.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  return /^[A-Z]+$/.test(s) ? s : null;
}

/** Letras de preenchimento com a frequência do português, para a grade não denunciar as palavras. */
const FREQUENCIA = 'AAAAAAAAAAAAAAEEEEEEEEEEEEOOOOOOOOOOSSSSSSSRRRRRRIIIIIIINNNNNDDDDDMMMMMUUUUTTTTCCCCLLLPPPVVGGHQBFZJXKWY';

const reverso = (s: string) => [...s].reverse().join('');

/** Quantas vezes a palavra aparece na grade, em linha reta e em qualquer direção. */
export function ocorrencias(grade: string, lado: number, letras: string): number {
  let n = 0;
  for (let l = 0; l < lado; l++) for (let c = 0; c < lado; c++) {
    if (grade[l * lado + c] !== letras[0]) continue;
    for (const [dl, dc] of TODAS) {
      let k = 1;
      for (; k < letras.length; k++) {
        const ll = l + dl * k, cc = c + dc * k;
        if (ll < 0 || cc < 0 || ll >= lado || cc >= lado || grade[ll * lado + cc] !== letras[k]) break;
      }
      if (k === letras.length) n++;
    }
  }
  // Palíndromos (como ARARA) aparecem duas vezes no mesmo lugar, uma em cada sentido.
  return letras === reverso(letras) ? n / 2 : n;
}

/**
 * Casas em linha reta de `a` até `b` (horizontal, vertical ou diagonal), ou null se não estiverem
 * na mesma linha. Com a = b, só a própria casa.
 */
export function segmento(lado: number, a: number, b: number): number[] | null {
  const la = Math.floor(a / lado), ca = a % lado, lb = Math.floor(b / lado), cb = b % lado;
  const dl = lb - la, dc = cb - ca;
  if (dl !== 0 && dc !== 0 && Math.abs(dl) !== Math.abs(dc)) return null;
  const passos = Math.max(Math.abs(dl), Math.abs(dc));
  const sl = Math.sign(dl), sc = Math.sign(dc);
  const r: number[] = [];
  for (let k = 0; k <= passos; k++) r.push((la + sl * k) * lado + ca + sc * k);
  return r;
}

/**
 * Leva o fim do arrasto para a reta mais próxima saindo de `a` (as oito direções), para o dedo não
 * precisar ser exato na diagonal.
 */
export function ajustarFim(lado: number, a: number, b: number): number {
  const la = Math.floor(a / lado), ca = a % lado, lb = Math.floor(b / lado), cb = b % lado;
  const dl = lb - la, dc = cb - ca;
  if (dl === 0 && dc === 0) return a;
  const angulo = Math.atan2(dl, dc);
  const oitavo = Math.round(angulo / (Math.PI / 4));
  const sl = Math.round(Math.sin(oitavo * Math.PI / 4)), sc = Math.round(Math.cos(oitavo * Math.PI / 4));
  let passos = sl !== 0 && sc !== 0 ? Math.round((Math.abs(dl) + Math.abs(dc)) / 2) : Math.max(Math.abs(dl), Math.abs(dc));
  // Não sai da grade.
  while (passos > 0) {
    const l = la + sl * passos, c = ca + sc * passos;
    if (l >= 0 && c >= 0 && l < lado && c < lado) return l * lado + c;
    passos--;
  }
  return a;
}

/** Marca a palavra que ocupa exatamente as casas de `a` a `b` (em qualquer sentido); null se não há. */
export function marcar(e: EstadoCaca, a: number, b: number): EstadoCaca | null {
  const seg = segmento(e.lado, a, b);
  if (!seg || seg.length < 2) return null;
  const chave = seg.join(',');
  const chaveVolta = [...seg].reverse().join(',');
  const i = e.palavras.findIndex((p, k) => !e.achadas[k] && (p.casas.join(',') === chave || p.casas.join(',') === chaveVolta));
  if (i < 0) return null;
  const achadas = [...e.achadas];
  achadas[i] = true;
  return { ...e, achadas };
}

export const venceu = (e: EstadoCaca) => e.achadas.every(Boolean);
export const quantasAchadas = (e: EstadoCaca) => e.achadas.filter(Boolean).length;

/**
 * Gera a grade com as palavras de um tema. As candidatas sem letra fora de A-Z (depois de tirar os
 * acentos), com 3 letras ou mais e que cabem na grade; nenhuma escolhida contém outra (PATO e
 * PATOS confundiriam). As mais longas entram primeiro; cruzar é permitido quando a letra bate.
 */
export function gerarCaca(tema: string, lista: string[], nivel: NivelCaca, rnd: Aleatorio): EstadoCaca {
  const { lado, palavras: quantas, direcoes } = NIVEIS_CACA[nivel];
  const vistas = new Set<string>();
  const candidatas: { texto: string; letras: string }[] = [];
  for (const texto of lista) {
    const letras = letrasDe(texto);
    if (!letras || letras.length < 3 || letras.length > lado || vistas.has(letras)) continue;
    vistas.add(letras);
    candidatas.push({ texto, letras });
  }
  if (candidatas.length < quantas) throw new Error(`Tema ${tema} com poucas palavras para o nível ${nivel}`);

  for (let tentativa = 0; tentativa < 200; tentativa++) {
    // Escolha das palavras: embaralhadas, sem uma dentro da outra.
    const escolhidas: { texto: string; letras: string }[] = [];
    for (const p of rnd.embaralhar([...candidatas])) {
      if (escolhidas.length === quantas) break;
      const conflita = escolhidas.some((q) => q.letras.includes(p.letras) || p.letras.includes(q.letras)
        || q.letras.includes(reverso(p.letras)) || p.letras.includes(reverso(q.letras)));
      if (!conflita) escolhidas.push(p);
    }
    if (escolhidas.length < quantas) continue;
    escolhidas.sort((x, y) => y.letras.length - x.letras.length);

    const grade: (string | null)[] = new Array(lado * lado).fill(null);
    const colocadas: PalavraCaca[] = [];
    let falhou = false;
    for (const p of escolhidas) {
      const n = p.letras.length;
      let posta = false;
      for (let t = 0; t < 300 && !posta; t++) {
        const [dl, dc] = direcoes[rnd.inteiro(direcoes.length)];
        const l0 = rnd.inteiro(lado), c0 = rnd.inteiro(lado);
        const lf = l0 + dl * (n - 1), cf = c0 + dc * (n - 1);
        if (lf < 0 || cf < 0 || lf >= lado || cf >= lado) continue;
        const casas: number[] = [];
        let cabe = true;
        for (let k = 0; k < n && cabe; k++) {
          const i = (l0 + dl * k) * lado + c0 + dc * k;
          if (grade[i] !== null && grade[i] !== p.letras[k]) cabe = false;
          casas.push(i);
        }
        // Não deixa uma palavra inteira em cima de outra (mesma direção, sobreposta).
        if (!cabe || colocadas.some((q) => casas.filter((i) => q.casas.includes(i)).length > 1)) continue;
        casas.forEach((i, k) => { grade[i] = p.letras[k]; });
        colocadas.push({ texto: p.texto, letras: p.letras, casas });
        posta = true;
      }
      if (!posta) { falhou = true; break; }
    }
    if (falhou) continue;

    // Preenche o resto; se alguma palavra aparecer de novo por acaso, sorteia o preenchimento de novo.
    for (let r = 0; r < 20; r++) {
      const final = grade.map((x) => x ?? FREQUENCIA[rnd.inteiro(FREQUENCIA.length)]).join('');
      if (colocadas.every((p) => ocorrencias(final, lado, p.letras) === 1)) {
        // A lista segue a ordem alfabética, como num caça-palavras de papel.
        const ordem = [...colocadas].sort((x, y) => x.texto.localeCompare(y.texto, 'pt-BR'));
        return { lado, grade: final, tema, palavras: ordem, achadas: ordem.map(() => false) };
      }
    }
  }
  throw new Error('Não foi possível montar o caça-palavras');
}
