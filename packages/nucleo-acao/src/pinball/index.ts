/*
 * Pinball (14/12/2026, categoria Arcade): uma mesa só, sempre igual, 3 bolas. Física em unidades lógicas
 * (mesa de 400 × 700, y para baixo), com subpassos de 1/480 s: a bola anda no máximo uns 4 de cada vez e
 * nunca atravessa parede (raio 9).
 *  - Paredes são segmentos; a bola é empurrada para fora e quica com perda (restituição).
 *  - Flippers são cápsulas que giram em volta do pino. A velocidade do ponto de contato (ω × r) entra no
 *    choque, então a ponta rebate mais forte que a base, como num flipper de verdade.
 *  - Bumpers dão um chute para fora; estilingues (acima dos flippers) chutam pela normal.
 *  - Lançador: segurar puxa a mola (até 1 s), soltar lança. Uma porta de mão única fecha a canaleta
 *    depois que a bola entra na mesa.
 *  - Três luzes no alto (passar por cima acende); as três acesas somam 1.000 e sobem o multiplicador.
 */

export const LARGURA = 400;
export const ALTURA = 700;
export const RAIO = 9;
const GRAVIDADE = 1150;
const SUBPASSO = 1 / 480;
const VMAX = 1700;

export interface Segmento { a: [number, number]; b: [number, number]; e: number; chute?: number; tipo?: 'estilingue' | 'porta' }
export interface Bumper { x: number; y: number; r: number; aceso: number }
export interface Luz { x: number; y: number; acesa: boolean }
export interface Flipper { px: number; py: number; lado: 1 | -1; ang: number; w: number; comp: number; alto: boolean }

export interface EstadoPinball {
  bola: { x: number; y: number; vx: number; vy: number };
  /** A bola está parada no lançador. */
  noLancador: boolean;
  /** Mola puxada (0 a 1). */
  carga: number;
  puxando: boolean;
  /** Já entrou na mesa (porta fechada). */
  naMesa: boolean;
  flippers: [Flipper, Flipper];
  bumpers: Bumper[];
  luzes: Luz[];
  bolas: number;
  pontos: number;
  multiplicador: number;
  fim: boolean;
  /** Bola parada fora do lançador há tanto tempo (s): dá um empurrão. */
  parada: number;
}

export type EventoPinball = 'bumper' | 'estilingue' | 'flipper' | 'parede' | 'luz' | 'luzes' | 'perdeu' | 'lancou' | 'fim';

// --- Mesa ---

const seg = (ax: number, ay: number, bx: number, by: number, e = 0.45, extra: Partial<Segmento> = {}): Segmento => ({ a: [ax, ay], b: [bx, by], e, ...extra });

/** Arco do topo: meia-volta de centro (200, 205) e raio 190, em segmentos. */
function arco(): Segmento[] {
  const s: Segmento[] = [];
  const n = 28, cx = 200, cy = 205, r = 190;
  for (let i = 0; i < n; i++) {
    const a1 = Math.PI + (Math.PI * i) / n, a2 = Math.PI + (Math.PI * (i + 1)) / n;
    s.push(seg(cx + r * Math.cos(a1), cy + r * Math.sin(a1), cx + r * Math.cos(a2), cy + r * Math.sin(a2), 0.5));
  }
  return s;
}

/** Mesa jogável de x 10 a 358 (centro 184); a canaleta do lançador fica de 358 a 390. */
export const CENTRO = 184;
export const PINO_ESQ: [number, number] = [118, 612];
export const PINO_DIR: [number, number] = [250, 612];
const COMP_FLIPPER = 54;
const LARG_FLIPPER = 8;
/** Ângulos do flipper esquerdo (o direito é espelhado): em repouso aponta para baixo, alto para cima. */
const ANG_REPOUSO = 0.52;
const ANG_ALTO = -0.5;
const VEL_SOBE = 26;
const VEL_DESCE = 14;

export const PAREDES: Segmento[] = [
  ...arco(),
  seg(10, 205, 10, 500), // esquerda
  seg(390, 205, 390, 700), // direita (fora da canaleta)
  seg(358, 262, 358, 700, 0.3), // parede da canaleta
  seg(358, 700, 390, 700, 0.1), // fundo da canaleta
  // Guias até os flippers.
  seg(10, 500, PINO_ESQ[0] - 6, PINO_ESQ[1] - 4, 0.3),
  seg(358, 500, PINO_DIR[0] + 6, PINO_DIR[1] - 4, 0.3),
  // Estilingues: o lado de dentro chuta, os outros só fecham o triângulo.
  seg(62, 455, 100, 540, 0.5, { chute: 430, tipo: 'estilingue' }),
  seg(62, 455, 62, 515, 0.4), seg(62, 515, 100, 540, 0.4),
  seg(306, 455, 268, 540, 0.5, { chute: 430, tipo: 'estilingue' }),
  seg(306, 455, 306, 515, 0.4), seg(306, 515, 268, 540, 0.4),
  // Pequenas divisórias das luzes do alto.
  seg(156, 92, 156, 128, 0.4), seg(212, 92, 212, 128, 0.4),
];
/** Porta de mão única: fecha a canaleta (diagonal, joga a bola para a mesa) depois que a bola entra. */
export const PORTA: Segmento = seg(358, 262, 390, 226, 0.4, { tipo: 'porta' });

