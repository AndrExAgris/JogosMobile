/**
 * Guarda e devolve a rolagem da tela (o .tela-conteudo) ao sair e voltar de um jogo.
 * - A posição é guardada no toque (ou tecla) dentro da tela, que é sempre o que leva a outra tela: ao trocar
 *   de tela o conteúdo muda antes e o navegador manda uma rolagem com 0, que não pode valer.
 * - Ao voltar, o conteúdo pode ainda estar crescendo (listas que carregam depois): a posição é reaplicada
 *   a cada mudança de tamanho, por até 1,5 s ou até a pessoa mexer na tela.
 */
import { untrack } from 'svelte';
import { inicio } from './inicio.svelte.ts';
import type { Attachment } from 'svelte/attachments';

export function lembrarRolagem(chave: string): Attachment<HTMLElement> {
  return (no) => {
    const rolavel = no.closest<HTMLElement>('.tela-conteudo');
    if (!rolavel) return;
    // Sem acompanhar: gravar a posição não pode religar o anexo.
    const alvo = untrack(() => inicio.rolagem[chave] ?? 0);
    let restaurando = alvo > 0;
    const aplicar = () => { if (restaurando) rolavel.scrollTop = alvo; };
    const observador = new ResizeObserver(aplicar);
    observador.observe(no);
    requestAnimationFrame(aplicar);
    const prazo = setTimeout(() => { restaurando = false; }, 1500);
    const guardar = () => {
      restaurando = false;
      inicio.rolagem[chave] = rolavel.scrollTop;
    };
    const eventos = ['pointerdown', 'keydown', 'wheel'] as const;
    for (const ev of eventos) rolavel.addEventListener(ev, guardar, { capture: true, passive: true });
    return () => {
      clearTimeout(prazo);
      observador.disconnect();
      for (const ev of eventos) rolavel.removeEventListener(ev, guardar, { capture: true });
    };
  };
}
