/*
 * Quebra-Tijolos (estilo Breakout, categoria Arcade): uma bola, uma raquete e uma parede de tijolos
 * sorteada a cada partida. Sempre o mesmo jogo (14/12/2026): sem níveis nem fases; limpou a parede, venceu.
 * Física
 * simples, em unidades lógicas (300 × 400): a bola anda em passos menores que o raio, quica nas
 * paredes e nos tijolos pelo lado em que entrou, e o ângulo de saída da raquete depende do ponto
 * em que ela bate (no centro sobe reto; nas pontas sai a até 60°). Sem relógio aqui: quem chama
 * passa o tempo decorrido.
 */
export const LARGURA = 300;
export const ALTURA = 400;
const RAIO = 5;
const Y_RAQUETE = ALTURA - 26;
const ALT_RAQUETE = 8;
const COLUNAS = 8;
const ALT_TIJOLO = 14;
const TOPO = 44;

export type Evento = 'tijolo' | 'quebrou' | 'parede' | 'raquete' | 'perdeu';

export interface Tijolo { x: number; y: number; w: number; h: number; vida: number; linha: number }
export interface EstadoBreakout {
  raquete: { x: number; w: number };
  bola: { x: number; y: number; vx: number; vy: number; presa: boolean };
  tijolos: Tijolo[];
  vidas: number;
  pontos: number;
  fim: null | 'vitoria' | 'derrota';
}

/** Velocidade da bola e largura da raquete, iguais em toda partida. */
export const VELOCIDADE = 260;
const LARG_RAQUETE = 56;
export const VIDAS = 3;
export const velocidade = () => VELOCIDADE;

/**
 * Parede sorteada: 5 a 7 linhas, espelhada (fica bonita), com buracos e tijolos de duas batidas.
 * '.' vazio, '1' tijolo comum, '2' tijolo que aguenta duas batidas. No mínimo 24 tijolos.
 */
export function sortearParede(a: { real(): number }): string[] {
  for (;;) {
    const linhas = 5 + Math.floor(a.real() * 3);
    const buraco = 0.08 + a.real() * 0.22, duplo = 0.05 + a.real() * 0.2;
    const mapa: string[] = [];
    for (let y = 0; y < linhas; y++) {
      const meia: string[] = [];
      for (let x = 0; x < COLUNAS / 2; x++) meia.push(a.real() < buraco ? '.' : a.real() < duplo ? '2' : '1');
      mapa.push([...meia, ...meia.slice().reverse()].join(''));
    }
    if (mapa.join('').replace(/\./g, '').length >= 24) return mapa;
  }
}

function montar(mapa: string[]): Tijolo[] {
  const w = LARGURA / COLUNAS;
  const t: Tijolo[] = [];
  mapa.forEach((linha, y) => [...linha].forEach((c, x) => {
    if (c !== '.') t.push({ x: x * w + 1, y: TOPO + y * (ALT_TIJOLO + 2), w: w - 2, h: ALT_TIJOLO, vida: Number(c), linha: y });
  }));
  return t;
}

function presa(raqueteX: number) {
  return { x: raqueteX, y: Y_RAQUETE - RAIO - 1, vx: 0, vy: 0, presa: true };
}

export function novoBreakout(a: { real(): number }): EstadoBreakout {
  const x = LARGURA / 2;
  return { raquete: { x, w: LARG_RAQUETE }, bola: presa(x), tijolos: montar(sortearParede(a)), vidas: VIDAS, pontos: 0, fim: null };
}

/** Solta a bola presa na raquete, um pouco inclinada para o lado em que a raquete está. */
export function lancar(e: EstadoBreakout): EstadoBreakout {
  if (!e.bola.presa || e.fim) return e;
  const v = velocidade();
  const ang = (e.raquete.x < LARGURA / 2 ? 1 : -1) * (Math.PI / 9);
  return { ...e, bola: { ...e.bola, presa: false, vx: v * Math.sin(ang), vy: -v * Math.cos(ang) } };
}