export const LANCADOR: [number, number] = [374, 672];
/** Quanto a bola desce com a mola toda puxada. */
export const CURSO_MOLA = 14;

function flipper(lado: 1 | -1): Flipper {
  const [px, py] = lado === 1 ? PINO_ESQ : PINO_DIR;
  return { px, py, lado, ang: ANG_REPOUSO, w: 0, comp: COMP_FLIPPER, alto: false };
}

/** Ponta do flipper no ângulo atual. */
export function pontaFlipper(f: Flipper): [number, number] {
  return [f.px + f.lado * f.comp * Math.cos(f.ang), f.py + f.comp * Math.sin(f.ang)];
}

export function novoPinball(): EstadoPinball {
  return {
    bola: { x: LANCADOR[0], y: LANCADOR[1], vx: 0, vy: 0 }, noLancador: true, carga: 0, puxando: false, naMesa: false,
    flippers: [flipper(1), flipper(-1)],
    bumpers: [{ x: 128, y: 250, r: 24, aceso: 0 }, { x: 240, y: 250, r: 24, aceso: 0 }, { x: CENTRO, y: 336, r: 24, aceso: 0 }],
    luzes: [{ x: 128, y: 112, acesa: false }, { x: CENTRO, y: 112, acesa: false }, { x: 240, y: 112, acesa: false }],
    bolas: 3, pontos: 0, multiplicador: 1, fim: false, parada: 0,
  };
}

// --- Controles ---

export function flipperAlto(e: EstadoPinball, lado: 0 | 1, alto: boolean) { e.flippers[lado].alto = alto; }

export function puxar(e: EstadoPinball, sim: boolean): EventoPinball | null {
  if (!e.noLancador || e.fim) { e.puxando = false; return null; }
  if (sim) { e.puxando = true; return null; }
  if (!e.puxando) return null;
  e.puxando = false;
  e.noLancador = false;
  e.bola.vy = -(1150 + 550 * e.carga);
  e.bola.vx = 0;
  e.carga = 0;
  return 'lancou';
}

// --- Física ---

function colidirSegmento(e: EstadoPinball, s: Segmento, raio: number, ev: EventoPinball[]): boolean {
  const b = e.bola;
  const [ax, ay] = s.a, [bx, by] = s.b;
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy) / (dx * dx + dy * dy)));
  const qx = ax + t * dx, qy = ay + t * dy;
  let nx = b.x - qx, ny = b.y - qy;
  const d = Math.hypot(nx, ny);
  if (d >= raio || d === 0) return false;
  nx /= d; ny /= d;
  b.x = qx + nx * raio;
  b.y = qy + ny * raio;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    b.vx -= (1 + s.e) * vn * nx;
    b.vy -= (1 + s.e) * vn * ny;
    if (s.chute && t > 0.08 && t < 0.92) {
      b.vx += nx * s.chute;
      b.vy += ny * s.chute;
      e.pontos += 10 * e.multiplicador;
      ev.push('estilingue');
    } else if (vn < -220) ev.push('parede');
  }
  return true;
}

function colidirFlipper(e: EstadoPinball, f: Flipper, ev: EventoPinball[]) {
  const b = e.bola;
  const [tx, ty] = pontaFlipper(f);
  const dx = tx - f.px, dy = ty - f.py;
  const t = Math.max(0, Math.min(1, ((b.x - f.px) * dx + (b.y - f.py) * dy) / (dx * dx + dy * dy)));
  const qx = f.px + t * dx, qy = f.py + t * dy;
  // Cápsula afinando para a ponta.
  const raio = RAIO + LARG_FLIPPER * (1 - 0.35 * t);
  let nx = b.x - qx, ny = b.y - qy;
  const d = Math.hypot(nx, ny);
  if (d >= raio || d === 0) return;
  nx /= d; ny /= d;
  b.x = qx + nx * raio;
  b.y = qy + ny * raio;
  // Velocidade do ponto de contato: ω × r (o ângulo cresce no sentido horário na tela).
  const w = f.w * f.lado;
  const rx = qx - f.px, ry = qy - f.py;
  const cvx = -w * ry, cvy = w * rx;
  const rvx = b.vx - cvx, rvy = b.vy - cvy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const e2 = 0.35;
    b.vx -= (1 + e2) * vn * nx;
    b.vy -= (1 + e2) * vn * ny;
    if (Math.abs(f.w) > 1) ev.push('flipper');
  }
}

