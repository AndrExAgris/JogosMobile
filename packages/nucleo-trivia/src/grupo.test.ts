import { describe, expect, it } from 'vitest';
import { CATEGORIAS_MIMICA, MODOS_MIMICA, TEMAS_IMPOSTOR, rodadaImpostor, sortearMimica } from './grupo/index.ts';

describe('jogos em grupo', () => {
  it('Impostor: todos com a mesma palavra, menos o impostor, que tem a parecida; quem começa não é impostor', () => {
    for (const t of TEMAS_IMPOSTOR) expect(t.pares.length, t.id).toBeGreaterThanOrEqual(25);
    for (let i = 0; i < 50; i++) {
      const r = rodadaImpostor(6, i % 2 ? 'todos' : 'animais', i % 3 ? 1 : 2, 'r' + i);
      expect(r.impostores.length).toBe(i % 3 ? 1 : 2);
      expect(r.principal).not.toBe(r.parecida);
      r.palavras.forEach((p, k) => expect(p).toBe(r.impostores.includes(k) ? r.parecida : r.principal));
      expect(r.impostores).not.toContain(r.comeca);
    }
  });
  it('Mímica e Desenho: cada modo tem palavras e o sorteio respeita o modo', () => {
    for (const m of MODOS_MIMICA) {
      const r = sortearMimica(m.id, 'm' + m.id);
      expect(r.modo).toBe(m.id);
      expect(CATEGORIAS_MIMICA.find((c) => c.nome === r.categoria)!.modos).toContain(m.id);
    }
    expect(MODOS_MIMICA.map((m) => m.id)).toContain(sortearMimica('sortear', 'z').modo);
  });
});
