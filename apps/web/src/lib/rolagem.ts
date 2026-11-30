/** Guarda e devolve a rolagem da tela (o .tela-conteudo) ao sair e voltar de um jogo. */
import { inicio } from './inicio.svelte.ts';

export function lembrarRolagem(no: HTMLElement, chave: string) {
  const rolavel = no.closest<HTMLElement>('.tela-conteudo');
  if (rolavel) requestAnimationFrame(() => { rolavel.scrollTop = inicio.rolagem[chave] ?? 0; });
  return {
    destroy() {
      if (rolavel) inicio.rolagem[chave] = rolavel.scrollTop;
    },
  };
}
