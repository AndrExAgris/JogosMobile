import { describe, expect, it } from 'vitest';
import { criarAleatorio } from '@ja/contrato';
import { ALTURA, LARGURA, avancar, lancar, moverRaquete, novoBreakout as novo, sortearParede, type EstadoBreakout } from './breakout/index.ts';

const novoBreakout = (s: string) => novo(criarAleatorio(s));
const copia = (e: EstadoBreakout): EstadoBreakout => structuredClone(e);

describe('breakout', () => {
  it('a bola fica presa até lançar e acompanha a raquete', () => {
    let e = novoBreakout('medio');
    e = moverRaquete(e, 40);
    expect(e.bola.x).toBe(e.raquete.x);
    expect(avancar(e, 0.1)).toEqual([]);
    e = lancar(e);
    expect(e.bola.presa).toBe(false);
    expect(e.bola.vy).toBeLessThan(0);
  });

  it('a raquete não sai da tela', () => {
    const e = moverRaquete(novoBreakout('facil'), -100);
    expect(e.raquete.x).toBe(e.raquete.w / 2);
    expect(moverRaquete(e, 999).raquete.x).toBe(LARGURA - e.raquete.w / 2);
  });

  it('a bola nunca sai pelos lados nem atravessa o teto, e quebra tijolos', () => {
    const e = lancar(novoBreakout('dificil'));
    const antes = e.tijolos.length;
    for (let k = 0; k < 2000 && !e.fim; k++) {
      // Raquete segue a bola: nunca perde.
      Object.assign(e, moverRaquete(e, e.bola.x));
      if (e.bola.presa) Object.assign(e, lancar(e));
      avancar(e, 1 / 60);
      expect(e.bola.x).toBeGreaterThanOrEqual(0);
      expect(e.bola.x).toBeLessThanOrEqual(LARGURA);
      expect(e.bola.y).toBeGreaterThanOrEqual(0);
    }
    expect(e.tijolos.length < antes || e.fim === 'vitoria').toBe(true);
    expect(e.vidas).toBe(3);
  });

  it('perde vida quando a bola cai e acaba sem vidas', () => {
    let e = lancar(novoBreakout('medio'));
    e = { ...copia(e), bola: { x: 10, y: ALTURA - 2, vx: 0, vy: 300, presa: false }, raquete: { x: 250, w: 54 } };
    expect(avancar(e, 0.05)).toContain('perdeu');
    expect(e.vidas).toBe(2);
    e.vidas = 1;
    e.bola = { x: 10, y: ALTURA - 2, vx: 0, vy: 300, presa: false };
    avancar(e, 0.05);
    expect(e.fim).toBe('derrota');
  });

  it('paredes sorteadas: espelhadas, variadas e com tijolos suficientes', () => {
    const vistas = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const m = sortearParede(criarAleatorio(`p${i}`));
      for (const l of m) expect(l).toBe([...l].reverse().join(''));
      expect(m.join('').replace(/\./g, '').length).toBeGreaterThanOrEqual(24);
      vistas.add(m.join('/'));
    }
    expect(vistas.size).toBe(30);
  });

  it('limpar a parede dá vitória', () => {
    const e = lancar(novoBreakout('facil'));
    e.tijolos = [{ x: 100, y: 100, w: 30, h: 14, vida: 1, linha: 0 }];
    e.bola = { x: 115, y: 125, vx: 0, vy: -200, presa: false };
    for (let k = 0; k < 30 && !e.fim; k++) avancar(e, 1 / 60);
    expect(e.fim).toBe('vitoria');
  });
});
