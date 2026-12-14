import { describe, expect, it } from 'vitest';
import { ALTURA, LARGURA, PINO_ESQ, RAIO, avancar, flipperAlto, novoPinball, pontaFlipper, puxar, type EstadoPinball } from './pinball/index.ts';

const rodar = (e: EstadoPinball, s: number, cada?: (e: EstadoPinball) => void) => {
  const ev: string[] = [];
  for (let t = 0; t < s && !e.fim; t += 1 / 60) { cada?.(e); ev.push(...avancar(e, 1 / 60)); }
  return ev;
};

describe('Pinball', () => {
  it('lançamento leva a bola para a mesa pelo arco, e ela fica dentro da mesa', () => {
    const e = novoPinball();
    puxar(e, true);
    rodar(e, 0.5);
    expect(e.carga).toBeGreaterThan(0.4);
    expect(puxar(e, false)).toBe('lancou');
    for (let t = 0; t < 4 && !e.naMesa; t += 1 / 60) avancar(e, 1 / 60);
    expect(e.naMesa).toBe(true);
    // Sem tocar nos flippers, a bola acaba no ralo, sem nunca sair pelos lados nem pelo topo.
    let perdeu = false;
    for (let t = 0; t < 30 && !perdeu; t += 1 / 60) {
      const ev = avancar(e, 1 / 60);
      if (ev.includes('perdeu')) perdeu = true;
      else {
        expect(e.bola.x).toBeGreaterThan(0);
        expect(e.bola.x).toBeLessThan(LARGURA);
        expect(e.bola.y).toBeGreaterThan(0);
      }
    }
    expect(perdeu).toBe(true);
    expect(e.bolas).toBe(2);
    expect(e.noLancador).toBe(true);
  });

  it('o flipper rebate a bola para cima, mais forte na ponta', () => {
    const forca = (frac: number) => {
      const e = novoPinball();
      e.noLancador = false; e.naMesa = true;
      const f = e.flippers[0];
      const [tx, ty] = pontaFlipper(f);
      const x = PINO_ESQ[0] + (tx - PINO_ESQ[0]) * frac, y = PINO_ESQ[1] + (ty - PINO_ESQ[1]) * frac;
      e.bola = { x, y: y - RAIO - 10, vx: 0, vy: 0 };
      rodar(e, 0.1);
      flipperAlto(e, 0, true);
      let vmin = 0;
      for (let t = 0; t < 0.15; t += 1 / 240) { avancar(e, 1 / 240); vmin = Math.min(vmin, e.bola.vy); }
      return vmin;
    };
    const base = forca(0.3), ponta = forca(0.85);
    expect(ponta).toBeLessThan(-600);
    expect(ponta).toBeLessThan(base);
  });

  it('bumper chuta e pontua; três luzes sobem o multiplicador; perder as 3 bolas acaba', () => {
    const e = novoPinball();
    e.noLancador = false; e.naMesa = true;
    const k = e.bumpers[2];
    e.bola = { x: k.x, y: k.y - k.r - RAIO - 4, vx: 0, vy: 200 };
    const ev = rodar(e, 0.1);
    expect(ev).toContain('bumper');
    expect(e.pontos).toBeGreaterThanOrEqual(100);
    for (const l of e.luzes) { e.bola = { x: l.x, y: l.y, vx: 0, vy: 0 }; avancar(e, 1 / 240); }
    expect(e.multiplicador).toBe(2);
    const f = novoPinball();
    for (let i = 0; i < 3; i++) { f.noLancador = false; f.naMesa = true; f.bola = { x: 184, y: ALTURA - 5, vx: 0, vy: 400 }; rodar(f, 0.3); }
    expect(f.fim).toBe(true);
  });

  it('segurando o flipper, a bola não atravessa (sem túnel) em quedas rápidas', () => {
    for (const x of [130, 145, 160]) {
      const e = novoPinball();
      e.noLancador = false; e.naMesa = true;
      flipperAlto(e, 0, true);
      rodar(e, 0.2);
      e.bola = { x, y: 420, vx: 0, vy: 1500 };
      const ev = rodar(e, 0.5);
      expect(ev).not.toContain('perdeu');
    }
  });
});
