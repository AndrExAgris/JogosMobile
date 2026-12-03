/**
 * Artes das peças de Mahjong (conjunto de Hong Kong de samoheen/mahjong-tiles, CC0; licença em
 * assets/mahjong/LICENCA.txt). O tipo da peça (0 a 41) segue a ordem dos arquivos: 01 a 42.
 */
const arquivos = import.meta.glob('../../assets/mahjong/*.svg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const ORDEM = Object.keys(arquivos).sort().map((k) => arquivos[k]);

export const artePeca = (tipo: number) => ORDEM[tipo] ?? '';

const NOMES_HONRA = ['Dragão branco', 'Dragão verde', 'Dragão vermelho', 'Vento leste', 'Vento sul', 'Vento oeste', 'Vento norte'];
const NAIPES = ['caracteres', 'círculos', 'bambus'];
const ESTACOES = ['Primavera', 'Verão', 'Outono', 'Inverno'];
const FLORES = ['Ameixeira', 'Orquídea', 'Crisântemo', 'Bambu'];
export function nomePeca(tipo: number): string {
  if (tipo < 7) return NOMES_HONRA[tipo];
  if (tipo < 34) return `${((tipo - 7) % 9) + 1} de ${NAIPES[Math.floor((tipo - 7) / 9)]}`;
  if (tipo < 38) return `Estação: ${ESTACOES[tipo - 34]}`;
  return `Flor: ${FLORES[tipo - 38]}`;
}
