import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { COLUNAS, LINHAS, TIPOS, avancar, cabe, cairDireto, casa, celulas, fantasma, girar, guardar, mover, novoDespenca, type Tipo } from './despenca/index.ts';

describe('Despenca', () => {
  it('quatro células em cada rotação, e quatro giros voltam ao início', () => {
    for (const t of TIPOS) for (let r = 0; r < 4; r++) {
      expect(new Set(celulas(t, r).map(([x, y]) => `${x},${y}`)).size).toBe(4);
      expect(celulas(t, r + 4)).toEqual(celulas(t, r));
    }
  });
  it('saco de 7: as 7 primeiras peças são todas diferentes', () => {
    const a = criarAleatorio('s');
    const e = novoDespenca(a);
    const vistas: Tipo[] = [e.peca!.tipo];
    for (let k = 0; k < 6; k++) { vistas.push(e.proximas[0]); cairDireto(e, a); }
    expect(new Set(vistas).size).toBe(7);
  });
  it('move até a parede, gira com chute e cai na fantasma', () => {
    const a = criarAleatorio('m');
    const e = novoDespenca(a);
    while (mover(e, -1));
    expect(cabe(e, { ...e.peca!, x: e.peca!.x - 1 })).toBe(false);
    if (e.peca!.tipo !== 'O') expect(girar(e, 1)).toBe(true);
    const f = fantasma(e)!;
    const tipo = e.peca!.tipo;
    cairDireto(e, a);
    // As células da peça travada ficaram no fundo.
    const cheias = celulas(tipo, f.r).map(([x, y]) => casa(e, f.x + x, f.y + y - 2));
    expect(cheias.every((v) => v > 0)).toBe(true);
  });
  it('informa as linhas fechadas na posição de antes de sumirem (para o clarão)', () => {
    const a = criarAleatorio('clarao');
    const e = novoDespenca(a);
    const total = e.poco.length / COLUNAS;
    // Última e antepenúltima linhas cheias menos as colunas 0 e 1; a do meio com mais um buraco.
    for (const y of [total - 1, total - 2]) for (let x = 2; x < COLUNAS; x++) e.poco[y * COLUNAS + x] = 1;
    e.poco[(total - 2) * COLUNAS + 9] = 0;
    e.peca = { ...e.peca!, tipo: 'O', r: 0 };
    while (mover(e, -1)) { /* até a parede */ }
    expect(cairDireto(e, a)).toContain('linha');
    expect(e.limpas).toEqual([LINHAS - 1]);
  });

  it('linha completa some e pontua', () => {
    const a = criarAleatorio('l');
    const e = novoDespenca(a);
    // Fundo cheio menos uma coluna; a peça I em pé fecha.
    for (let x = 0; x < COLUNAS - 1; x++) e.poco[(LINHAS + 1) * COLUNAS + x] = 1;
    e.peca = { tipo: 'I', r: 1, x: COLUNAS - 3, y: 3 };
    const ev = cairDireto(e, a);
    expect(ev).toContain('linha');
    expect(e.linhas).toBe(1);
    expect(e.pontos).toBeGreaterThanOrEqual(100);
  });
  it('gravidade desce e trava depois do atraso; guardar troca uma vez', () => {
    const a = criarAleatorio('g');
    const e = novoDespenca(a);
    const y0 = e.peca!.y;
    avancar(e, 900, a);
    expect(e.peca!.y).toBe(y0 + 1);
    const t = e.peca!.tipo;
    expect(guardar(e, a)).toBe(true);
    expect(e.guardada).toBe(t);
    expect(guardar(e, a)).toBe(false);
  });
  it('pilha até o topo acaba a partida', () => {
    const a = criarAleatorio('f');
    const e = novoDespenca(a);
    let n = 0;
    while (!e.fim && n++ < 200) cairDireto(e, a);
    expect(e.fim).toBe(true);
  });
});
