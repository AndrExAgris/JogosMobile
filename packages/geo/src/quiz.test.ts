import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { pais } from './paises/index.ts';
import { montarQuiz } from './quiz/index.ts';

describe('capitais e bandeiras', () => {
  for (const pergunta of ['capital', 'bandeira'] as const) {
    it(`${pergunta}: rodadas com 2, 4 e 6 opções distintas e a certa entre elas`, () => {
      for (let k = 0; k < 30; k++) {
        for (const [modo, n] of [['facil', 10], ['todos', 10], ['maratona', 30]] as const) {
          const r = montarQuiz(pergunta, modo, criarAleatorio(`${pergunta}-${modo}-${k}`));
          expect(r).toHaveLength(n);
          expect(new Set(r.map((x) => x.certo)).size).toBe(n);
          r.forEach((x, i) => {
            expect(x.opcoes).toHaveLength(i < 2 ? 2 : i < 5 ? 4 : 6);
            expect(x.opcoes).toContain(x.certo);
            const textos = x.opcoes.map((id) => (pergunta === 'capital' ? pais(id).capital : pais(id).nome));
            expect(new Set(textos).size).toBe(textos.length);
            if (modo === 'facil') expect(pais(x.certo).populacao).toBeGreaterThan(20_000_000);
          });
        }
      }
    });
  }
});
