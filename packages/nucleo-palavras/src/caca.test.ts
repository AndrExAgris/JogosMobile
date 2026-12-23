import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import impostor from '../../../data/grupo/impostor.json';
import cartas from '../../../data/quem-sou-eu/cartas.json';
import paises from '../../../data/paises/paises.json';
import { NIVEIS_CACA, ajustarFim, cruzamentosDe, direcaoDe, gerarCaca, letrasDe, marcar, ocorrencias, quantasAchadas, segmento, venceu, type NivelCaca } from './caca/index.ts';

/** Os mesmos temas do app (apps/web/src/jogos/caca/banco.ts), lidos dos bancos em data/. */
function temasReais(): { tema: string; palavras: string[] }[] {
  const ids = ['animais', 'comidas', 'objetos', 'lugares', 'profissoes', 'esportes', 'personagens', 'filmes', 'paises'];
  const por = new Map<string, Set<string>>();
  const incluir = (id: string, p: string) => {
    if (!ids.includes(id) || /[\s\-0-9]/.test(p.trim())) return;
    const t = id === 'filmes' ? 'personagens' : id;
    if (!por.has(t)) por.set(t, new Set());
    por.get(t)!.add(p.trim());
  };
  for (const t of impostor as { id: string; pares: string[][] }[]) for (const par of t.pares) for (const p of par) incluir(t.id, p);
  for (const c of cartas as { id: string; itens: { n: string }[] }[]) for (const i of c.itens) incluir(c.id, i.n);
  for (const p of paises as { nome: string }[]) incluir('paises', p.nome);
  return [...por].map(([tema, s]) => ({ tema, palavras: [...s] }));
}

const ANIMAIS = ['Tubarão', 'Baleia', 'Leão', 'Tigre', 'Cavalo', 'Zebra', 'Jacaré', 'Crocodilo', 'Coelho', 'Lebre', 'Pato', 'Ganso',
  'Galinha', 'Macaco', 'Girafa', 'Elefante', 'Camelo', 'Coruja', 'Tatu', 'Onça', 'Arara', 'Tucano', 'Cobra', 'Formiga', 'Abelha',
  'Peixe-boi', 'Bem-te-vi', 'Patos'];

