/*
 * Cobrinha (14/12/2026, categoria Arcade): grade fixa, sempre o mesmo jogo, sem fases. A cobra anda uma
 * casa por passo; comer cresce uma casa e acelera um pouco, até um limite. Bater na parede ou no próprio
 * corpo acaba a partida. A interface desenha entre um passo e outro (movimento contínuo) com `progresso`.
 *
 * Resposta imediata: as mudanças de direção entram numa fila de até 3 (duas viradas rápidas, como
 * cima e depois esquerda, não se perdem), e a primeira da fila vale já no passo seguinte. Virar para trás
 * é ignorado. A interface adianta o passo quando a virada chega depois da metade do intervalo, para o
 * toque nunca parecer atrasado (ADIANTAR). Com 0,7 o salto do desenho fica em no máximo 30% de uma casa
 * (com 0,5 a cabeça pulava meia casa, o que dava a sensação estranha) e o atraso, no máximo 30% do passo.
 *
 * Sem paredes (15/12/2026): sair por um lado faz a cobra aparecer do lado oposto.
 */
import type { Aleatorio } from '@ja/contrato';

export const COLUNAS = 15;
export const LINHAS = 19;
export type Direcao = 'cima' | 'baixo' | 'esquerda' | 'direita';
export const DELTA: Record<Direcao, [number, number]> = { cima: [0, -1], baixo: [0, 1], esquerda: [-1, 0], direita: [1, 0] };
const OPOSTA: Record<Direcao, Direcao> = { cima: 'baixo', baixo: 'cima', esquerda: 'direita', direita: 'esquerda' };

/** Tempo de um passo, em ms: começa em INICIAL e cai PASSO_MS a cada comida, até MINIMO. */
export const VELOCIDADE = { INICIAL: 150, MINIMO: 75, PASSO_MS: 2 };
/** Fração do intervalo a partir da qual uma virada adianta o passo. */
export const ADIANTAR = 0.7;

export interface EstadoCobrinha {
  /** Casas do corpo, da cabeça (0) ao rabo, como [coluna, linha]. */
  corpo: [number, number][];
  /** Corpo antes do último passo (para desenhar o movimento entre passos). */
  anterior: [number, number][];
  direcao: Direcao;
  fila: Direcao[];
  comida: [number, number];
  pontos: number;
  fim: boolean;
  /** Sair por um lado volta pelo outro. */
  semParedes?: boolean;
}

function sortearComida(corpo: [number, number][], a: Aleatorio): [number, number] {
  const ocupadas = new Set(corpo.map(([x, y]) => y * COLUNAS + x));
  const livres: number[] = [];
  for (let i = 0; i < COLUNAS * LINHAS; i++) if (!ocupadas.has(i)) livres.push(i);
  const i = livres[a.inteiro(livres.length)];
  return [i % COLUNAS, Math.floor(i / COLUNAS)];
}

export function novaCobrinha(a: Aleatorio, semParedes = false): EstadoCobrinha {
  const y = Math.floor(LINHAS * 0.62), x = Math.floor(COLUNAS / 2);
  const corpo: [number, number][] = [[x, y], [x, y + 1], [x, y + 2]];
  return { corpo, anterior: corpo.map((c) => [...c] as [number, number]), direcao: 'cima', fila: [], comida: sortearComida(corpo, a), pontos: 0, fim: false, ...(semParedes ? { semParedes: true } : {}) };
}

/** Pede uma mudança de direção. Devolve falso se não muda nada (mesma direção ou para trás). */
export function virar(e: EstadoCobrinha, d: Direcao): boolean {
  if (e.fim) return false;
  const ultima = e.fila.length ? e.fila[e.fila.length - 1] : e.direcao;
  if (d === ultima || d === OPOSTA[ultima] || e.fila.length >= 3) return false;
  e.fila.push(d);
  return true;
}

export const intervalo = (e: Pick<EstadoCobrinha, 'pontos'>) => Math.max(VELOCIDADE.MINIMO, VELOCIDADE.INICIAL - e.pontos * VELOCIDADE.PASSO_MS);

export type EventoCobrinha = 'comeu' | 'bateu' | null;

/** Um passo: muda o estado no lugar. */
export function passo(e: EstadoCobrinha, a: Aleatorio): EventoCobrinha {
  if (e.fim) return null;
  if (e.fila.length) e.direcao = e.fila.shift()!;
  const [dx, dy] = DELTA[e.direcao];
  const [hx, hy] = e.corpo[0];
  let nx = hx + dx, ny = hy + dy;
  if (e.semParedes) { nx = (nx + COLUNAS) % COLUNAS; ny = (ny + LINHAS) % LINHAS; }
  e.anterior = e.corpo.map((c) => [...c] as [number, number]);
  const come = nx === e.comida[0] && ny === e.comida[1];
  // O rabo sai antes de conferir a batida (dá para seguir o próprio rabo), a não ser que coma.
  const corpo = come ? e.corpo : e.corpo.slice(0, -1);
  if (nx < 0 || ny < 0 || nx >= COLUNAS || ny >= LINHAS || corpo.some(([x, y]) => x === nx && y === ny)) {
    e.fim = true;
    e.anterior = e.corpo;
    return 'bateu';
  }
  e.corpo = [[nx, ny], ...corpo];
  if (come) {
    e.pontos++;
    // O rabo fica parado neste passo: repete a última casa do anterior para o desenho não esticar.
    e.anterior = [...e.anterior, e.anterior[e.anterior.length - 1]];
    if (e.corpo.length >= COLUNAS * LINHAS) { e.fim = true; return 'comeu'; }
    e.comida = sortearComida(e.corpo, a);
    return 'comeu';
  }
  return null;
}
