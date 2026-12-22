/** Guarda e devolve a rolagem da tela (o .tela-conteudo) ao sair e voltar de um jogo. */
import { inicio } from './inicio.svelte.ts';
import type { Attachment } from 'svelte/attachments';

export function lembrarRolagem(chave: string): Attachment<HTMLElement> {
  return (no) => {
    const rolavel = no.closest<HTMLElement>('.tela-conteudo');
    if (rolavel) requestAnimationFrame(() => { rolavel.scrollTop = inicio.rolagem[chave] ?? 0; });
    return () => {
      if (rolavel) inicio.rolagem[chave] = rolavel.scrollTop;
    };
  };
}
