/**
 * Preferências do app que não são do Open Design: estilo e cor dos ícones dos jogos, vibração,
 * som e favoritos. Ficam no localStorage; as visuais viram atributos na raiz (`data-ja-*`) para o CSS.
 * Som vem desligado e a vibração ligada (pedido do André, 03/12/2026: ninguém leva susto ao atualizar).
 */
import { atualizarIds } from './jogos-unidos.ts';

const CHAVE = 'ja-preferencias';

export interface Preferencias {
  /** 'escuro': o quadro do Open Design (container da família, ícone em acento); 'colorido': fundo na cor e ícone quase preto. */
  estiloIcone: 'escuro' | 'colorido';
  /** 'acento': todos na cor principal; 'categoria': cada categoria com a sua cor. */
  corIcone: 'acento' | 'categoria';
  vibrar: boolean;
  som: boolean;
  favoritos: string[];
}

const PADRAO: Preferencias = { estiloIcone: 'escuro', corIcone: 'categoria', vibrar: true, som: false, favoritos: [] };

function ler(): Preferencias {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as Partial<Preferencias> | null;
    return { ...PADRAO, ...(v ?? {}), favoritos: Array.isArray(v?.favoritos) ? atualizarIds(v.favoritos.filter((x) => typeof x === 'string')) : [] };
  } catch {
    return { ...PADRAO };
  }
}

export const pref = $state<Preferencias>(ler());

function aplicar() {
  const r = document.documentElement;
  r.dataset.jaIcone = pref.estiloIcone;
  r.dataset.jaCorIcone = pref.corIcone;
  r.dataset.odCorCategorias = pref.corIcone;
}
aplicar();

export function mudarPreferencia<K extends keyof Preferencias>(chave: K, valor: Preferencias[K]) {
  pref[chave] = valor;
  try { localStorage.setItem(CHAVE, JSON.stringify($state.snapshot(pref))); } catch { /* sem armazenamento local */ }
  aplicar();
}

/** Relê o que está guardado (depois de importar uma cópia). */
export function recarregarPreferencias() {
  Object.assign(pref, ler());
  aplicar();
}

export const favorito = (id: string) => pref.favoritos.includes(id);
export function alternarFavorito(id: string) {
  mudarPreferencia('favoritos', favorito(id) ? pref.favoritos.filter((x) => x !== id) : [...pref.favoritos, id]);
}