function colidirBumper(e: EstadoPinball, k: Bumper, ev: EventoPinball[]) {
  const b = e.bola;
  let nx = b.x - k.x, ny = b.y - k.y;
  const d = Math.hypot(nx, ny), raio = k.r + RAIO;
  if (d >= raio || d === 0) return;
  nx /= d; ny /= d;
  b.x = k.x + nx * raio;
  b.y = k.y + ny * raio;
  const vn = b.vx * nx + b.vy * ny;
  // Sai com pelo menos 560 de velocidade para fora.
  const sai = Math.max(560, -vn * 0.9);
  b.vx += (sai - vn) * nx;
  b.vy += (sai - vn) * ny;
  k.aceso = 0.18;
  e.pontos += 100 * e.multiplicador;
  ev.push('bumper');
}

function moverFlippers(e: EstadoPinball, h: number) {
  for (const f of e.flippers) {
    const alvo = f.alto ? ANG_ALTO : ANG_REPOUSO;
    const vel = f.alto ? VEL_SOBE : VEL_DESCE;
    const antes = f.ang;
    if (f.ang > alvo) f.ang = Math.max(alvo, f.ang - vel * h);
    else if (f.ang < alvo) f.ang = Math.min(alvo, f.ang + vel * h);
    f.w = (f.ang - antes) / h;
  }
}

/** Avança `dt` segundos. Muda o estado no lugar e devolve os eventos. */
export function avancar(e: EstadoPinball, dt: number): EventoPinball[] {
  const ev: EventoPinball[] = [];
  if (e.fim) return ev;
  dt = Math.min(dt, 0.05);
  for (const k of e.bumpers) k.aceso = Math.max(0, k.aceso - dt);
  if (e.noLancador) {
    if (e.puxando) e.carga = Math.min(1, e.carga + dt);
    e.bola.x = LANCADOR[0];
    e.bola.y = LANCADOR[1] + e.carga * CURSO_MOLA;
    e.bola.vx = e.bola.vy = 0;
    const n = Math.ceil(dt / SUBPASSO);
    for (let i = 0; i < n; i++) moverFlippers(e, dt / n);
    return ev;
  }
  const n = Math.ceil(dt / SUBPASSO), h = dt / n;
  const b = e.bola;
  for (let i = 0; i < n; i++) {
    moverFlippers(e, h);
    b.vy += GRAVIDADE * h;
    const v = Math.hypot(b.vx, b.vy);
    if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; }
    b.x += b.vx * h;
    b.y += b.vy * h;
    for (const s of PAREDES) colidirSegmento(e, s, RAIO, ev);
    if (!e.naMesa && b.x < 352 && b.y < 240) e.naMesa = true;
    if (e.naMesa) colidirSegmento(e, PORTA, RAIO, ev);
    for (const k of e.bumpers) colidirBumper(e, k, ev);
    for (const f of e.flippers) colidirFlipper(e, f, ev);
    // Luzes do alto.
    for (const l of e.luzes) if (!l.acesa && Math.hypot(b.x - l.x, b.y - l.y) < 14) {
      l.acesa = true;
      e.pontos += 50 * e.multiplicador;
      ev.push('luz');
      if (e.luzes.every((x) => x.acesa)) {
        e.pontos += 1000 * e.multiplicador;
        e.multiplicador = Math.min(5, e.multiplicador + 1);
        for (const x of e.luzes) x.acesa = false;
        ev.push('luzes');
      }
    }
    // Ralo.
    if (b.y > ALTURA + RAIO * 2) {
      e.bolas--;
      ev.push('perdeu');
      e.multiplicador = 1;
      if (e.bolas <= 0) { e.fim = true; ev.push('fim'); return ev; }
      e.bola = { x: LANCADOR[0], y: LANCADOR[1], vx: 0, vy: 0 };
      e.noLancador = true;
      e.naMesa = false;
      e.carga = 0;
      e.parada = 0;
      return ev;
    }
  }
  // Lançamento fraco: a bola voltou ao fundo da canaleta e fica de novo no lançador.
  if (!e.naMesa && b.x > 358 && b.y > LANCADOR[1] - 20 && Math.hypot(b.vx, b.vy) < 40) {
    e.noLancador = true;
    e.bola = { x: LANCADOR[0], y: LANCADOR[1], vx: 0, vy: 0 };
    return ev;
  }
  // Presa em algum canto, quase parada e longe dos flippers: um empurrão.
  const perto = e.flippers.some((f) => Math.hypot(b.x - f.px, b.y - f.py) < f.comp + 20);
  if (Math.hypot(b.vx, b.vy) < 20 && !perto) e.parada += dt; else e.parada = 0;
  if (e.parada > 2.5) { b.vy = -300; b.vx = b.x < 200 ? 160 : -160; e.parada = 0; }
  return ev;
}

export const GEOMETRIA = { LARG_FLIPPER, ANG_REPOUSO, ANG_ALTO };
