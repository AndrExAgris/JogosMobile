/*
 * Forca: descobrir a palavra (ou o nome, com espaços e hífens) chutando letras. Acentos e cedilha
 * não contam: chutar A revela Á, Ã e Â. Seis erros enforcam.
 */
import type { Aleatorio } from '@ja/contrato';

export const MAX_ERROS = 6;

export interface EntradaForca { palavra: string; tema: string }
export interface EstadoForca {
  palavra: string;
  /** Tema mostrado como dica (null no difícil). */
  tema: string | null;
  /** Letras chutadas, sem acento, em minúsculas, na ordem. */
  tentadas: string[];
}

/** Letra base (sem acento, minúscula) de um caractere, ou null se não for letra. */
export function base(c: string): string | null {
  const b = c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  return /^[a-z]$/.test(b) ? b : null;
}

export const letras = (palavra: string) => new Set([...palavra].map(base).filter((b): b is string => !!b));

export function novaForca(palavra: string, tema: string | null, reveladas: string[] = []): EstadoForca {
  return { palavra, tema, tentadas: [...reveladas] };
}

export function chutar(e: EstadoForca, letra: string): EstadoForca {
  const b = base(letra);
  if (!b || e.tentadas.includes(b) || fim(e)) return e;
  return { ...e, tentadas: [...e.tentadas, b] };
}

export const erros = (e: EstadoForca) => { const l = letras(e.palavra); return e.tentadas.filter((t) => !l.has(t)).length; };
export const acertou = (e: EstadoForca) => [...letras(e.palavra)].every((l) => e.tentadas.includes(l));
export const fim = (e: EstadoForca): null | 'vitoria' | 'derrota' => (acertou(e) ? 'vitoria' : erros(e) >= MAX_ERROS ? 'derrota' : null);

/** Caracteres da palavra: letra escondida (null), letra à mostra ou sinal (espaço, hífen). */
export function mascara(e: EstadoForca, tudo = false): { c: string; letra: boolean; visivel: boolean }[] {
  return [...e.palavra].map((c) => {
    const b = base(c);
    return { c, letra: !!b, visivel: !b || tudo || e.tentadas.includes(b) };
  });
}

/** Aceita como palavra da forca: só letras, espaços e hífens, de 3 a 30 caracteres, com pelo menos 3 letras. */
export function palavraValida(p: string): boolean {
  const t = p.trim();
  return t.length >= 3 && t.length <= 30 && /^[\p{L}\s-]+$/u.test(t) && letras(t).size >= 2 && [...t].filter((c) => base(c)).length >= 3;
}

export type NivelForca = 'facil' | 'medio' | 'dificil';

/**
 * Sorteia a palavra do nível: fácil, até 8 letras (e a primeira letra já vem revelada); médio,
 * qualquer uma; difícil, as mais longas (7 letras ou mais), sem o tema. Evita as que saíram há pouco.
 */
export function sortearForca(banco: EntradaForca[], nivel: NivelForca, rnd: Aleatorio, recentes: string[] = []): EstadoForca {
  const nLetras = (p: string) => [...p].filter((c) => base(c)).length;
  let lista = banco.filter((x) => (nivel === 'facil' ? nLetras(x.palavra) <= 8 : nivel === 'dificil' ? nLetras(x.palavra) >= 7 : true));
  const frescas = lista.filter((x) => !recentes.includes(x.palavra));
  if (frescas.length) lista = frescas;
  const x = lista[rnd.inteiro(lista.length)];
  const primeira = base([...x.palavra].find((c) => base(c)) ?? '');
  return novaForca(x.palavra, nivel === 'dificil' ? null : x.tema, nivel === 'facil' && primeira ? [primeira] : []);
}
