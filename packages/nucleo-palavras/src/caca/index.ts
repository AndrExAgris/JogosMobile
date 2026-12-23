/*
 * Caça-palavras: palavras de um tema escondidas numa grade de letras, em linha reta. O jogador marca
 * cada uma arrastando da primeira à última letra (ou ao contrário). Toda palavra aparece uma vez só
 * na grade, em qualquer direção, para não haver uma cópia "falsa" que não conta.
 */
import type { Aleatorio } from '@ja/contrato';

export type NivelCaca = 'facil' | 'medio' | 'dificil';
type Direcao = readonly [number, number];

const DIREITA: Direcao = [0, 1], BAIXO: Direcao = [1, 0], DESCE: Direcao = [1, 1], SOBE: Direcao = [-1, 1];
const ESQUERDA: Direcao = [0, -1], CIMA: Direcao = [-1, 0];
const TODAS: Direcao[] = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

export interface NivelCacaRegras {
  lado: number;
  palavras: number;
  direcoes: readonly Direcao[];
  /** Mínimo de casas onde duas palavras se cruzam (compartilham a letra). */
  cruzamentos: number;
  /** Mínimo de palavras na diagonal. */
  diagonais: number;
  /** Mínimo de palavras de trás para a frente (para a esquerda, para cima ou na diagonal para a esquerda). */
  contrarias: number;
  /** Pedaços de palavras da lista (sem a última letra) espalhados no preenchimento, para enganar. */
  iscas: number;
}

/**
 * Fácil: direita, baixo e diagonal descendo, com cruzamentos. Médio: também de trás para a frente na
 * horizontal e na vertical e a diagonal subindo, com iscas. Difícil: as oito direções, muitos
 * cruzamentos, várias palavras ao contrário e mais iscas.
 */
export const NIVEIS_CACA: Record<NivelCaca, NivelCacaRegras> = {
  facil: { lado: 9, palavras: 7, direcoes: [DIREITA, BAIXO, DESCE], cruzamentos: 2, diagonais: 1, contrarias: 0, iscas: 0 },
  medio: { lado: 11, palavras: 10, direcoes: [DIREITA, BAIXO, DESCE, SOBE, ESQUERDA, CIMA], cruzamentos: 4, diagonais: 2, contrarias: 2, iscas: 3 },
  dificil: { lado: 12, palavras: 13, direcoes: TODAS, cruzamentos: 6, diagonais: 4, contrarias: 5, iscas: 6 },
};

const ehDiagonal = ([dl, dc]: Direcao) => dl !== 0 && dc !== 0;
/** De trás para a frente: lida da direita para a esquerda ou de baixo para cima (na vertical). */
const ehContraria = ([dl, dc]: Direcao) => dc < 0 || (dc === 0 && dl < 0);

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

/** Direção de uma palavra colocada, pelas duas primeiras casas. */
export function direcaoDe(lado: number, casas: number[]): Direcao {
  const [a, b] = casas;
  return [Math.floor(b / lado) - Math.floor(a / lado), (b % lado) - (a % lado)];
}

/** Casas compartilhadas por duas ou mais palavras. */
export function cruzamentosDe(palavras: PalavraCaca[]): number {
  const usos = new Map<number, number>();
  for (const p of palavras) for (const i of p.casas) usos.set(i, (usos.get(i) ?? 0) + 1);
  return [...usos.values()].filter((n) => n > 1).length;
}

interface Posicao { casas: number[]; dir: Direcao; cruza: number }

/** Todas as posições onde a palavra cabe, sem conflito de letra e sem deitar sobre outra palavra. */
function posicoes(grade: (string | null)[], lado: number, letras: string, direcoes: readonly Direcao[], colocadas: PalavraCaca[]): Posicao[] {
  const r: Posicao[] = [];
  const n = letras.length;
  for (const dir of direcoes) {
    const [dl, dc] = dir;
    for (let l0 = 0; l0 < lado; l0++) for (let c0 = 0; c0 < lado; c0++) {
      const lf = l0 + dl * (n - 1), cf = c0 + dc * (n - 1);
      if (lf < 0 || cf < 0 || lf >= lado || cf >= lado) continue;
      const casas: number[] = [];
      let cruza = 0, cabe = true;
      for (let k = 0; k < n && cabe; k++) {
        const i = (l0 + dl * k) * lado + c0 + dc * k;
        if (grade[i] !== null) { if (grade[i] === letras[k]) cruza++; else cabe = false; }
        casas.push(i);
      }
      // Duas palavras dividem no máximo uma casa: nada de uma deitada sobre a outra na mesma reta.
      if (!cabe || colocadas.some((q) => casas.filter((i) => q.casas.includes(i)).length > 1)) continue;
      r.push({ casas, dir, cruza });
    }
  }
  return r;
}

