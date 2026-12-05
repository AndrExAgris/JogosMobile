/**
 * Artes das cartas (as mesmas do Assistente de Tabuleiro): baralho padrão (CC0, AustinGabriel)
 * e espanhol de 40 cartas (CC BY-SA 3.0, gjenkins20). Licenças em assets/cartas/*\/LICENCA.txt.
 */
const padrao = import.meta.glob('../../assets/cartas/padrao/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const espanhol = import.meta.glob('../../assets/cartas/espanhol/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const pegar = (tabela: Record<string, string>, nome: string) => tabela[Object.keys(tabela).find((k) => k.endsWith(`/${nome}.webp`)) ?? ''] ?? '';
const dois = (v: number) => String(v).padStart(2, '0');

/** Naipes do baralho francês no núcleo: 0 ♠, 1 ♥, 2 ♦, 3 ♣. */
const NAIPES_PADRAO = ['espadas', 'copas', 'ouros', 'paus'];
/** Naipes do baralho espanhol: 0 ouros, 1 copas, 2 espadas, 3 paus (bastos). */
const NAIPES_ESPANHOL = ['oros', 'copas', 'espadas', 'bastos'];

export const artePadrao = (naipe: number, valor: number) => pegar(padrao, `${NAIPES_PADRAO[naipe]}_${dois(valor)}`);
export const versoPadrao = () => pegar(padrao, 'verso');
/** Curinga: naipe 0 preto, 1 vermelho. */
export const arteCoringa = (vermelho: boolean) => pegar(padrao, vermelho ? 'coringa_vermelho' : 'coringa_preto');
/** Valor de 1 a 7 ou 10 a 12. */
export const arteEspanhol = (naipe: number, valor: number) => pegar(espanhol, `${NAIPES_ESPANHOL[naipe]}_${dois(valor)}`);
export const versoEspanhol = () => pegar(espanhol, 'verso');
