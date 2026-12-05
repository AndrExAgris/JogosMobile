/*
 * Criptograma: uma frase com cada letra trocada por um símbolo (outra letra, um número ou a letra
 * deslocada da cifra de César). Acentos e cedilha não contam: Á, Ã e A viram o mesmo símbolo. O
 * jogador escolhe um símbolo e diz que letra ele é; certo, a letra aparece em todos os lugares do
 * símbolo; errado, conta um erro (três erros acabam a partida).
 */
import type { Aleatorio } from '@ja/contrato';

export type Cifra = 'letras' | 'numeros' | 'cesar';
export const MAX_ERROS = 3;
const ALFABETO = 'abcdefghijklmnopqrstuvwxyz';

export interface Frase { texto: string; autor: string }
export interface EstadoCripto {
  texto: string;
  autor: string;
  cifra: Cifra;
  /** Símbolo de cada letra (letra base → símbolo). */
  codigo: Record<string, string>;
  /** Letras já descobertas (ou dadas no começo). */
  descobertas: string[];
  erros: number;
}

export function base(c: string): string | null {
  const b = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return /^[a-z]$/.test(b) ? b : null;
}
export const letrasDa = (texto: string) => [...new Set([...texto].map(base).filter((b): b is string => !!b))];

/** Lê o banco: `texto|autor` por linha. */
export function lerFrases(txt: string): Frase[] {
  return txt.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [texto, autor = ''] = l.split('|'); return { texto: texto.trim(), autor: autor.trim() }; });
}

export function gerarCodigo(cifra: Cifra, rnd: Aleatorio): Record<string, string> {
  const c: Record<string, string> = {};
  const a = [...ALFABETO];
  if (cifra === 'cesar') {
    const k = 3 + rnd.inteiro(21);
    a.forEach((l, i) => (c[l] = a[(i + k) % 26]));
  } else if (cifra === 'numeros') {
    const n = rnd.embaralhar(a.map((_, i) => String(i + 1)));
    a.forEach((l, i) => (c[l] = n[i]));
  } else {
    // Permutação sem ponto fixo: nenhuma letra vira ela mesma.
    let p: string[];
    do p = rnd.embaralhar([...a]); while (p.some((x, i) => x === a[i]));
    a.forEach((l, i) => (c[l] = p[i]));
  }
  return c;
}

export type NivelCripto = 'facil' | 'medio' | 'dificil';
/**
 * Fácil: frases curtas e cerca de 40% das letras já reveladas. Médio: frases médias, 2 letras.
 * Difícil: frases longas (mais pistas de padrão) e nenhuma letra revelada.
 */
export function novoCripto(frases: Frase[], nivel: NivelCripto, cifra: Cifra, rnd: Aleatorio, recentes: string[] = []): EstadoCripto {
  const tam = (f: Frase) => [...f.texto].filter((c) => base(c)).length;
  let lista = frases.filter((f) => (nivel === 'facil' ? tam(f) <= 30 : nivel === 'medio' ? tam(f) >= 18 && tam(f) <= 50 : tam(f) >= 30));
  const frescas = lista.filter((f) => !recentes.includes(f.texto));
  if (frescas.length) lista = frescas;
  const f = lista[rnd.inteiro(lista.length)];
  const letras = rnd.embaralhar(letrasDa(f.texto));
  const n = nivel === 'facil' ? Math.round(letras.length * 0.4) : nivel === 'medio' ? 2 : 0;
  return { texto: f.texto, autor: f.autor, cifra, codigo: gerarCodigo(cifra, rnd), descobertas: letras.slice(0, n), erros: 0 };
}

/** Letra que o símbolo representa. */
export const letraDoSimbolo = (e: EstadoCripto, simbolo: string) => Object.keys(e.codigo).find((l) => e.codigo[l] === simbolo) ?? null;

/** Diz que o símbolo é a letra. Devolve o estado novo e se acertou. */
export function palpite(e: EstadoCripto, simbolo: string, letra: string): { estado: EstadoCripto; certo: boolean } {
  const certa = letraDoSimbolo(e, simbolo);
  const l = base(letra);
  if (!certa || !l || e.descobertas.includes(certa) || resultado(e)) return { estado: e, certo: false };
  if (l === certa) return { estado: { ...e, descobertas: [...e.descobertas, l] }, certo: true };
  return { estado: { ...e, erros: e.erros + 1 }, certo: false };
}

export const resolvido = (e: EstadoCripto) => letrasDa(e.texto).every((l) => e.descobertas.includes(l));
export const resultado = (e: EstadoCripto): null | 'vitoria' | 'derrota' => (resolvido(e) ? 'vitoria' : e.erros >= MAX_ERROS ? 'derrota' : null);
