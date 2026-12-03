import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { novoGo, pontuacaoGo } from './go/index.ts';
import { moverLudo, movimentosLudo, novoLudo, rolar } from './ludo/index.ts';
import { iaGo, iaLudo, jogarOuPassarGo } from './ia/index.ts';

describe('computador do Go e do Ludo', () => {
  it('go 9 × 9: difícil contra fácil termina com dois passes e o difícil ganha', () => {
    let vit = 0;
    for (let k = 0; k < 3; k++) {
      const r = criarAleatorio(`g${k}`);
      let e = novoGo(9);
      for (let n = 0; n < 400 && !e.fim; n++) {
        const i = iaGo(e, e.vez === 1 ? 'dificil' : 'facil', () => r.real());
        const x = jogarOuPassarGo(e, i);
        expect(x).not.toBeNull();
        e = x!;
      }
      expect(e.fim).toBe(true);
      const p = pontuacaoGo(e);
      if (p.pretas > p.brancas) vit++;
    }
    expect(vit).toBeGreaterThanOrEqual(2);
  }, 30000);
  it('ludo: médio ganha do fácil na maioria', () => {
    let vit = 0;
    for (let k = 0; k < 30; k++) {
      const r = criarAleatorio(`l${k}`);
      let e = novoLudo(2);
      for (let n = 0; n < 3000 && e.vencedor === null; n++) {
        e = rolar(e, 1 + r.inteiro(6));
        if (e.dado === null) continue;
        const p = iaLudo(e, e.vez === 0 ? 'dificil' : 'facil', () => r.real());
        expect(movimentosLudo(e)).toContain(p);
        e = moverLudo(e, p);
      }
      if (e.vencedor === 0) vit++;
    }
    expect(vit).toBeGreaterThanOrEqual(18);
  });
});
