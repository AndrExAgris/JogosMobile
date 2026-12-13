/*
 * Ação `use:segurar`: tocar e segurar numa casa (ou clicar com o botão direito
 * no computador) chama `aoSegurar`. O clique que viria depois do toque longo é
 * engolido, para o toque simples continuar avançando o estado normalmente.
 */
import { vibrar } from './partida.ts';

export const TEMPO_SEGURAR = 420;
const FOLGA = 10; // px que o dedo pode andar sem cancelar

export function segurar(no: HTMLElement, aoSegurar: (() => void) | null | undefined) {
  let acao = aoSegurar;
  let temporizador: ReturnType<typeof setTimeout> | null = null;
  let disparou = false;
  let x0 = 0, y0 = 0;

  const cancelar = () => {
    if (temporizador) clearTimeout(temporizador);
    temporizador = null;
  };
  const disparar = () => {
    cancelar();
    disparou = true;
    vibrar(20);
    acao?.();
  };
  const baixo = (e: PointerEvent) => {
    if (!acao || (e.pointerType === 'mouse' && e.button !== 0)) return;
    disparou = false;
    x0 = e.clientX; y0 = e.clientY;
    cancelar();
    temporizador = setTimeout(disparar, TEMPO_SEGURAR);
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
  const menu = (e: MouseEvent) => {
    if (!acao) return;
    e.preventDefault();
    // No Android o menu de contexto chega durante o toque longo: só conta uma vez.
    if (temporizador) disparar();
    else if (!disparou) { acao(); disparou = false; }
  };

  no.addEventListener('pointerdown', baixo);
  no.addEventListener('pointermove', mover);
  no.addEventListener('pointerup', cancelar);
  no.addEventListener('pointercancel', cancelar);
  no.addEventListener('pointerleave', cancelar);
  no.addEventListener('click', clique, true);
  no.addEventListener('contextmenu', menu);
  return {
    update(nova: (() => void) | null | undefined) { acao = nova; },
    destroy() {
      cancelar();
      no.removeEventListener('pointerdown', baixo);
      no.removeEventListener('pointermove', mover);
      no.removeEventListener('pointerup', cancelar);
      no.removeEventListener('pointercancel', cancelar);
      no.removeEventListener('pointerleave', cancelar);
      no.removeEventListener('click', clique, true);
      no.removeEventListener('contextmenu', menu);
    },
  };
}

/**
 * Toque bem longo (2 s) num cartão de jogo abre as estatísticas dele (pedido de 13/12/2026: tempo
 * longo o bastante para não abrir sem querer). Diferente do `segurar`, ignora o menu de contexto
 * que o Android manda por volta de 0,5 s, e o cartão ganha `data-segurando` enquanto o dedo está
 * nele (o CSS mostra o tempo enchendo). Rolar a lista cancela.
 */
export const TEMPO_SEGURAR_LONGO = 2000;

export function segurarLongo(no: HTMLElement, aoSegurar: (() => void) | null | undefined) {
  let acao = aoSegurar;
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
  return {
    update(nova: (() => void) | null | undefined) { acao = nova; },
    destroy() { cancelar(); for (const [n, f, c] of eventos) no.removeEventListener(n, f, c); },
  };
}
