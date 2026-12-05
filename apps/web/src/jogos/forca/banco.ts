/*
 * Palavras da Forca, com tema: as listas do Impostor e do Quem Sou Eu (escritas para o projeto) e os
 * países mais populosos (base de países, ODbL). Sem repetição; só letras, espaços e hífens.
 */
import impostor from '../../../../../data/grupo/impostor.json';
import cartas from '../../../../../data/quem-sou-eu/cartas.json';
import paises from '../../../../../data/paises/paises.json';
import { palavraValida, type EntradaForca } from '@ja/nucleo-palavras/forca';

const TEMA: Record<string, string> = {
  animais: 'Animal', comidas: 'Comida ou bebida', objetos: 'Objeto', lugares: 'Lugar', profissoes: 'Profissão',
  esportes: 'Esporte ou brincadeira', filmes: 'Filme ou personagem', personagens: 'Filme ou personagem', famosos: 'Pessoa famosa',
};

let pronto: EntradaForca[] | null = null;
export function bancoForca(): EntradaForca[] {
  if (pronto) return pronto;
  const vistas = new Set<string>();
  const lista: EntradaForca[] = [];
  const incluir = (palavra: string, tema: string) => {
    const chave = palavra.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (!tema || vistas.has(chave) || !palavraValida(palavra)) return;
    vistas.add(chave);
    lista.push({ palavra, tema });
  };
  for (const t of impostor as { id: string; pares: [string, string][] }[]) for (const par of t.pares) for (const p of par) incluir(p, TEMA[t.id]);
  for (const c of cartas as { id: string; itens: { n: string }[] }[]) for (const i of c.itens) incluir(i.n, TEMA[c.id]);
  for (const p of paises as { nome: string; populacao: number }[]) if (p.populacao >= 8_000_000) incluir(p.nome, 'País');
  pronto = lista;
  return lista;
}
