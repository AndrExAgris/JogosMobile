/*
 * Temas do Caça-palavras: as listas do Impostor e do Quem Sou Eu (escritas para o projeto) e os
 * países (base de países, ODbL). Só entram palavras de uma palavra só; o núcleo tira os acentos.
 */
import impostor from '../../../../../data/grupo/impostor.json';
import cartas from '../../../../../data/quem-sou-eu/cartas.json';
import paises from '../../../../../data/paises/paises.json';

const NOMES: Record<string, string> = {
  animais: 'Animais', comidas: 'Comidas e bebidas', objetos: 'Objetos', lugares: 'Lugares', profissoes: 'Profissões',
  esportes: 'Esportes e brincadeiras', personagens: 'Personagens', filmes: 'Personagens', paises: 'Países',
};

let pronto: { tema: string; palavras: string[] }[] | null = null;
export function temasCaca(): { tema: string; palavras: string[] }[] {
  if (pronto) return pronto;
  const porTema = new Map<string, Set<string>>();
  const incluir = (id: string, palavra: string) => {
    const tema = NOMES[id];
    if (!tema || /[\s\-0-9]/.test(palavra.trim())) return;
    if (!porTema.has(tema)) porTema.set(tema, new Set());
    porTema.get(tema)!.add(palavra.trim());
  };
  for (const t of impostor as { id: string; pares: string[][] }[]) for (const par of t.pares) for (const p of par) incluir(t.id, p);
  for (const c of cartas as { id: string; itens: { n: string }[] }[]) for (const i of c.itens) incluir(c.id, i.n);
  for (const p of paises as { nome: string }[]) incluir('paises', p.nome);
  pronto = [...porTema].map(([tema, s]) => ({ tema, palavras: [...s] }));
  return pronto;
}
