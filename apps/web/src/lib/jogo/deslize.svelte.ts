/*
 * Peças que deslizam da casa de origem à de destino nos tabuleiros em grade (24/12/2026). Antes a peça só
 * aparecia no lugar novo, e o lance do computador passava despercebido.
 *
 * Compara as casas antes e depois: cada casa que ganhou uma peça é ligada à casa que perdeu a mesma peça.
 * Serve para qualquer jogo de mover peças, com desfazer, roque e promoção, sem o jogo informar o lance.
 */
import type { Attachment } from 'svelte/attachments';

export interface Movimento { de: number; para: number }

/** Quais peças andaram entre dois tabuleiros. `lado` diz de quem é a peça (promoção: outra peça, mesmo lado). */
export function movimentos<P>(antes: readonly P[], depois: readonly P[], lado: (p: P) => unknown): Movimento[] {
  if (antes.length !== depois.length) return [];
  const sairam: number[] = [], chegaram: number[] = [];
  for (let i = 0; i < antes.length; i++) {
    if (antes[i] === depois[i]) continue;
    if (antes[i]) sairam.push(i);
    if (depois[i]) chegaram.push(i);
  }
  const res: Movimento[] = [];
  const ligar = (igual: (a: P, b: P) => boolean) => {
    for (const para of chegaram.slice()) {
      const k = sairam.findIndex((de) => de !== para && igual(antes[de], depois[para]));
      if (k < 0) continue;
      res.push({ de: sairam[k], para });
      sairam.splice(k, 1);
      chegaram.splice(chegaram.indexOf(para), 1);
    }
  };
  ligar((a, b) => a === b);
  ligar((a, b) => lado(a) === lado(b));
  return res;
}

interface Opcoes<P> {
  casas: () => readonly P[] | undefined;
  lado: (p: P) => unknown;
  /** Posição na tela da casa i (tabuleiro girado). */
  posicao?: (i: number) => number;
  /** Tabuleiro em SVG: elemento da peça na casa i e onde fica cada casa, nas unidades do desenho. */
  svg?: { peca: (raiz: Element, i: number) => Element | null | undefined; ponto: (i: number) => readonly [number, number] };
  /** Lance feito arrastando: a peça já está no lugar, não desliza de novo. */
  parado?: () => boolean;
}

/** Chamar no início do componente; o anexo vai na grade, cujos filhos são as casas, com a peça como 1º filho. */
export function deslizarPecas<P>(o: Opcoes<P>): Attachment<Element> {
  let grade: Element | null = null;
  let antes: readonly P[] | null = null;
  $effect(() => {
    const agora = o.casas()?.slice() ?? null;
    const anterior = antes;
    antes = agora;
    if (!grade || !anterior || !agora) return;
    const m = document.documentElement.dataset.movimento;
    if (m === 'nenhum' || m === 'reduzido') return;
    const pos = o.posicao ?? ((i: number) => i);
    const lista = movimentos(anterior, agora, o.lado);
    // Muitas de uma vez é partida nova ou outro tabuleiro, não um lance.
    if (lista.length > 2 || o.parado?.()) return;
    for (const { de, para } of lista) {
      if (o.svg) {
        const [xa, ya] = o.svg.ponto(de), [xb, yb] = o.svg.ponto(para);
        o.svg.peca(grade, para)?.animate([{ transform: `translate(${xa - xb}px, ${ya - yb}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.25,.8,.3,1)' });
        continue;
      }
      const a = grade.children[pos(de)], b = grade.children[pos(para)];
      const peca = b?.firstElementChild as HTMLElement | null;
      if (!a || !peca) continue;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      peca.animate([{ transform: `translate(${ra.left - rb.left}px, ${ra.top - rb.top}px)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.25,.8,.3,1)' });
      (b as HTMLElement).animate([{ zIndex: 3 }, { zIndex: 3 }], { duration: 200 });
    }
  });
  return (no) => { grade = no; return () => { grade = null; }; };
}
