import { untrack } from 'svelte';
import { agendar } from './ia.ts';

/**
 * Jogos de pergunta: quem acertou já leu a resposta, então a próxima vem sozinha depois de uma pausa curta
 * (o botão continua ali para quem quiser ir antes). Quem errou segue no seu tempo, pelo botão.
 * `quando` fica verdadeiro enquanto o acerto está na tela; se deixar de ser (ajuda aberta, fim), cancela.
 */
export function seguirSozinho(quando: () => boolean, seguir: () => void, ms = 1100): void {
  const pronto = $derived(quando());
  $effect(() => {
    if (!pronto) return;
    return agendar(() => untrack(seguir), ms);
  });
}