describe('Caça-palavras', () => {
  it('tira acento e cedilha e recusa o que não é letra', () => {
    expect(letrasDe('Onça')).toBe('ONCA');
    expect(letrasDe('Jacaré')).toBe('JACARE');
    expect(letrasDe('Bem-te-vi')).toBeNull();
    expect(letrasDe('Pão de Açúcar')).toBeNull();
  });

  it('segmento só em linha reta, e o arrasto torto vai para a reta mais próxima', () => {
    expect(segmento(5, 0, 4)).toEqual([0, 1, 2, 3, 4]);
    expect(segmento(5, 24, 0)).toEqual([24, 18, 12, 6, 0]);
    expect(segmento(5, 0, 7)).toBeNull();
    expect(ajustarFim(5, 0, 7)).toBe(12); // (1,2) a partir de (0,0): diagonal, 1,5 passos arredondados para 2
    expect(ajustarFim(5, 0, 5)).toBe(5); // (1,0): para baixo
    expect(ajustarFim(5, 0, 11)).toBe(12); // (2,1) → (2,2)
    expect(ajustarFim(5, 12, 14)).toBe(14);
  });

  const diagonal = ([dl, dc]: readonly number[]) => dl !== 0 && dc !== 0;
  const contraria = ([dl, dc]: readonly number[]) => dc < 0 || (dc === 0 && dl < 0);

  for (const nivel of ['facil', 'medio', 'dificil'] as NivelCaca[]) {
    it(`${nivel}: grade cheia, cada palavra uma vez só, nos mínimos do nível e sem palavra extra do tema`, () => {
      const regras = NIVEIS_CACA[nivel];
      const { lado, palavras, direcoes } = regras;
      for (const { tema, palavras: lista } of temasReais()) {
        const todas = [...new Set(lista.map(letrasDe).filter((x): x is string => !!x && x.length >= 3))];
        for (const semente of ['a', 'b', 'c', 'd']) {
          const e = gerarCaca(tema, lista, nivel, criarAleatorio(`${tema}-${semente}`));
          expect(e.lado).toBe(lado);
          expect(e.grade).toMatch(new RegExp(`^[A-Z]{${lado * lado}}$`));
          expect(e.palavras.length).toBe(palavras);
          const dirs = e.palavras.map((p) => direcaoDe(lado, p.casas));
          for (const p of e.palavras) {
            expect(p.casas.map((i) => e.grade[i]).join('')).toBe(p.letras);
            expect(ocorrencias(e.grade, lado, p.letras)).toBe(1);
          }
          for (const d of dirs) expect(direcoes.some(([dl, dc]) => dl === d[0] && dc === d[1])).toBe(true);
          expect(cruzamentosDe(e.palavras)).toBeGreaterThanOrEqual(regras.cruzamentos);
          expect(dirs.filter(diagonal).length).toBeGreaterThanOrEqual(regras.diagonais);
          expect(dirs.filter(contraria).length).toBeGreaterThanOrEqual(regras.contrarias);
          // Nenhuma outra palavra do tema escondida por acaso, em direção nenhuma.
          const usadas = new Set(e.palavras.map((p) => p.letras));
          for (const x of todas) if (!usadas.has(x)) expect(ocorrencias(e.grade, lado, x), `${x} em ${tema}`).toBe(0);
          // Duas palavras dividem no máximo uma casa.
          for (const p of e.palavras) for (const q of e.palavras) if (p !== q) expect(p.casas.filter((i) => q.casas.includes(i)).length).toBeLessThanOrEqual(1);
          // Sem uma palavra dentro da outra (PATO e PATOS).
          const letras = e.palavras.map((p) => p.letras);
          for (const x of letras) for (const y of letras) if (x !== y) expect(x.includes(y)).toBe(false);
          // Lista em ordem alfabética.
          expect(e.palavras.map((p) => p.texto)).toEqual([...e.palavras.map((p) => p.texto)].sort((x, y) => x.localeCompare(y, 'pt-BR')));
        }
      }
    });
  }

  it('o Fácil já cruza e usa diagonal; o Difícil usa as oito direções', () => {
    expect(NIVEIS_CACA.facil.cruzamentos).toBeGreaterThan(0);
    expect(NIVEIS_CACA.facil.direcoes.some(diagonal)).toBe(true);
    expect(NIVEIS_CACA.dificil.direcoes.length).toBe(8);
    expect(NIVEIS_CACA.dificil.contrarias).toBeGreaterThan(NIVEIS_CACA.medio.contrarias);
  });

  it('palavra que contém outra do tema fica de fora (PATOS traria PATO)', () => {
    for (const semente of ['p', 'q', 'r', 's', 't']) {
      const e = gerarCaca('Animais', ANIMAIS, 'dificil', criarAleatorio(semente));
      expect(e.palavras.some((p) => p.letras === 'PATOS')).toBe(false);
    }
  });

  it('marcar nos dois sentidos; fora da palavra ou repetida não marca; todas achadas vence', () => {
    let e = gerarCaca('Animais', ANIMAIS, 'medio', criarAleatorio('marcar'));
    const p = e.palavras[0];
    expect(marcar(e, p.casas[0], p.casas.at(-2)!)).toBeNull(); // faltou a última letra
    const ida = marcar(e, p.casas[0], p.casas.at(-1)!);
    const volta = marcar(e, p.casas.at(-1)!, p.casas[0]);
    expect(ida?.achadas[0]).toBe(true);
    expect(volta?.achadas[0]).toBe(true);
    e = ida!;
    expect(marcar(e, p.casas[0], p.casas.at(-1)!)).toBeNull();
    expect(quantasAchadas(e)).toBe(1);
    for (const q of e.palavras.slice(1)) e = marcar(e, q.casas[0], q.casas.at(-1)!)!;
    expect(venceu(e)).toBe(true);
  });

  it('mesma semente, mesma grade', () => {
    const a = gerarCaca('Animais', ANIMAIS, 'dificil', criarAleatorio('x'));
    const b = gerarCaca('Animais', ANIMAIS, 'dificil', criarAleatorio('x'));
    expect(a).toEqual(b);
  });

  it('tema com poucas palavras avisa', () => {
    expect(() => gerarCaca('Poucas', ['Gato', 'Cão'], 'facil', criarAleatorio('a'))).toThrow();
  });
});