/** Move a raquete (centro em x), sem sair da tela. A bola presa vai junto. */
export function moverRaquete(e: EstadoBreakout, x: number): EstadoBreakout {
  const m = e.raquete.w / 2;
  const nx = Math.min(LARGURA - m, Math.max(m, x));
  return { ...e, raquete: { ...e.raquete, x: nx }, bola: e.bola.presa ? presa(nx) : e.bola };
}

/** Avança a física `dt` segundos. Muda o estado no lugar (é chamada a cada quadro) e devolve os eventos. */
export function avancar(e: EstadoBreakout, dt: number): Evento[] {
  const ev: Evento[] = [];
  if (e.fim || e.bola.presa) return ev;
  const b = e.bola;
  const dist = Math.hypot(b.vx, b.vy) * Math.min(dt, 0.05);
  const n = Math.max(1, Math.ceil(dist / (RAIO * 0.7)));
  const h = Math.min(dt, 0.05) / n;
  for (let k = 0; k < n; k++) {
    const px = b.x, py = b.y;
    b.x += b.vx * h;
    b.y += b.vy * h;
    // Paredes.
    if (b.x < RAIO) { b.x = RAIO; b.vx = Math.abs(b.vx); ev.push('parede'); }
    if (b.x > LARGURA - RAIO) { b.x = LARGURA - RAIO; b.vx = -Math.abs(b.vx); ev.push('parede'); }
    if (b.y < RAIO) { b.y = RAIO; b.vy = Math.abs(b.vy); ev.push('parede'); }
    // Raquete: só quando desce e cruza o topo dela.
    const r = e.raquete;
    if (b.vy > 0 && py + RAIO <= Y_RAQUETE + 2 && b.y + RAIO >= Y_RAQUETE && Math.abs(b.x - r.x) <= r.w / 2 + RAIO) {
      const off = Math.max(-1, Math.min(1, (b.x - r.x) / (r.w / 2)));
      const ang = off * (Math.PI / 3);
      const v = velocidade();
      b.vx = v * Math.sin(ang);
      b.vy = -v * Math.cos(ang);
      b.y = Y_RAQUETE - RAIO;
      ev.push('raquete');
    }
    // Tijolos: no máximo um por passo, pelo lado de onde a bola veio.
    for (let i = 0; i < e.tijolos.length; i++) {
      const t = e.tijolos[i];
      const cx = Math.max(t.x, Math.min(b.x, t.x + t.w)), cy = Math.max(t.y, Math.min(b.y, t.y + t.h));
      if ((b.x - cx) ** 2 + (b.y - cy) ** 2 > RAIO * RAIO) continue;
      const vinhaDeLado = px + RAIO <= t.x || px - RAIO >= t.x + t.w;
      const vinhaDeCima = py + RAIO <= t.y || py - RAIO >= t.y + t.h;
      if (vinhaDeLado && !vinhaDeCima) b.vx = -b.vx;
      else b.vy = -b.vy;
      b.x = px; b.y = py;
      t.vida--;
      if (t.vida <= 0) {
        e.tijolos.splice(i, 1);
        e.pontos += 10 * (1 + Math.max(0, 6 - t.linha) / 3 | 0);
        ev.push('quebrou');
      } else { e.pontos += 5; ev.push('tijolo'); }
      break;
    }
    if (!e.tijolos.length) {
      e.pontos += 100 * e.vidas;
      e.fim = 'vitoria';
      return ev;
    }
    if (b.y - RAIO > ALTURA) {
      e.vidas--;
      ev.push('perdeu');
      if (e.vidas <= 0) e.fim = 'derrota';
      else e.bola = presa(e.raquete.x);
      return ev;
    }
  }
  return ev;
}

export const GEOMETRIA = { RAIO, Y_RAQUETE, ALT_RAQUETE };
