/*
 * Gestos comuns das grades (`{@attach gestosGrade({ ... })}` no contêiner; cada casa tem `data-i`):
 *
 * - Toque: ação principal. Fica no `onclick` de cada casa (funciona com teclado e mouse).
 * - Segurar: ação secundária (marcar, descartar). Botão direito no computador faz o mesmo.
 * - Segurar e arrastar: repete a ação secundária em cada casa por onde o dedo passa.
 *   `segurar` devolve o "modo" (por exemplo, marcar ou desmarcar), decidido pela primeira casa, e
 *   `arrastar` aplica esse modo nas outras. Com `linha`, o arrasto fica preso à linha ou à coluna
 *   em que começou a andar (bom quando o normal é terminar uma linha, como no Nonograma).
 *
 * O clique que viria depois de um toque longo é engolido, para não somar a ação principal.
 */
import { TEMPO_SEGURAR } from './segurar.ts';
import { trajeto } from './trajeto.ts';
import { vibrar } from '../sensacao.ts';
import type { Attachment } from 'svelte/attachments';

interface OpcoesGestos<M> {
  /** Ação secundária na casa. Devolve o modo para o arrasto, ou null para não arrastar. */
  segurar: (i: number) => M | null | undefined;
  /** Aplica o modo numa casa durante o arrasto (sem entrar de novo no desfazer). */
  arrastar?: (i: number, modo: M) => void;
  /** Largura da grade, para prender o arrasto à linha ou coluna. */
  largura?: number;
  linha?: boolean;
}

const FOLGA = 10;

export function gestosGrade<M>(o: OpcoesGestos<M>): Attachment<HTMLElement> {
  return (no) => {
    let temporizador: ReturnType<typeof setTimeout> | null = null;
    let x0 = 0, y0 = 0;
    /** Onde o dedo estava no evento anterior. */
    let ux = 0, uy = 0;
    let inicio = -1;
    let modo: M | null = null;
    let segurou = false;
    let feitas = new Set<number>();
    let eixo: 'linha' | 'coluna' | null = null;
    let id = -1;

    const casaEm = (x: number, y: number): number => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-i]');
      return el && no.contains(el) ? Number(el.dataset.i) : -1;
    };
    const cancelar = () => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = null;
    };
    const disparar = () => {
      cancelar();
      if (inicio < 0) return;
      segurou = true;
      vibrar(20);
      modo = o.segurar(inicio) ?? null;
      feitas = new Set([inicio]);
      eixo = null;
    };

    const baixo = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      inicio = casaEm(e.clientX, e.clientY);
      if (inicio < 0) return;
      id = e.pointerId;
      segurou = false;
      modo = null;
      x0 = ux = e.clientX; y0 = uy = e.clientY;
      cancelar();
      temporizador = setTimeout(disparar, TEMPO_SEGURAR);
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (temporizador && Math.hypot(e.clientX - x0, e.clientY - y0) > FOLGA) cancelar();
      const pontos = trajeto(ux, uy, e.clientX, e.clientY);
      ux = e.clientX; uy = e.clientY;
      if (!segurou) return;
      for (const [x, y] of pontos) passar(x, y);
    };
    const passar = (x: number, y: number) => {
      if (modo === null || !o.arrastar) return;
      let i = casaEm(x, y);
      if (i < 0 || feitas.has(i)) return;
      if (o.linha && o.largura) {
        const w = o.largura;
        if (!eixo) eixo = Math.floor(i / w) === Math.floor(inicio / w) ? 'linha' : 'coluna';
        // Fora do eixo: usa a casa da mesma linha (ou coluna) mais perto do dedo.
        i = eixo === 'linha' ? Math.floor(inicio / w) * w + (i % w) : Math.floor(i / w) * w + (inicio % w);
        if (feitas.has(i)) return;
      }
      feitas.add(i);
      o.arrastar(i, modo);
    };
    const cima = () => {
      cancelar();
      id = -1;
    };
    const clique = (e: MouseEvent) => {
      if (!segurou) return;
      segurou = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const menu = (e: MouseEvent) => {
      e.preventDefault();
      // No Android o menu de contexto chega durante o toque longo: só conta uma vez.
      if (temporizador) { disparar(); return; }
      if (segurou) return;
      const i = casaEm(e.clientX, e.clientY);
      if (i >= 0) { o.segurar(i); segurou = false; }
    };

    no.addEventListener('pointerdown', baixo);
    no.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', cima);
    window.addEventListener('pointercancel', cima);
    no.addEventListener('click', clique, true);
    no.addEventListener('contextmenu', menu);
    return () => {
      cancelar();
      no.removeEventListener('pointerdown', baixo);
      no.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', cima);
      window.removeEventListener('pointercancel', cima);
      no.removeEventListener('click', clique, true);
      no.removeEventListener('contextmenu', menu);
    };
  };
}
