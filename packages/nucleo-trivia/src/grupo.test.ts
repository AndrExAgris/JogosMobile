import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { CATEGORIAS_MIMICA, CATEGORIAS_STOP, EXCLUIDAS_PADRAO, MODOS_MIMICA, TEMAS_IMPOSTOR, rodadaImpostor, sortearLetra, sortearMimica } from './grupo/index.ts';

describe('jogos em grupo', () => {
  it('Stop: muitas categorias e sorteio sem as excluídas nem as que já saíram', () => {
    expect(CATEGORIAS_STOP.flatMap((g) => g.itens).length).toBeGreaterThan(60);
    const saidas: string[] = [];
    for (let i = 0; i < 21; i++) {
      const l = sortearLetra(EXCLUIDAS_PADRAO, saidas, criarAleatorio('s' + i))!;
      expect(EXCLUIDAS_PADRAO).not.toContain(l);
      expect(saidas).not.toContain(l);
      saidas.push(l);
    }
    expect(sortearLetra(EXCLUIDAS_PADRAO, saidas, criarAleatorio('x'))).not.toBeNull();
    expect(sortearLetra([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'], [], criarAleatorio('y'))).toBeNull();
  });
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