/**
 * Gera a grade com as palavras de um tema. Candidatas: sem letra fora de A-Z (depois de tirar os
 * acentos), com 3 letras ou mais, que cabem na grade e que não contêm outra palavra do tema (PATOS
 * traria PATO junto). As mais longas entram primeiro, preferindo cruzar com as já postas; a grade só
 * vale se cumprir os mínimos do nível (cruzamentos, diagonais, ao contrário) e se cada palavra da
 * lista aparecer exatamente uma vez, sem nenhuma outra palavra do tema escondida por acaso.
 */
export function gerarCaca(tema: string, lista: string[], nivel: NivelCaca, rnd: Aleatorio): EstadoCaca {
  const regras = NIVEIS_CACA[nivel];
  const { lado, palavras: quantas, direcoes } = regras;
  const vistas = new Set<string>();
  const todas: { texto: string; letras: string }[] = [];
  for (const texto of lista) {
    const letras = letrasDe(texto);
    if (!letras || letras.length < 3 || vistas.has(letras)) continue;
    vistas.add(letras);
    todas.push({ texto, letras });
  }
  const contem = (x: string, y: string) => x !== y && (x.includes(y) || x.includes(reverso(y)));
  const candidatas = todas.filter((p) => p.letras.length <= lado && !todas.some((q) => contem(p.letras, q.letras)));
  if (candidatas.length < quantas) throw new Error(`Tema ${tema} com poucas palavras para o nível ${nivel}`);
  const proibidas = (escolhidas: Set<string>) => todas.filter((p) => !escolhidas.has(p.letras)).map((p) => p.letras);

  for (let tentativa = 0; tentativa < 300; tentativa++) {
    const escolhidas = rnd.embaralhar([...candidatas]).slice(0, quantas)
      .sort((x, y) => y.letras.length - x.letras.length);

    const grade: (string | null)[] = new Array(lado * lado).fill(null);
    const colocadas: PalavraCaca[] = [];
    let falhou = false;
    for (const p of escolhidas) {
      const opcoes = posicoes(grade, lado, p.letras, direcoes, colocadas);
      if (opcoes.length === 0) { falhou = true; break; }
      // Prefere cruzar; sem cruzamento possível, qualquer posição.
      const cruzando = opcoes.filter((o) => o.cruza > 0);
      const lote = colocadas.length > 0 && cruzando.length > 0 && rnd.real() < 0.85 ? cruzando : opcoes;
      const { casas } = lote[rnd.inteiro(lote.length)];
      casas.forEach((i, k) => { grade[i] = p.letras[k]; });
      colocadas.push({ texto: p.texto, letras: p.letras, casas });
    }
    if (falhou) continue;
    const dirs = colocadas.map((p) => direcaoDe(lado, p.casas));
    if (cruzamentosDe(colocadas) < regras.cruzamentos || dirs.filter(ehDiagonal).length < regras.diagonais
      || dirs.filter(ehContraria).length < regras.contrarias) continue;

    // Iscas: o começo de uma palavra da lista (sem a última letra) em outro lugar, só em casas vazias.
    const base = [...grade];
    for (let k = 0, postas = 0; k < regras.iscas * 6 && postas < regras.iscas; k++) {
      const p = colocadas[rnd.inteiro(colocadas.length)];
      const pedaco = p.letras.slice(0, Math.max(2, p.letras.length - 1 - rnd.inteiro(2)));
      const livres = posicoes(base, lado, pedaco, direcoes, []).filter((o) => o.cruza === 0);
      if (livres.length === 0) continue;
      livres[rnd.inteiro(livres.length)].casas.forEach((i, j) => { base[i] = pedaco[j]; });
      postas++;
    }

    // Preenche o resto com letras do português (no Difícil, metade vinda das próprias palavras) e confere.
    const extras = proibidas(new Set(colocadas.map((p) => p.letras)));
    const daLista = colocadas.map((p) => p.letras).join('');
    const letra = () => nivel === 'dificil' && rnd.real() < 0.5 ? daLista[rnd.inteiro(daLista.length)] : FREQUENCIA[rnd.inteiro(FREQUENCIA.length)];
    for (let r = 0; r < 20; r++) {
      const final = base.map((x) => x ?? letra()).join('');
      if (colocadas.every((p) => ocorrencias(final, lado, p.letras) === 1) && extras.every((x) => ocorrencias(final, lado, x) === 0)) {
        // A lista segue a ordem alfabética, como num caça-palavras de papel.
        const ordem = [...colocadas].sort((x, y) => x.texto.localeCompare(y.texto, 'pt-BR'));
        return { lado, grade: final, tema, palavras: ordem, achadas: ordem.map(() => false) };
      }
    }
  }
  throw new Error('Não foi possível montar o caça-palavras');
}
