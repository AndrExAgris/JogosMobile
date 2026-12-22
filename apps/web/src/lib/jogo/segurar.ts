/*
 * Anexo `{@attach segurar({ toque, segurar })}`: tocar chama `toque`; tocar e segurar (ou clicar com o botão direito no computador)
 * chama `segurar`. O gesto é tolerante (pedido de 22/12/2026, a Charada às vezes perdia o segurar):
 * - o dedo pode deslizar até FOLGA_SEGURAR px sem cancelar, e sair do elemento não cancela;
 * - quem já segurava há um tempo e solta por um instante (até SOLTURA ms) e volta a tocar no mesmo
 *   elemento continua o mesmo toque longo, sem contar como toque simples.
 * O toque simples é decidido aqui (o clique do navegador é engolido, menos o do teclado).
 */
import { vibrar } from '../sensacao.ts';
import type { Attachment } from 'svelte/attachments';

export const TEMPO_SEGURAR = 420;
const FOLGA = 10; // px que o dedo pode andar sem cancelar (toque bem longo e gestos de grade)
const FOLGA_SEGURAR = 28;
/** Soltada curta que não interrompe o segurar, e quanto tempo segurando antes de ela valer. */
const SOLTURA = 220;
const JA_SEGURANDO = 160;

interface AcoesToque { toque?: () => void; segurar?: () => void }

export function segurar(a: AcoesToque): Attachment<HTMLElement> {
  return (no) => {
    let longo: ReturnType<typeof setTimeout> | null = null;
    let espera: ReturnType<typeof setTimeout> | null = null;
    let inicio = 0, restante = 0, x0 = 0, y0 = 0;
    let disparou = false;
    let ativo: number | null = null;

    const limpar = () => {
      if (longo) clearTimeout(longo);
      if (espera) clearTimeout(espera);
      longo = espera = null;
    };
    const disparar = () => {
      limpar();
      disparou = true;
      ativo = null;
      vibrar(20);
      a.segurar?.();
    };
    const baixo = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (espera) {
        // Voltou a tocar logo depois de uma soltada curta: o segurar continua de onde estava.
        clearTimeout(espera);
        espera = null;
        ativo = e.pointerId;
        longo = setTimeout(disparar, restante);
        inicio = performance.now() - (TEMPO_SEGURAR - restante);
        x0 = e.clientX; y0 = e.clientY;
        return;
      }
      limpar();
      disparou = false;
      ativo = e.pointerId;
      try { no.setPointerCapture(e.pointerId); } catch { /* sem captura, segue igual */ }
      inicio = performance.now();
      x0 = e.clientX; y0 = e.clientY;
      if (a.segurar) longo = setTimeout(disparar, TEMPO_SEGURAR);
    };
    const mover = (e: PointerEvent) => {
      if (ativo !== e.pointerId) return;
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > FOLGA_SEGURAR) { limpar(); ativo = null; }
    };
    const cima = (e: PointerEvent) => {
      if (ativo !== e.pointerId) return;
      ativo = null;
      if (disparou) return;
      const tocou = () => { limpar(); a.toque?.(); };
      if (performance.now() - inicio < JA_SEGURANDO) { tocou(); return; }
      // Já estava segurando: pausa o segurar e espera um instante para ver se o dedo volta.
      if (longo) clearTimeout(longo);
      longo = null;
      restante = Math.max(0, TEMPO_SEGURAR - (performance.now() - inicio));
      espera = setTimeout(() => { espera = null; a.toque?.(); }, SOLTURA);
    };
    const cancelado = (e: PointerEvent) => {
      if (ativo !== e.pointerId) return;
      ativo = null;
      if (!espera) limpar();
    };
    const clique = (e: MouseEvent) => {
      // Clique do teclado (Enter/espaço) vira toque; o do dedo e do mouse já foi tratado.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.detail === 0) a.toque?.();
    };
    const menu = (e: MouseEvent) => {
      if (!a.segurar) return;
      e.preventDefault();
      // No Android o menu de contexto chega durante o toque longo: ele mesmo dispara.
      if (ativo !== null || espera) return;
      if (!disparou) a.segurar();
    };

    const eventos: [string, EventListener, boolean?][] = [
      ['pointerdown', baixo as EventListener], ['pointermove', mover as EventListener], ['pointerup', cima as EventListener],
      ['pointercancel', cancelado as EventListener], ['click', clique as EventListener, true], ['contextmenu', menu as EventListener],
    ];
    for (const [n, f, c] of eventos) no.addEventListener(n, f, c);
    return () => { limpar(); for (const [n, f, c] of eventos) no.removeEventListener(n, f, c); };
  };
}

/**
 * Toque longo (1,2 s; era 2 s até 22/12/2026) num cartão de jogo abre as estatísticas dele (pedido de 13/12/2026: tempo
 * longo o bastante para não abrir sem querer). Diferente do `segurar`, ignora o menu de contexto
 * que o Android manda por volta de 0,5 s, e o cartão ganha `data-segurando` enquanto o dedo está
 * nele (o CSS mostra o tempo enchendo). Rolar a lista cancela.
 */
const TEMPO_SEGURAR_LONGO = 1200;

export function segurarLongo(acao: (() => void) | null | undefined): Attachment<HTMLElement> {
  return (no) => {
    let temporizador: ReturnType<typeof setTimeout> | null = null;
    let disparou = false;
    let x0 = 0, y0 = 0;
    const cancelar = () => {
      if (temporizador) clearTimeout(temporizador);
      temporizador = null;
      no.removeAttribute('data-segurando');
    };
    const baixo = (e: PointerEvent) => {
      if (!acao || (e.pointerType === 'mouse' && e.button !== 0)) return;
      disparou = false;
      x0 = e.clientX; y0 = e.clientY;
      cancelar();
      no.setAttribute('data-segurando', '');
      temporizador = setTimeout(() => {
        cancelar();
        disparou = true;
        vibrar(30);
        acao?.();
      }, TEMPO_SEGURAR_LONGO);
    };
    const mover = (e: PointerEvent) => {
      if (temporizador && Math.hypot(e.clientX - x0, e.clientY - y0) > FOLGA) cancelar();
    };
    const clique = (e: MouseEvent) => {
      if (!disparou) return;
      disparou = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const menu = (e: MouseEvent) => { if (acao) e.preventDefault(); };
    const eventos: [string, EventListener, boolean?][] = [
      ['pointerdown', baixo as EventListener], ['pointermove', mover as EventListener], ['pointerup', cancelar], ['pointercancel', cancelar],
      ['pointerleave', cancelar], ['click', clique as EventListener, true], ['contextmenu', menu as EventListener],
    ];
    for (const [n, f, c] of eventos) no.addEventListener(n, f, c);
    return () => { cancelar(); for (const [n, f, c] of eventos) no.removeEventListener(n, f, c); };
  };
}
