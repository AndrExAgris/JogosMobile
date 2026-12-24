/*
 * Arrastar a peça até a casa, nos tabuleiros em grade que já se jogam com dois toques (24/12/2026).
 * O anexo vai na grade; cada filho é uma casa, com a peça como 1º filho. O toque simples continua igual:
 * só vira arrasto depois que o dedo anda 8 px.
 */
import type { Attachment } from 'svelte/attachments';

interface Opcoes {
  /** A pessoa pode mexer na peça desta casa (posição na tela)? */
  pode: (k: number) => boolean;
  /** Começou a arrastar: escolher a peça, para os destinos aparecerem. */
  pegar: (k: number) => void;
  soltar: (k: number) => void;
}

export function arrastarPeca(o: Opcoes): { anexo: Attachment<HTMLElement>; soltou: () => boolean } {
  let acabou = false;
  const anexo: Attachment<HTMLElement> = (grade) => {
    let a: { k: number; id: number; x: number; y: number; peca: HTMLElement; moveu: boolean } | null = null;
    const casaEm = (x: number, y: number) => {
      const r = grade.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return -1;
      return [...grade.children].findIndex((c) => { const q = c.getBoundingClientRect(); return x >= q.left && x < q.right && y >= q.top && y < q.bottom; });
    };
    const limpar = () => {
      if (!a) return;
      a.peca.style.transform = '';
      a.peca.style.pointerEvents = '';
      (grade.children[a.k] as HTMLElement).style.zIndex = '';
      a = null;
    };
    const desce = (e: PointerEvent) => {
      if (a || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const k = casaEm(e.clientX, e.clientY);
      const peca = grade.children[k]?.firstElementChild as HTMLElement | null | undefined;
      if (k < 0 || !peca || !o.pode(k)) return;
      a = { k, id: e.pointerId, x: e.clientX, y: e.clientY, peca, moveu: false };
    };
    const move = (e: PointerEvent) => {
      if (!a || e.pointerId !== a.id) return;
      const dx = e.clientX - a.x, dy = e.clientY - a.y;
      if (!a.moveu) {
        if (Math.hypot(dx, dy) < 8) return;
        a.moveu = true;
        grade.setPointerCapture(e.pointerId);
        o.pegar(a.k);
        (grade.children[a.k] as HTMLElement).style.zIndex = '4';
      }
      // Um pouco acima do dedo, para a peça não ficar escondida embaixo dele.
      a.peca.style.transform = `translate(${dx}px, ${dy - (e.pointerType === 'touch' ? 18 : 0)}px) scale(1.15)`;
    };
    const solta = (e: PointerEvent) => {
      if (!a || e.pointerId !== a.id) return;
      const { k, moveu } = a;
      limpar();
      if (!moveu) return;
      const engole = (c: Event) => { c.stopPropagation(); c.preventDefault(); };
      grade.addEventListener('click', engole, { capture: true, once: true });
      acabou = true;
      setTimeout(() => { grade.removeEventListener('click', engole, { capture: true }); acabou = false; }, 60);
      const para = casaEm(e.clientX, e.clientY);
      if (para >= 0 && para !== k) o.soltar(para);
    };
    const cancela = (e: PointerEvent) => { if (a?.id === e.pointerId) limpar(); };
    grade.style.touchAction = 'none';
    grade.addEventListener('pointerdown', desce);
    grade.addEventListener('pointermove', move);
    grade.addEventListener('pointerup', solta);
    grade.addEventListener('pointercancel', cancela);
    return () => {
      grade.removeEventListener('pointerdown', desce);
      grade.removeEventListener('pointermove', move);
      grade.removeEventListener('pointerup', solta);
      grade.removeEventListener('pointercancel', cancela);
    };
  };
  return { anexo, soltou: () => acabou };
}
