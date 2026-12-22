import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { NIVEIS_CACA, ajustarFim, gerarCaca, letrasDe, marcar, ocorrencias, quantasAchadas, segmento, venceu, type NivelCaca } from './caca/index.ts';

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

  for (const nivel of ['facil', 'medio', 'dificil'] as NivelCaca[]) {
    it(`${nivel}: grade cheia, cada palavra uma vez só, nas direções do nível`, () => {
      const { lado, palavras, direcoes } = NIVEIS_CACA[nivel];
      for (const semente of ['a', 'b', 'c', 'd', 'e']) {
        const e = gerarCaca('Animais', ANIMAIS, nivel, criarAleatorio(semente));
        expect(e.lado).toBe(lado);
        expect(e.grade).toMatch(new RegExp(`^[A-Z]{${lado * lado}}$`));
        expect(e.palavras.length).toBe(palavras);
        for (const p of e.palavras) {
          expect(p.casas.map((i) => e.grade[i]).join('')).toBe(p.letras);
          expect(ocorrencias(e.grade, lado, p.letras)).toBe(1);
          const [a, b] = [p.casas[0], p.casas[1]];
          const d = [Math.floor(b / lado) - Math.floor(a / lado), (b % lado) - (a % lado)];
          expect(direcoes.some(([dl, dc]) => dl === d[0] && dc === d[1])).toBe(true);
        }
        // Sem uma palavra dentro da outra (PATO e PATOS).
        const letras = e.palavras.map((p) => p.letras);
        for (const x of letras) for (const y of letras) if (x !== y) expect(x.includes(y)).toBe(false);
        // Lista em ordem alfabética.
        expect(e.palavras.map((p) => p.texto)).toEqual([...e.palavras.map((p) => p.texto)].sort((x, y) => x.localeCompare(y, 'pt-BR')));
      }
    });
  }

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
